// Generates a self-contained Python 3 evaluation script for remote sandboxes (Judge0 CE / Wandbox)
// so function-type, stdin/stdout, and file-in-stdout questions share identical semantics across
// every execution provider.

export const OPPE_RESULT_MARKER = '__OPPE_JSON_RESULT__=';

export function buildRemotePythonHarness({
  mode,
  sourceCode,
  functionName,
  testCase,
  fileName = 'input.txt',
}) {
  const encodedSource = Buffer.from(String(sourceCode ?? ''), 'utf8').toString('base64');
  const encodedTest = Buffer.from(JSON.stringify(testCase ?? {}), 'utf8').toString('base64');

  return `
import base64, builtins, contextlib, io, json, os, sys, tempfile, traceback

_SRC = base64.b64decode("${encodedSource}").decode("utf-8")
_TC = json.loads(base64.b64decode("${encodedTest}").decode("utf-8"))
_MODE = ${JSON.stringify(mode)}
_FN_NAME = ${JSON.stringify(functionName || null)}
_FILE_NAME = ${JSON.stringify(fileName || 'input.txt')}
_MARKER = ${JSON.stringify(OPPE_RESULT_MARKER)}

def _decode(val, type_hint=None):
    if type_hint == "tuple" and isinstance(val, list):
        return tuple(_decode(x) for x in val)
    if isinstance(val, dict):
        if val.get("__type__") == "tuple" and isinstance(val.get("value"), list):
            return tuple(_decode(x) for x in val["value"])
        return { (None if k == "__none__" else k): _decode(v) for k, v in val.items() }
    if isinstance(val, list):
        return [_decode(x) for x in val]
    return val

def _eq(a, e):
    if type(e) is bool:
        return type(a) is bool and a == e
    if type(a) is bool:
        return False
    if isinstance(e, tuple):
        return isinstance(a, tuple) and len(a) == len(e) and all(_eq(x, y) for x, y in zip(a, e))
    if isinstance(e, list):
        return isinstance(a, list) and len(a) == len(e) and all(_eq(x, y) for x, y in zip(a, e))
    if isinstance(e, dict):
        return isinstance(a, dict) and len(a) == len(e) and all(k in a and _eq(a[k], v) for k, v in e.items())
    if isinstance(e, (int, float)) and isinstance(a, (int, float)):
        return abs(a - e) <= 1e-9
    return type(a) is type(e) and a == e

def _norm(s):
    return "\\n".join(line.rstrip() for line in s.replace("\\r\\n", "\\n").replace("\\r", "\\n").split("\\n")).strip()

def _run():
    try:
        code_obj = compile(_SRC, "<solution>", "exec")
    except SyntaxError as exc:
        return {"status": "compilation_error", "passed": False, "stdout": "", "expected": "", "stderr": f"SyntaxError: {exc.msg} (line {exc.lineno})"}
    out_buf = io.StringIO()
    err_buf = io.StringIO()
    try:
        with tempfile.TemporaryDirectory() as wd:
            os.chdir(wd)
            if _MODE == "function":
                ns = {"__name__": "__solution__", "__builtins__": builtins}
                with contextlib.redirect_stdout(out_buf), contextlib.redirect_stderr(err_buf):
                    exec(code_obj, ns)
                fn = ns.get(_FN_NAME)
                if not callable(fn):
                    raise NameError(f"Required function '{_FN_NAME}' is not defined.")
                spec = _TC.get("input_data") or {}
                raw_args = spec.get("args", [])
                arg_types = spec.get("arg_types") or []
                args = [_decode(x, arg_types[i] if i < len(arg_types) else None) for i, x in enumerate(raw_args)]
                exp = _decode(_TC.get("expected_output"))
                with contextlib.redirect_stdout(out_buf), contextlib.redirect_stderr(err_buf):
                    act = fn(*args)
                ok = _eq(act, exp)
                return {"status": "accepted" if ok else "wrong_answer", "passed": ok, "stdout": repr(act), "expected": repr(exp), "stderr": err_buf.getvalue()[:2000]}
            elif _MODE == "stdin_stdout":
                old_in = sys.stdin
                sys.stdin = io.StringIO(str(_TC.get("input_data") or ""))
                ns = {"__name__": "__main__", "__builtins__": builtins}
                try:
                    with contextlib.redirect_stdout(out_buf), contextlib.redirect_stderr(err_buf):
                        exec(code_obj, ns)
                finally:
                    sys.stdin = old_in
                act = out_buf.getvalue()
                exp = str(_TC.get("expected_output") or "")
                ok = _norm(act) == _norm(exp)
                return {"status": "accepted" if ok else "wrong_answer", "passed": ok, "stdout": act[:8000], "expected": exp[:8000], "stderr": err_buf.getvalue()[:2000]}
            elif _MODE == "file_in_stdout":
                with open(os.path.join(wd, _FILE_NAME), "w", encoding="utf-8") as f:
                    f.write(str(_TC.get("input_data") or ""))
                old_argv = sys.argv
                old_in = sys.stdin
                sys.argv = ["solution.py", _FILE_NAME]
                sys.stdin = io.StringIO("")
                ns = {"__name__": "__main__", "__builtins__": builtins, "filename": _FILE_NAME}
                try:
                    with contextlib.redirect_stdout(out_buf), contextlib.redirect_stderr(err_buf):
                        exec(code_obj, ns)
                finally:
                    sys.argv = old_argv
                    sys.stdin = old_in
                act = out_buf.getvalue()
                exp = str(_TC.get("expected_output") or "")
                ok = _norm(act) == _norm(exp)
                return {"status": "accepted" if ok else "wrong_answer", "passed": ok, "stdout": act[:8000], "expected": exp[:8000], "stderr": err_buf.getvalue()[:2000]}
    except Exception as exc:
        msg = "".join(traceback.format_exception_only(type(exc), exc)).strip()[:1500]
        return {"status": "runtime_error", "passed": False, "stdout": out_buf.getvalue()[:2000], "expected": "", "stderr": msg}

print(_MARKER + json.dumps(_run()))
`.trim();
}
