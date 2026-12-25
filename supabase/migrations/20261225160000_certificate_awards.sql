-- Community certificates (Winner and Participation) that anyone can verify.
-- * A Super Admin awards certificates by email. For now nobody else can issue any certificate,
--   so release_event_certificates() closes to organizers too.
-- * An award waits, without an ID, until its student has signed in and confirmed the name to print.
--   Confirming it issues everything waiting for them.
-- * An issued certificate keeps its own copy of every printed fact. It is never edited, only cancelled.
-- * No table here is readable directly: the functions below are the only way in.

-- ── Tables ─────────────────────────────────────────────────────────────────

-- Whose signature a Winner prints. A new council is new rows; old certificates keep the old ones.
-- The signature image is private data: it is loaded by hand and never committed.
create table public.certificate_signers (
  id        bigint generated always as identity primary key,
  position  smallint not null check (position in (1, 2)),
  name      text not null check (name = btrim(name) and length(name) between 1 and 120),
  role      text not null check (role = btrim(role) and length(role) between 1 and 120),
  signature text not null check (signature like '<svg%' and length(signature) <= 100000),
  active    boolean not null default true
);
comment on table public.certificate_signers is
  'Printed left to right by position: 1 Secretary, 2 Deputy Secretary. Rows in use are never edited.';
create unique index certificate_signers_active on public.certificate_signers (position) where active;

create table public.certificate_awards (
  id             uuid primary key default gen_random_uuid(),
  code           text unique check (code ~ '^SH[0-9]{2}-[0-9A-HJKMNP-TV-Z]{6}$'),
  email          text not null check (email = lower(btrim(email))),
  member_id      uuid references public.members (id),
  recipient_name text,
  placement      text check (placement in ('first', 'second', 'third', 'custom')),
  kind           text not null generated always as (case when placement is null then 'participation' else 'winner' end) stored,
  custom_title   text check (custom_title = btrim(custom_title) and length(custom_title) between 1 and 40),
  community_code text not null check (community_code in ('cultural', 'technical', 'esports', 'girls')),
  event_name     text not null check (event_name = btrim(event_name) and length(event_name) between 1 and 120),
  event_date     date not null,
  event_end_date date check (event_end_date > event_date),
  team           text check (team = btrim(team) and length(team) between 1 and 60),
  signer_ids     bigint[] not null default '{}',
  awarded_by     uuid not null references public.members (id),
  awarded_at     timestamptz not null default now(),
  issued_at      timestamptz,
  cancelled_at   timestamptz,
  cancelled_by   uuid references public.members (id),
  cancel_reason  text,
  constraint certificate_awards_title check ((placement is not distinct from 'custom') = (custom_title is not null)),
  constraint certificate_awards_issued check ((code is null) = (issued_at is null) and (code is null or member_id is not null)),
  constraint certificate_awards_cancelled check ((cancelled_at is null) = (cancelled_by is null))
);
comment on table public.certificate_awards is
  'One row per certificate. code and issued_at are null while it waits for its student. Rows are never deleted, except waiting ones of a hard-deleted member.';

-- Pasting the same list twice must not print anything twice.
create unique index certificate_awards_once on public.certificate_awards
  (email, community_code, lower(event_name), event_date, coalesce(placement, ''), lower(coalesce(custom_title, '')))
  where cancelled_at is null;
create index certificate_awards_member on public.certificate_awards (member_id);

alter table public.certificate_signers enable row level security;
alter table public.certificate_awards enable row level security;
revoke all on table public.certificate_signers, public.certificate_awards from public, anon, authenticated, service_role;

-- ── Issuing ────────────────────────────────────────────────────────────────

-- Six characters from 32 (no I, L, O or U, which read as other characters): about a billion a year.
create function private.new_certificate_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  v_bytes bytea;
  v_code  text;
begin
  loop
    v_bytes := uuid_send(gen_random_uuid()); -- its first six bytes are all random
    select 'SH' || to_char(now() at time zone 'Asia/Kolkata', 'YY') || '-'
           || string_agg(substr(v_alphabet, get_byte(v_bytes, i) % 32 + 1, 1), '' order by i)
      into v_code from generate_series(0, 5) as i;
    exit when not exists (select 1 from public.certificate_awards a where a.code = v_code);
  end loop;
  return v_code;
end;
$$;

