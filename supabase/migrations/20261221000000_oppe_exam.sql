-- =============================================================================
-- Sundarbans Code Arena — Python OPPE Examination Simulator Schema & RLS
-- Official Marking Scheme (ALL 5 sets):
--   Section 1: 3 questions × 10 marks = 30 marks
--   Section 2: 2 questions × 20 marks = 40 marks
--   Section 3: 2 questions × 15 marks = 30 marks
--   TOTAL: 100 MARKS
--
-- Leaves all existing LeetCode / Code Arena tables, auth, and progress intact.
-- =============================================================================

-- ── Exam Sets (Exactly 5 sets, 100 marks each) ───────────────────────────────

create table if not exists public.exam_sets (
  id               uuid primary key default gen_random_uuid(),
  set_number       smallint not null unique check (set_number between 1 and 5),
  slug             text not null unique,
  title            text not null,
  subtitle         text not null default '',
  source_label     text not null default '',
  description      text not null default '',
  duration_minutes int not null default 120 check (duration_minutes between 15 and 300),
  total_marks      int not null default 100 check (total_marks = 100),
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create trigger exam_sets_updated_at
  before update on public.exam_sets
  for each row execute function private.set_updated_at();

-- ── Exam Questions (Official section-wise marking enforced by CHECK) ─────────

create table if not exists public.exam_questions (
  id              uuid primary key default gen_random_uuid(),
  set_id          uuid not null references public.exam_sets (id) on delete cascade,
  section         smallint not null check (section in (1, 2, 3)),
  question_number smallint not null check (question_number between 1 and 3),
  order_index     smallint not null check (order_index between 1 and 7),
  slug            text not null unique,
  title           text not null,
  question_type   text not null check (question_type in ('function', 'stdin_stdout', 'file_in_stdout')),
  difficulty      text not null check (difficulty in ('easy', 'medium', 'hard')),
  marks           smallint not null,
  function_name   text,
  file_name       text,
  description     text not null,
  input_format    text not null default '',
  output_format   text not null default '',
  constraints     text[] not null default '{}',
  starter_code    text not null default '',
  examples        jsonb not null default '[]'::jsonb,
  time_limit_ms   int not null default 4000 check (time_limit_ms between 500 and 15000),
  memory_limit_mb int not null default 256 check (memory_limit_mb between 64 and 512),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  unique (set_id, section, question_number),
  unique (set_id, order_index),
  constraint exam_questions_official_marks check (
    (section = 1 and marks = 10)
    or (section = 2 and marks = 20)
    or (section = 3 and marks = 15)
  )
);

create index if not exists exam_questions_set_idx on public.exam_questions (set_id, order_index);

create trigger exam_questions_updated_at
  before update on public.exam_questions
  for each row execute function private.set_updated_at();

-- ── Exam Test Cases (Hidden test cases strictly locked to service/admin) ─────

create table if not exists public.exam_test_cases (
  id              uuid primary key default gen_random_uuid(),
  question_id     uuid not null references public.exam_questions (id) on delete cascade,
  is_sample       boolean not null default false,
  order_index     smallint not null default 0,
  input_data      jsonb not null,
  expected_output jsonb not null,
  explanation     text,
  created_at      timestamptz not null default now()
);

create index if not exists exam_test_cases_q_idx on public.exam_test_cases (question_id, is_sample, order_index);

-- ── Student Exam Assignments (Permanent 1:1 per authenticated student) ───────

create table if not exists public.student_exam_assignments (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null unique references public.members (id) on delete cascade,
  student_name      text not null default '',
  house_name        text not null default '',
  set_id            uuid not null references public.exam_sets (id) on delete restrict,
  assignment_method text not null default 'balanced_random',
  assigned_by       uuid references public.members (id),
  assigned_at       timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists student_exam_assignments_set_idx on public.student_exam_assignments (set_id);

create trigger student_exam_assignments_updated_at
  before update on public.student_exam_assignments
  for each row execute function private.set_updated_at();

-- ── Exam Attempts (Server-enforced timer window) ─────────────────────────────

create table if not exists public.exam_attempts (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.members (id) on delete cascade,
  assignment_id       uuid not null references public.student_exam_assignments (id) on delete cascade,
  set_id              uuid not null references public.exam_sets (id) on delete restrict,
  status              text not null default 'in_progress' check (
    status in ('in_progress', 'submitted', 'auto_submitted', 'expired')
  ),
  duration_minutes    int not null default 120 check (duration_minutes between 15 and 300),
  started_at          timestamptz not null default now(),
  ends_at             timestamptz not null,
  submitted_at        timestamptz,
  current_question_id uuid references public.exam_questions (id),
  question_states     jsonb not null default '{}'::jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  unique (assignment_id),
  constraint exam_attempts_window check (ends_at > started_at)
);

create index if not exists exam_attempts_user_idx on public.exam_attempts (user_id, status);

create trigger exam_attempts_updated_at
  before update on public.exam_attempts
  for each row execute function private.set_updated_at();

-- ── Exam Submissions (Per-question saved code & evaluation marks) ────────────

create table if not exists public.exam_submissions (
  id                  uuid primary key default gen_random_uuid(),
  attempt_id          uuid not null references public.exam_attempts (id) on delete cascade,
  user_id             uuid not null references public.members (id) on delete cascade,
  question_id         uuid not null references public.exam_questions (id) on delete cascade,
  section             smallint not null check (section in (1, 2, 3)),
  source_code         text not null default '' check (octet_length(source_code) <= 65536),
  status              text not null default 'not_attempted' check (
    status in (
      'not_attempted', 'draft', 'passed', 'partial', 'wrong_answer',
      'runtime_error', 'compilation_error', 'time_limit_exceeded'
    )
  ),
  passed_sample_count int not null default 0,
  total_sample_count  int not null default 0,
  passed_hidden_count int not null default 0,
  total_hidden_count  int not null default 0,
  marks_awarded       numeric(5,2) not null default 0 check (marks_awarded >= 0),
  max_marks           smallint not null,
  stdout              text,
  stderr              text,
  runtime_ms          int,
  memory_kb           int,
  is_final            boolean not null default false,
  submitted_at        timestamptz,
  updated_at          timestamptz not null default now(),

  unique (attempt_id, question_id),
  constraint exam_submissions_marks_cap check (marks_awarded <= max_marks)
);

create index if not exists exam_submissions_attempt_idx on public.exam_submissions (attempt_id);
create index if not exists exam_submissions_user_idx on public.exam_submissions (user_id);

create trigger exam_submissions_updated_at
  before update on public.exam_submissions
  for each row execute function private.set_updated_at();

-- ── Exam Results (Immutable final evaluated scorecard, /100 marks) ───────────

create table if not exists public.exam_results (
  id                  uuid primary key default gen_random_uuid(),
  attempt_id          uuid not null unique references public.exam_attempts (id) on delete cascade,
  user_id             uuid not null references public.members (id) on delete cascade,
  set_id              uuid not null references public.exam_sets (id) on delete restrict,
  student_name        text not null,
  house_name          text not null default '',
  total_score         numeric(5,2) not null check (total_score between 0 and 100),
  max_score           smallint not null default 100 check (max_score = 100),
  section_breakdown   jsonb not null default '[]'::jsonb,
  question_breakdown  jsonb not null default '[]'::jsonb,
  questions_attempted smallint not null default 0,
  questions_passed    smallint not null default 0,
  questions_failed    smallint not null default 0,
  auto_submitted      boolean not null default false,
  submitted_at        timestamptz not null,
  evaluated_at        timestamptz not null default now()
);

create index if not exists exam_results_score_idx on public.exam_results (total_score desc, submitted_at asc);
create index if not exists exam_results_user_idx on public.exam_results (user_id);

-- ── Atomic Set Assignment (Race-Condition Safe via Advisory Lock + UNIQUE) ───

create or replace function private.assign_student_exam_set_internal(p_user_id uuid)
returns public.student_exam_assignments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.student_exam_assignments%rowtype;
  v_set_id uuid;
begin
  -- Serialize assignment selection across concurrent requests to keep distribution balanced.
  perform pg_advisory_xact_lock(hashtext('sundarbans_oppe_set_assignment'));

  select * into v_existing
  from public.student_exam_assignments
  where user_id = p_user_id;
  if found then
    return v_existing;
  end if;

  -- Choose among active sets with the fewest current assignments (ties broken randomly).
  select s.id into v_set_id
  from public.exam_sets s
  left join (
    select set_id, count(*)::int as cnt
    from public.student_exam_assignments
    group by set_id
  ) a on a.set_id = s.id
  where s.is_active = true
  order by coalesce(a.cnt, 0) asc, random()
  limit 1;

  if v_set_id is null then
    raise exception 'No active OPPE exam sets configured' using errcode = 'no_data_found';
  end if;

  insert into public.student_exam_assignments (user_id, set_id, assignment_method)
  values (p_user_id, v_set_id, 'balanced_random')
  on conflict (user_id) do nothing
  returning * into v_existing;

  if v_existing.id is null then
    select * into v_existing
    from public.student_exam_assignments
    where user_id = p_user_id;
  end if;

  return v_existing;
end;
$$;

revoke execute on function private.assign_student_exam_set_internal(uuid) from public, anon, authenticated;
grant execute on function private.assign_student_exam_set_internal(uuid) to service_role;

create or replace function public.ensure_my_exam_assignment()
returns public.student_exam_assignments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not (select private.is_active_member()) then
    raise exception 'Active Sundarbans membership required' using errcode = 'insufficient_privilege';
  end if;
  return private.assign_student_exam_set_internal(v_uid);
end;
$$;

create or replace function public.start_my_exam_attempt()
returns public.exam_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_assign public.student_exam_assignments%rowtype;
  v_attempt public.exam_attempts%rowtype;
  v_duration int := 120;
begin
  if v_uid is null or not (select private.is_active_member()) then
    raise exception 'Active Sundarbans membership required' using errcode = 'insufficient_privilege';
  end if;

  v_assign := private.assign_student_exam_set_internal(v_uid);

  select * into v_attempt
  from public.exam_attempts
  where assignment_id = v_assign.id;
  if found then
    return v_attempt;
  end if;

  select duration_minutes into v_duration
  from public.exam_sets
  where id = v_assign.set_id;

  insert into public.exam_attempts (user_id, assignment_id, set_id, duration_minutes, started_at, ends_at)
  values (
    v_uid,
    v_assign.id,
    v_assign.set_id,
    coalesce(v_duration, 120),
    now(),
    now() + make_interval(mins => coalesce(v_duration, 120))
  )
  on conflict (assignment_id) do nothing
  returning * into v_attempt;

  if v_attempt.id is null then
    select * into v_attempt
    from public.exam_attempts
    where assignment_id = v_assign.id;
  end if;

  return v_attempt;
end;
$$;

-- ── Admin RPCs (Authorized Arena Admins Only) ────────────────────────────────

create or replace function public.admin_reset_student_assignment(
  p_student_id uuid,
  p_new_set_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new_set public.exam_sets%rowtype;
begin
  if not (select private.is_code_arena_admin()) then
    raise exception 'Arena admin privileges required' using errcode = 'insufficient_privilege';
  end if;

  delete from public.exam_attempts where user_id = p_student_id;
  delete from public.student_exam_assignments where user_id = p_student_id;

  if p_new_set_id is not null then
    select * into v_new_set from public.exam_sets where id = p_new_set_id and is_active = true;
    if not found then
      raise exception 'Target exam set not found' using errcode = 'no_data_found';
    end if;
    insert into public.student_exam_assignments (user_id, set_id, assignment_method, assigned_by)
    values (p_student_id, v_new_set.id, 'admin_assigned', (select auth.uid()));
    return jsonb_build_object('ok', true, 'reassigned_set_number', v_new_set.set_number);
  end if;

  return jsonb_build_object('ok', true, 'reassigned_set_number', null);
end;
$$;

create or replace function public.admin_reset_student_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_code_arena_admin()) then
    raise exception 'Arena admin privileges required' using errcode = 'insufficient_privilege';
  end if;

  delete from public.exam_attempts where id = p_attempt_id;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.get_oppe_leaderboard()
returns table (
  rank             bigint,
  user_id          uuid,
  student_name     text,
  house_name       text,
  set_number       smallint,
  total_score      numeric,
  max_score        smallint,
  questions_passed smallint,
  submitted_at     timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    row_number() over (order by r.total_score desc, r.submitted_at asc) as rank,
    r.user_id,
    r.student_name,
    r.house_name,
    s.set_number,
    r.total_score,
    r.max_score,
    r.questions_passed,
    r.submitted_at
  from public.exam_results r
  join public.exam_sets s on s.id = r.set_id
  order by rank asc
  limit 200;
$$;

revoke execute on function public.ensure_my_exam_assignment() from public, anon;
grant execute on function public.ensure_my_exam_assignment() to authenticated, service_role;
revoke execute on function public.start_my_exam_attempt() from public, anon;
grant execute on function public.start_my_exam_attempt() to authenticated, service_role;
revoke execute on function public.admin_reset_student_assignment(uuid, uuid) from public, anon;
grant execute on function public.admin_reset_student_assignment(uuid, uuid) to authenticated, service_role;
revoke execute on function public.admin_reset_student_attempt(uuid) from public, anon;
grant execute on function public.admin_reset_student_attempt(uuid) to authenticated, service_role;
revoke execute on function public.get_oppe_leaderboard() from public;
grant execute on function public.get_oppe_leaderboard() to anon, authenticated, service_role;

-- ── Row Level Security & Grants ──────────────────────────────────────────────

alter table public.exam_sets enable row level security;
alter table public.exam_questions enable row level security;
alter table public.exam_test_cases enable row level security;
alter table public.student_exam_assignments enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_submissions enable row level security;
alter table public.exam_results enable row level security;

revoke all on table
  public.exam_sets,
  public.exam_questions,
  public.exam_test_cases,
  public.student_exam_assignments,
  public.exam_attempts,
  public.exam_submissions,
  public.exam_results
from public, anon, authenticated, service_role;

-- Active exam set metadata is readable by authenticated members and admins.
create policy exam_sets_select on public.exam_sets for select to authenticated
  using (is_active = true or (select private.is_code_arena_admin()));
grant select on table public.exam_sets to authenticated, service_role;
grant all on table public.exam_sets to service_role;

-- Students can ONLY read questions belonging to their OWN assigned exam set (admins read all).
create policy exam_questions_select on public.exam_questions for select to authenticated
  using (
    (select private.is_code_arena_admin())
    or exists (
      select 1 from public.student_exam_assignments a
      where a.user_id = (select auth.uid()) and a.set_id = exam_questions.set_id
    )
  );
grant select on table public.exam_questions to authenticated, service_role;
grant all on table public.exam_questions to service_role;

-- Hidden test cases are NEVER readable by students — ONLY sample cases for their assigned set.
create policy exam_test_cases_select on public.exam_test_cases for select to authenticated
  using (
    (select private.is_code_arena_admin())
    or (
      is_sample = true
      and exists (
        select 1
        from public.exam_questions q
        join public.student_exam_assignments a on a.set_id = q.set_id
        where q.id = exam_test_cases.question_id and a.user_id = (select auth.uid())
      )
    )
  );
grant select on table public.exam_test_cases to authenticated, service_role;
grant all on table public.exam_test_cases to service_role;

-- Students read only their own assignment; writes happen exclusively via RPC/service_role.
create policy student_assignments_select on public.student_exam_assignments for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_code_arena_admin()));
grant select on table public.student_exam_assignments to authenticated, service_role;
grant all on table public.student_exam_assignments to service_role;

-- Students read only their own attempts; writes happen via RPC/service_role.
create policy exam_attempts_select on public.exam_attempts for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_code_arena_admin()));
grant select on table public.exam_attempts to authenticated, service_role;
grant all on table public.exam_attempts to service_role;

-- Students read only their own submissions; grading writes strictly via service_role.
create policy exam_submissions_select on public.exam_submissions for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_code_arena_admin()));
grant select on table public.exam_submissions to authenticated, service_role;
grant all on table public.exam_submissions to service_role;

-- Students read only their own final result; admins read all.
create policy exam_results_select on public.exam_results for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_code_arena_admin()));
grant select on table public.exam_results to authenticated, service_role;
grant all on table public.exam_results to service_role;
