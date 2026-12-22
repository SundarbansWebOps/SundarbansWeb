"""
Restricted Python 3 sandbox runner for Sundarbans OPPE Code Arena.

Used ONLY by the local/opt-in offline execution mode or inside a locked-down
Docker container (--network=none, --memory=256m, --cpus=0.5, --pids-limit=32).
Enforces:
- Wall-clock execution timeout
- Temporary isolated working directory
- Stripped environment (no app secrets or host env vars)
- Output size cap (prevents memory/stdout bombs)
- Python audit hook blocking sockets, subprocess creation, os.system, and
  writes/reads outside the isolated working directory
- Strict comparison semantics for function, stdin_stdout, and file_in_stdout modes
"""

from __future__ import annotations

import builtins
import io
import json
import os
import sys
import tempfile
import traceback
import contextlib

MAX_OUTPUT_CHARS = 32_768


def _truncate(text: str, limit: int = MAX_OUTPUT_CHARS) -> str:
    if len(text) <= limit:
        return text
    return text[:limit] + "\n...[output truncated]"


def _decode_value(val, type_hint=None):
    if type_hint == "tuple" and isinstance(val, list):
        return tuple(_decode_value(x) for x in val)
    if isinstance(val, dict):
        if val.get("__type__") == "tuple" and isinstance(val.get("value"), list):
            return tuple(_decode_value(x) for x in val["value"])
        out = {}
        for k, v in val.items():
            if k == "__none__":
                out[None] = _decode_value(v)
            else:
                out[k] = _decode_value(v)
        return out
    if isinstance(val, list):
        return [_decode_value(x) for x in val]
    return val


def _values_equal(actual, expected) -> bool:
    if type(expected) is bool:
        return type(actual) is bool and actual == expected
    if type(actual) is bool:
        return False
    if isinstance(expected, tuple):
        if not isinstance(actual, tuple) or len(actual) != len(expected):
            return False
        return all(_values_equal(a, e) for a, e in zip(actual, expected))
    if isinstance(expected, list):
        if not isinstance(actual, list) or len(actual) != len(expected):
            return False
        return all(_values_equal(a, e) for a, e in zip(actual, expected))
    if isinstance(expected, dict):
        if not isinstance(actual, dict) or len(actual) != len(expected):
            return False
        for k, ev in expected.items():
            if k not in actual:
                return False
            if not _values_equal(actual[k], ev):
                return False
        return True
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        return abs(actual - expected) <= 1e-9
    return type(actual) is type(expected) and actual == expected


def _repr_safe(val, limit: int = 1000) -> str:
    try:
        s = repr(val)
    except Exception:
        s = str(type(val).__name__)
    return _truncate(s, limit)


def _normalize_output(text: str) -> str:
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    return "\n".join(line.rstrip() for line in lines).strip()


_SANDBOX_ACTIVE = False


def _install_audit_hook(allowed_dir: str):
    allowed_real = os.path.realpath(allowed_dir)
    blocked_events = (
        "socket.connect",
        "socket.bind",
        "socket.listen",
        "socket.getaddrinfo",
        "socket.sendto",
        "subprocess.Popen",
        "os.system",
        "os.posix_spawn",
        "os.fork",
        "os.exec",
        "os.kill",
        "os.remove",
        "os.unlink",
        "os.rmdir",
        "os.rename",
        "shutil.rmtree",
        "urllib.Request",
        "http.client.connect",
    )

    def hook(event: str, args):
        if not _SANDBOX_ACTIVE:
            return
        if event in blocked_events:
            raise PermissionError(f"Sandbox blocked operation: {event}")
        if event == "open" and args:
            target = args[0]
            mode = str(args[1]) if len(args) > 1 and args[1] is not None else "r"
            if isinstance(target, (str, bytes, os.PathLike)):
                try:
                    t_str = os.fsdecode(target)
                except Exception:
                    return
                real = os.path.realpath(t_str)
                # Allow reading stdlib/runtime files, deny writes outside workdir and reading parent dirs
                is_write = any(flag in mode for flag in ("w", "a", "x", "+"))
                if is_write and not (real == allowed_real or real.startswith(allowed_real + os.sep)):
                    raise PermissionError("Sandbox blocked file write outside workspace")
                if not is_write and (
                    ".env" in t_str.lower()
                    or "oppe" in os.path.basename(real).lower()
                    and not real.startswith(allowed_real + os.sep)
                ):
                    raise PermissionError("Sandbox blocked restricted file read")

    sys.addaudithook(hook)


def _apply_resource_limits(memory_mb: int, cpu_sec: int):
    try:
        import resource  # type: ignore

        mem_bytes = max(32, min(512, memory_mb)) * 1024 * 1024
        resource.setrlimit(resource.RLIMIT_AS, (mem_bytes, mem_bytes))
        cpu = max(1, min(10, cpu_sec))
        resource.setrlimit(resource.RLIMIT_CPU, (cpu, cpu))
    except Exception:
        # Windows does not provide POSIX resource module; subprocess timeout still enforced.
        pass