-- Issues what is waiting for this member, if they have confirmed a printed name. The caller holds
-- the member's row lock, so awarding and confirming cannot miss each other.
create function private.issue_waiting_awards(p_member uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.members%rowtype;
  v_award  uuid;
  v_count  integer := 0;
begin
  select * into v_member from public.members where id = p_member;
  if v_member.account_status is distinct from 'active' or v_member.certificate_name is null
     or v_member.certificate_name_confirmed_at is null then
    return 0;
  end if;
  for v_award in
    select a.id from public.certificate_awards a
    where (a.member_id = v_member.id or (a.member_id is null and a.email = v_member.email))
      and a.code is null and a.cancelled_at is null
    order by a.awarded_at, a.id for update
  loop
    update public.certificate_awards
       set code = private.new_certificate_code(), issued_at = now(),
           member_id = v_member.id, recipient_name = v_member.certificate_name
     where id = v_award;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- p_batch: { community_code, event_name, event_date, event_end_date? }
-- p_rows:  [{ email, placement?, custom_title?, team? }]; without a placement it is Participation.
-- Returns [{ email, name, state }] in the order given. States: issued, needs_name and waiting_login
-- are saved; duplicate, not_on_list and blocked are not. p_check_only reports and saves nothing.
create function public.award_certificates(p_batch jsonb, p_rows jsonb, p_check_only boolean default true)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row     record;
  v_member  public.members%rowtype;
  v_known   boolean;
  v_name    text;
  v_state   text;
  v_id      uuid;
  v_event   text := btrim(p_batch ->> 'event_name');
  v_signers bigint[] := '{}';
  v_results jsonb := '[]';
  v_saved   integer;
begin
  if not private.is_super_admin() then
    raise exception 'Only a Super Admin can issue certificates' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'Send between 1 and 500 students at a time' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_rows) r where r ->> 'placement' is not null) then
    select coalesce(array_agg(s.id order by s.position), '{}') into v_signers
    from public.certificate_signers s where s.active;
    if cardinality(v_signers) <> 2 and not p_check_only then
      raise exception 'The Secretary''s and Deputy Secretary''s signatures are not loaded yet' using errcode = 'PT409';
    end if;
  end if;

  begin
    -- Members are locked in one order, so two Super Admins issuing at once cannot deadlock.
    for v_row in
      select r.n, lower(btrim(r.value ->> 'email')) as email, r.value ->> 'placement' as placement,
             nullif(btrim(r.value ->> 'custom_title'), '') as custom_title,
             nullif(btrim(r.value ->> 'team'), '') as team
      from jsonb_array_elements(p_rows) with ordinality as r(value, n)
      order by 2, r.n
    loop
      if v_row.email is null or v_row.email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
        raise exception 'Row % has no valid email', v_row.n using errcode = '22023';
      end if;
      v_name := null;
      select * into v_member from public.members m where m.email = v_row.email for update;
      v_known := found;
      if v_known then
        v_name := coalesce(v_member.certificate_name, v_member.full_name);
        v_state := case when v_member.account_status = 'active' then 'needs_name' else 'blocked' end;
      else
        select r.full_name into v_name from public.member_roster r where r.email = v_row.email;
        v_state := case when found then 'waiting_login' else 'not_on_list' end;
      end if;

      if v_state in ('needs_name', 'waiting_login') then
        insert into public.certificate_awards
          (email, member_id, placement, custom_title, community_code, event_name, event_date,
           event_end_date, team, signer_ids, awarded_by)
        values
          (v_row.email, case when v_known then v_member.id end, v_row.placement, v_row.custom_title,
           p_batch ->> 'community_code', v_event, (p_batch ->> 'event_date')::date,
           (p_batch ->> 'event_end_date')::date, v_row.team,
           case when v_row.placement is null then '{}' else v_signers end, (select auth.uid()))
        on conflict do nothing
        returning id into v_id;
        if v_id is null then
          v_state := 'duplicate';
        elsif v_known and private.issue_waiting_awards(v_member.id) > 0 then
          v_state := 'issued';
        end if;
      end if;
      v_results := v_results || jsonb_build_object('n', v_row.n, 'email', v_row.email, 'name', v_name, 'state', v_state);
    end loop;

    if p_check_only then
      raise exception 'undo' using errcode = 'CK000'; -- rolls the rows back; v_results survives
    end if;
  exception when sqlstate 'CK000' then null;
  end;

  if not p_check_only then
    select count(*) into v_saved from jsonb_array_elements(v_results) r
    where r ->> 'state' in ('issued', 'needs_name', 'waiting_login');
    if v_saved > 0 then
      perform private.write_audit('certificates.award', 'certificate_awards', null, null,
        jsonb_build_object('event', v_event, 'saved', v_saved,
          'issued', (select count(*) from jsonb_array_elements(v_results) r where r ->> 'state' = 'issued')));
    end if;
  end if;
  return (select jsonb_agg(r - 'n' order by (r ->> 'n')::integer) from jsonb_array_elements(v_results) r);
end;
$$;

create function public.cancel_certificate_award(p_id uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_award public.certificate_awards%rowtype;
begin
  if not private.is_super_admin() then
    raise exception 'Only a Super Admin can cancel certificates' using errcode = '42501';
  end if;
  update public.certificate_awards a
     set cancelled_at = now(), cancelled_by = (select auth.uid()), cancel_reason = private.clean_reason(p_reason, true)
   where a.id = p_id and a.cancelled_at is null
  returning * into v_award;
  if not found then
    raise exception 'This certificate does not exist or is already cancelled' using errcode = 'PT409';
  end if;
  perform private.write_audit('certificates.cancel', 'certificate_awards', v_award.id::text, null,
    jsonb_build_object('code', v_award.code, 'event', v_award.event_name, 'kind', v_award.kind, 'reason', v_award.cancel_reason));
  return v_award.id;
end;
$$;

-- ── Reading ────────────────────────────────────────────────────────────────

-- What the certificate prints, and all that verification shows: no email, roll number or account.
create function private.award_facts(a public.certificate_awards) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', a.code, 'name', a.recipient_name, 'kind', a.kind, 'placement', a.placement,
    'custom_title', a.custom_title, 'community_code', a.community_code, 'event_name', a.event_name,
    'event_date', a.event_date, 'event_end_date', a.event_end_date, 'team', a.team, 'issued_at', a.issued_at);
$$;

create function private.award_signers(p_ids bigint[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'role', s.role, 'signature', s.signature) order by s.position), '[]')
  from public.certificate_signers s where s.id = any (p_ids);
$$;

create function public.list_certificate_awards() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then
    raise exception 'Only a Super Admin can see all certificates' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'signers', private.award_signers(array(select s.id from public.certificate_signers s where s.active)),
    'rows', coalesce((
      select jsonb_agg(private.award_facts(a) || jsonb_build_object('id', a.id, 'email', a.email,
          'name', coalesce(a.recipient_name, m.full_name, r.full_name),
          'awarded_at', a.awarded_at, 'cancelled_at', a.cancelled_at, 'cancel_reason', a.cancel_reason,
          'state', case when a.cancelled_at is not null then 'cancelled' when a.code is not null then 'issued'
                        when m.id is not null then 'needs_name' else 'waiting_login' end)
        order by a.awarded_at desc, a.placement nulls last, a.email)
      from public.certificate_awards a
      left join public.members m on m.id = a.member_id or (a.member_id is null and m.email = a.email)
      left join public.member_roster r on r.email = a.email), '[]'));
end;
$$;

create function public.list_my_awards() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_active_member() then
    raise exception 'Account is not active' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(private.award_facts(a) || jsonb_build_object('id', a.id) order by a.awarded_at desc, a.placement nulls last, a.id)
    from public.certificate_awards a
    join public.members m on m.id = (select auth.uid())
    where a.cancelled_at is null and (a.member_id = m.id or (a.member_id is null and a.email = m.email))), '[]');
end;
$$;