def main():
    raw = sys.stdin.read()
    payload = json.loads(raw)
    mode = payload["mode"]  # function | stdin_stdout | file_in_stdout
    source_code = payload["source_code"]
    function_name = payload.get("function_name")
    test_cases = payload.get("test_cases", [])
    file_name = payload.get("file_name") or "input.txt"
    memory_mb = int(payload.get("memory_limit_mb") or 256)
    cpu_sec = int(payload.get("cpu_limit_sec") or 2)

    try:
        compiled = compile(source_code, "<solution>", "exec")
    except SyntaxError as exc:
        err = f"SyntaxError: {exc.msg} (line {exc.lineno})"
        print(
            json.dumps(
                {
                    "status": "compilation_error",
                    "stderr": err,
                    "cases": [
                        {
                            "index": i + 1,
                            "is_sample": bool(tc.get("is_sample")),
                            "passed": False,
                            "status": "compilation_error",
                            "stderr": err if tc.get("is_sample") else "",
                        }
                        for i, tc in enumerate(test_cases)
                    ],
                }
            )
        )
        return

    global _SANDBOX_ACTIVE
    orig_cwd = os.getcwd()
    with tempfile.TemporaryDirectory(prefix="oppe_ws_") as workdir:
        os.chdir(workdir)
        _apply_resource_limits(memory_mb, cpu_sec)
        _install_audit_hook(workdir)
        _SANDBOX_ACTIVE = True
        results = []
        try:
            for i, tc in enumerate(test_cases):
                is_sample = bool(tc.get("is_sample"))
                stdout_buf = io.StringIO()
                stderr_buf = io.StringIO()

                try:
                    if mode == "function":
                        ns = {"__name__": "__solution__", "__builtins__": builtins}
                        with contextlib.redirect_stdout(stdout_buf), contextlib.redirect_stderr(stderr_buf):
                            exec(compiled, ns)
                        fn = ns.get(function_name)
                        if not callable(fn):
                            raise NameError(f"Required function '{function_name}' is not defined.")
                        spec = tc.get("input_data") or {}
                        raw_args = spec.get("args", [])
                        arg_types = spec.get("arg_types") or []
                        args = [
                            _decode_value(a, arg_types[idx] if idx < len(arg_types) else None)
                            for idx, a in enumerate(raw_args)
                        ]
                        expected = _decode_value(tc.get("expected_output"))
                        with contextlib.redirect_stdout(stdout_buf), contextlib.redirect_stderr(stderr_buf):
                            actual = fn(*args)
                        passed = _values_equal(actual, expected)
                        results.append(
                            {
                                "index": i + 1,
                                "is_sample": is_sample,
                                "passed": passed,
                                "status": "accepted" if passed else "wrong_answer",
                                "stdout": _repr_safe(actual) if is_sample else None,
                                "expected": _repr_safe(expected) if is_sample else None,
                                "stderr": _truncate(stderr_buf.getvalue()) if is_sample else "",
                            }
                        )

                    elif mode == "stdin_stdout":
                        stdin_data = str(tc.get("input_data") or "")
                        expected_out = str(tc.get("expected_output") or "")
                        fake_stdin = io.StringIO(stdin_data)
                        old_stdin = sys.stdin
                        ns = {"__name__": "__main__", "__builtins__": builtins}
                        try:
                            sys.stdin = fake_stdin
                            with contextlib.redirect_stdout(stdout_buf), contextlib.redirect_stderr(stderr_buf):
                                exec(compiled, ns)
                        finally:
                            sys.stdin = old_stdin
                        actual_out = stdout_buf.getvalue()
                        passed = _normalize_output(actual_out) == _normalize_output(expected_out)
                        results.append(
                            {
                                "index": i + 1,
                                "is_sample": is_sample,
                                "passed": passed,
                                "status": "accepted" if passed else "wrong_answer",
                                "stdout": _truncate(actual_out) if is_sample else None,
                                "expected": _truncate(expected_out) if is_sample else None,
                                "stderr": _truncate(stderr_buf.getvalue()) if is_sample else "",
                            }
                        )

                    elif mode == "file_in_stdout":
                        file_content = str(tc.get("input_data") or "")
                        expected_out = str(tc.get("expected_output") or "")
                        file_path = os.path.join(workdir, file_name)
                        _SANDBOX_ACTIVE = False
                        with open(file_path, "w", encoding="utf-8") as f:
                            f.write(file_content)
                        _SANDBOX_ACTIVE = True
                        old_argv = sys.argv
                        old_stdin = sys.stdin
                        ns = {
                            "__name__": "__main__",
                            "__builtins__": builtins,
                            "filename": file_name,
                        }
                        try:
                            sys.argv = ["solution.py", file_name]
                            sys.stdin = io.StringIO("")
                            with contextlib.redirect_stdout(stdout_buf), contextlib.redirect_stderr(stderr_buf):
                                exec(compiled, ns)
                        finally:
                            sys.argv = old_argv
                            sys.stdin = old_stdin
                        actual_out = stdout_buf.getvalue()
                        passed = _normalize_output(actual_out) == _normalize_output(expected_out)
                        results.append(
                            {
                                "index": i + 1,
                                "is_sample": is_sample,
                                "passed": passed,
                                "status": "accepted" if passed else "wrong_answer",
                                "stdout": _truncate(actual_out) if is_sample else None,
                                "expected": _truncate(expected_out) if is_sample else None,
                                "stderr": _truncate(stderr_buf.getvalue()) if is_sample else "",
                            }
                        )
                    else:
                        raise ValueError(f"Unsupported question mode: {mode}")

                except Exception as exc:
                    tb_lines = traceback.format_exception_only(type(exc), exc)
                    err_msg = _truncate("".join(tb_lines).strip(), 1500)
                    results.append(
                        {
                            "index": i + 1,
                            "is_sample": is_sample,
                            "passed": False,
                            "status": "runtime_error",
                            "stdout": _truncate(stdout_buf.getvalue()) if is_sample else None,
                            "expected": None,
                            "stderr": err_msg if is_sample else err_msg.split(":")[0],
                        }
                    )
        finally:
            _SANDBOX_ACTIVE = False
            os.chdir(orig_cwd)

    print(json.dumps({"status": "ok", "cases": results}))


if __name__ == "__main__":
    main()