-- The printable certificate with its signatures: only for its owner and Super Admins.
create function public.get_certificate(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_active_member() then
    raise exception 'Account is not active' using errcode = '42501';
  end if;
  return (
    select private.award_facts(a) || jsonb_build_object('signers', private.award_signers(a.signer_ids))
    from public.certificate_awards a
    where a.code = p_code and a.cancelled_at is null
      and (a.member_id = (select auth.uid()) or private.is_super_admin()));
end;
$$;

-- Public. Forgives lower case, a missing dash, and O, I or L typed for 0 and 1. The older
-- certificates released from an event are looked up by their long ID.
create function public.verify_certificate(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_code text := upper(regexp_replace(left(p_code, 100), '[^A-Za-z0-9]', '', 'g'));
begin
  if v_code ~ '^SH[0-9]{2}[0-9A-Z]{6}$' then
    return (
      select private.award_facts(a) || jsonb_build_object(
        'status', case when a.cancelled_at is null then 'valid' else 'cancelled' end, 'cancelled_at', a.cancelled_at)
      from public.certificate_awards a
      where a.code = left(v_code, 4) || '-' || translate(right(v_code, 6), 'OIL', '011'));
  end if;
  if v_code ~ '^[0-9A-F]{32}$' then
    return (
      select jsonb_build_object('code', c.id, 'status', 'valid', 'name', c.certificate_name, 'kind', 'participation',
        'community_code', k.code, 'event_name', e.name,
        'event_date', (e.starts_at at time zone 'Asia/Kolkata')::date, 'issued_at', c.issued_at)
      from public.issued_certificates c
      join public.events e on e.id = c.event_id
      left join public.communities k on k.id = e.community_id
      where c.id = v_code::uuid);
  end if;
  return null;
end;
$$;

-- ── Existing functions that change ─────────────────────────────────────────

-- Body as 20261009150200, plus: a waiting award also asks for the name, and confirming issues it.
create or replace function public.confirm_my_certificate_name(p_name text) returns text language plpgsql security definer set search_path='' as $$
declare m public.members; n text:=btrim(p_name); eid uuid;
begin
 if not private.is_active_member() then raise exception 'Account is not active' using errcode='42501'; end if;
 if n is null or length(n) not between 1 and 200 then raise exception 'Enter your certificate name, at most 200 characters' using errcode='22023'; end if;
 select * into m from public.members where id=auth.uid() for update;
 if m.certificate_name is not null and m.certificate_name<>n then raise exception 'Certificate name is locked; request a correction' using errcode='PT409'; end if;
 if not exists(select 1 from public.certificate_awards a where (a.member_id=m.id or (a.member_id is null and a.email=m.email)) and a.cancelled_at is null)
  and not exists(select 1 from public.event_registrations r join public.events e on e.id=r.event_id join public.event_attendance a on a.event_id=e.id and a.member_id=r.member_id where r.member_id=m.id and e.certificates_released_at is not null and ((e.attendance_mode='meet' and a.duration_seconds>=1200) or (e.attendance_mode='reviewed' and a.reviewed_eligible))) then raise exception 'A released event certificate must need your name first' using errcode='PT409'; end if;
 update public.members set certificate_name=n,certificate_name_confirmed_at=coalesce(certificate_name_confirmed_at,now()) where id=m.id;
 for eid in select event_id from public.event_registrations where member_id=m.id loop perform private.issue_eligible_certificates(eid,m.id); end loop;
 perform private.issue_waiting_awards(m.id);
 return n;
end; $$;

-- Body as 20261009150200, but only a Super Admin releases for now. Reopening this to organizers
-- brings back the manages_event and manages_scope checks.
create or replace function public.release_event_certificates(p_event_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.events; n integer; pending integer;
begin
 if private.is_super_admin() is not true then raise exception 'Only a Super Admin can release certificates' using errcode='42501'; end if;
 select * into e from public.events where id=p_event_id for update;
 if not found then raise exception 'This event does not exist' using errcode='22023'; end if;
 if e.certificate_template_url is null or e.published_at is null or e.deleted_at is not null or e.cancelled_at is not null then raise exception 'A published active event and signed template are required' using errcode='22023'; end if;
 update public.events set certificates_released_by=case when certificates_released_at is null then auth.uid() else certificates_released_by end,certificates_released_at=coalesce(certificates_released_at,now()) where id=e.id;
 n:=private.issue_eligible_certificates(e.id);
 select count(*) into pending from public.event_registrations r join public.members m on m.id=r.member_id join public.event_attendance a on a.event_id=r.event_id and a.member_id=r.member_id
 where r.event_id=e.id and m.account_status='active' and m.certificate_name is null and ((e.attendance_mode='meet' and a.duration_seconds>=1200) or (e.attendance_mode='reviewed' and a.reviewed_eligible));
 perform private.write_audit('certificates.release','events',e.id::text,null,jsonb_build_object('issued',n,'pending_names',pending)); return jsonb_build_object('issued',n,'pending_names',pending);
end; $$;

-- A hard-deleted member's certificates still verify, without their name.
create function private.redact_member_awards() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.certificate_awards a
   where a.code is null and (a.member_id = old.id or a.email = old.email);
  update public.certificate_awards a
     set recipient_name = null, team = null, email = 'deleted-' || old.id::text || '@deleted.invalid'
   where a.member_id = old.id;
  return null;
end;
$$;
create trigger members_redact_awards after update of anonymised_at on public.members
  for each row when (old.anonymised_at is null and new.anonymised_at is not null)
  execute function private.redact_member_awards();

-- ── Grants ─────────────────────────────────────────────────────────────────

revoke execute on function private.new_certificate_code(), private.issue_waiting_awards(uuid),
  private.award_facts(public.certificate_awards), private.award_signers(bigint[]), private.redact_member_awards(),
  public.award_certificates(jsonb, jsonb, boolean), public.cancel_certificate_award(uuid, text),
  public.list_certificate_awards(), public.list_my_awards(), public.get_certificate(text), public.verify_certificate(text)
  from public, anon, authenticated, service_role;
grant execute on function public.award_certificates(jsonb, jsonb, boolean), public.cancel_certificate_award(uuid, text),
  public.list_certificate_awards(), public.list_my_awards(), public.get_certificate(text) to authenticated;
grant execute on function public.verify_certificate(text) to anon, authenticated;
