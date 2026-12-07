-- Web Ops role, phase 1 (spec 009, 2026-12-07)
-- Web Ops members build and fix the site. They get a read-only, house-wide view of the admin
-- lounge so they can check their work on production. Nothing here changes a write path: every
-- write and request RPC keeps its own checks, and Web Ops passes none of them.
-- * The WebAdmin adds Web Ops directly (no second approval); any Super Admin can end it.
-- * Web Ops lives in its own table, not admin_assignments, so an RC or Head can also hold it.
-- * Reads are additive: a permissive SELECT policy per admin table, and the "whole house" branch of
--   the admin read RPCs now uses sees_house() (Super Admin or Web Ops) instead of is_super_admin().
-- * Closed to Web Ops: blacklist_entries, member_private, the house-upload directory, bulk exports.

-- ── The WebAdmin account ───────────────────────────────────────────────────

alter table public.super_admin_allowlist add column web_admin boolean not null default false;
create unique index super_admin_allowlist_one_web_admin on public.super_admin_allowlist (web_admin)
  where web_admin;

-- Same lookup-by-email as 20261001232700_super_admins.sql: no ids in the repo, skipped where absent.
update public.super_admin_allowlist s set web_admin = true
from auth.users u
where u.id = s.user_id and lower(u.email) = 'sundarbans-webad@ds.study.iitm.ac.in';

create function private.is_web_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.is_super_admin())
     and exists (select 1 from public.super_admin_allowlist s
                 where s.user_id = (select auth.uid()) and s.web_admin);
$$;

-- ── Web Ops members ────────────────────────────────────────────────────────

create table public.web_ops_members (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.members (id),
  added_by   uuid not null references public.members (id),
  started_at timestamptz not null default now(),
  ended_at   timestamptz,
  ended_by   uuid references public.members (id),
  constraint web_ops_members_period_check check (ended_at is null or ended_at >= started_at),
  constraint web_ops_members_end_check check ((ended_at is null) = (ended_by is null))
);

comment on table public.web_ops_members is
  'Web Ops team (spec 009). Active = ended_at is null. Rows are never deleted.';

create unique index web_ops_members_one_active on public.web_ops_members (member_id) where ended_at is null;
create index web_ops_members_added_by_idx on public.web_ops_members (added_by);
create index web_ops_members_ended_by_idx on public.web_ops_members (ended_by) where ended_by is not null;

alter table public.web_ops_members enable row level security;
revoke all on table public.web_ops_members from public, anon, authenticated, service_role;

-- Live on every call, like is_super_admin(): a suspended or deleted member loses it at once.
create function private.is_web_ops()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.web_ops_members w
    join public.members m on m.id = w.member_id
    where w.member_id = (select auth.uid())
      and w.ended_at is null
      and m.account_status = 'active'
      and m.deleted_at is null
  );
$$;

-- Read paths only. Never use this to authorize a write.
create function private.sees_house()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.is_super_admin()) or (select private.is_web_ops());
$$;

revoke execute on function private.is_web_admin(), private.is_web_ops(), private.sees_house() from public, anon;
grant execute on function private.is_web_admin(), private.is_web_ops(), private.sees_house() to authenticated, service_role;

grant select on table public.web_ops_members to authenticated;
create policy web_ops_members_select on public.web_ops_members for select to authenticated
  using ((select private.sees_house()));

-- ── Add, end, list ─────────────────────────────────────────────────────────

create function public.add_web_ops(p_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email  text := lower(btrim(coalesce(p_email, '')));
  v_member public.members%rowtype;
  v_id     uuid;
begin
  if not private.is_web_admin() then
    raise exception 'Only the WebAdmin can add Web Ops members' using errcode = '42501';
  end if;

  select * into v_member from public.members m where m.email = v_email for update;
  if not found or v_member.account_status <> 'active' or v_member.deleted_at is not null then
    raise exception 'No active member has this email. They must sign in to the Lounge once first.'
      using errcode = 'PT409';
  end if;
  if exists (select 1 from public.super_admin_allowlist s where s.user_id = v_member.id) then
    raise exception 'Super Admins already see everything' using errcode = 'PT409';
  end if;
  if exists (select 1 from public.web_ops_members w where w.member_id = v_member.id and w.ended_at is null) then
    raise exception 'This member is already on Web Ops' using errcode = 'PT409';
  end if;

  insert into public.web_ops_members (member_id, added_by)
  values (v_member.id, (select auth.uid()))
  returning id into v_id;

  -- Targets the member, so the activity feed names who was added.
  perform private.write_audit('web_ops.add', 'members', v_member.id::text, null,
    jsonb_build_object('web_ops_id', v_id, 'email', v_member.email));
  return v_id;
end;
$$;

create function public.end_web_ops(p_member_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.web_ops_members%rowtype;
begin
  if not private.is_super_admin() then
    raise exception 'Only a Super Admin can end Web Ops access' using errcode = '42501';
  end if;

  update public.web_ops_members w
     set ended_at = now(), ended_by = (select auth.uid())
   where w.member_id = p_member_id and w.ended_at is null
  returning * into v_row;
  if not found then
    raise exception 'This member is not on Web Ops' using errcode = 'PT409';
  end if;

  perform private.write_audit('web_ops.end', 'members', v_row.member_id::text,
    jsonb_build_object('web_ops_id', v_row.id, 'started_at', v_row.started_at),
    jsonb_build_object('ended_at', v_row.ended_at));
  return v_row.id;
end;
$$;

create function public.list_web_ops()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.sees_house() then
    raise exception 'Only Super Admins and Web Ops can see the Web Ops team' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'can_add', private.is_web_admin(),
    'can_end', private.is_super_admin(),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'member_id', m.id, 'full_name', m.full_name, 'preferred_name', m.preferred_name,
        'email', m.email, 'member_code', m.member_code, 'google_avatar_url', m.google_avatar_url,
        'started_at', w.started_at,
        'added_by', jsonb_build_object('id', a.id, 'full_name', a.full_name, 'email', a.email)
      ) order by w.started_at, w.id)
      from public.web_ops_members w
      join public.members m on m.id = w.member_id
      left join public.members a on a.id = w.added_by
      where w.ended_at is null and m.account_status = 'active' and m.deleted_at is null), '[]'::jsonb));
end;
$$;

revoke execute on function public.add_web_ops(text), public.end_web_ops(uuid), public.list_web_ops()
  from public, anon, service_role;
grant execute on function public.add_web_ops(text), public.end_web_ops(uuid), public.list_web_ops()
  to authenticated;

-- ── Dashboard role ─────────────────────────────────────────────────────────

create or replace function public.get_my_dashboard()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_region      smallint;
  v_communities smallint[];
  v_position    public.admin_position;
begin
  if not (select private.is_active_member()) then
    raise exception 'Account is not active' using errcode = 'insufficient_privilege';
  end if;

  if (select private.is_super_admin()) then
    return jsonb_build_object('role', 'super_admin', 'position', null, 'region_id', null, 'community_id', null);
  end if;

  -- Precedence (spec 009): Web Ops before positions; a position's powers stay in the database.
  if (select private.is_web_ops()) then
    return jsonb_build_object('role', 'web_ops', 'position', null, 'region_id', null, 'community_id', null);
  end if;

  v_region := (select private.my_rc_region());
  if v_region is not null then
    return jsonb_build_object('role', 'admin', 'position', 'rc', 'region_id', v_region, 'community_id', null);
  end if;

  v_communities := (select private.my_community_ids());
  if cardinality(v_communities) > 0 then
    select a.position into v_position
    from public.admin_assignments a
    where a.member_id = (select auth.uid()) and a.ended_at is null and a.community_id = v_communities[1];

    return jsonb_build_object('role', 'admin', 'position', v_position, 'region_id', null,
                              'community_id', v_communities[1]);
  end if;

  return jsonb_build_object('role', 'normal', 'position', null, 'region_id', null, 'community_id', null);
end;
$$;

-- ── Audit: Web Ops is its own actor role ───────────────────────────────────

alter table public.audit_log drop constraint audit_log_actor_role_check;
alter table public.audit_log add constraint audit_log_actor_role_check check (
  actor_role is null
  or actor_role in ('super_admin', 'web_ops', 'rc', 'head', 'co_head', 'member', 'system')
);

do $patch$
declare
  v_body text := pg_get_functiondef('private.write_audit(text,text,text,jsonb,jsonb,uuid,text,uuid)'::regprocedure);
  v_anchor text := '  else' || chr(10) || '    select a.position::text into v_role';
begin
  if position(v_anchor in v_body) = 0 then
    raise exception 'write_audit changed: anchor not found, update this migration';
  end if;
  execute replace(v_body, v_anchor,
    '  elsif exists (select 1 from public.web_ops_members w where w.member_id = v_actor and w.ended_at is null) then'
    || chr(10) || '    v_role := ''web_ops'';' || chr(10) || v_anchor);
end;
$patch$;

-- ── Read RLS: additive SELECT policies ─────────────────────────────────────

do $policies$
declare
  v_table text;
begin
  foreach v_table in array array[
    'admin_assignments', 'announcements', 'approval_requests', 'audit_log',
    'certificate_name_requests', 'community_members', 'community_registrations', 'event_attendance',
    'event_registrations', 'events', 'form_responses', 'issued_certificates', 'lounge_forms',
    'member_region_requests', 'member_roster', 'members', 'regional_registrations'
  ] loop
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select private.is_web_ops()))',
      v_table || '_web_ops_read', v_table);
  end loop;
end;
$policies$;

-- ── Read RPCs: the "whole house" branch ────────────────────────────────────
-- These are read-only (or, for admin_lookup_email, read + audit). Each super-admin check in them
-- only widens what is returned, so it becomes sees_house(). The count guards against drift.

do $patch$
declare
  v_fn       record;
  v_body     text;
  v_needle   text := 'private.is_super_admin()';
  v_found    int;
begin
  for v_fn in
    select * from (values
      ('public.admin_audit_feed(text[],text[],uuid,uuid,text,text,timestamptz,timestamptz,text,timestamptz,bigint,integer)', 1),
      ('public.list_students(text,text,smallint,smallint,integer)', 1),
      ('public.search_members(text,boolean)', 1),
      ('public.get_community_registrants()', 1),
      ('public.get_form_drive_folder(uuid)', 1),
      ('public.admin_lookup_email(text)', 2)
    ) as t(sig, expected)
  loop
    v_body := pg_get_functiondef(v_fn.sig::regprocedure);
    v_found := (length(v_body) - length(replace(v_body, v_needle, ''))) / length(v_needle);
    if v_found <> v_fn.expected then
      raise exception '% has % super-admin checks, expected %: update this migration', v_fn.sig, v_found, v_fn.expected;
    end if;
    execute replace(v_body, v_needle, 'private.sees_house()');
  end loop;
end;
$patch$;

-- The audit feed accepts the new role as a filter.
do $patch$
declare
  v_body text := pg_get_functiondef('public.admin_audit_feed(text[],text[],uuid,uuid,text,text,timestamptz,timestamptz,text,timestamptz,bigint,integer)'::regprocedure);
  v_old  text := 'not in (''super_admin'', ''rc'',';
begin
  if position(v_old in v_body) = 0 then
    raise exception 'admin_audit_feed role filter changed: update this migration';
  end if;
  execute replace(v_body, v_old, 'not in (''super_admin'', ''web_ops'', ''rc'',');
end;
$patch$;

-- Requests: Web Ops sees every row; only Super Admins (and an RC for its region) can decide.
create or replace function public.admin_dashboard_requests(p_status text default 'pending', p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_sa boolean := private.is_super_admin();
  v_house boolean := private.sees_house();
  v_rc smallint := private.my_rc_region();
  v_result jsonb;
begin
  if not v_house and v_rc is null and cardinality(private.my_community_ids()) = 0 then
    raise exception 'Only a Regional Coordinator or Super Admin can read requests' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('pending', 'decided') or p_offset is null or p_offset < 0 then
    raise exception 'Invalid request filter' using errcode = '22023';
  end if;
  with visible as (
    select r.id, r.status::text, r.requested_at, r.target_member_id,
      to_jsonb(r) || jsonb_build_object('category', 'admin',
        'target', coalesce(r.target_snapshot->'member', r.target_snapshot),
        'requester', jsonb_build_object('full_name', m.full_name),
        'can_decide', r.status = 'pending' and v_sa and r.requested_by <> auth.uid(),
        'waiting_on', case when r.requested_by = auth.uid() and v_sa then 'Another Super Admin' else 'A Super Admin' end) as body
    from public.approval_requests r
    left join public.members m on m.id = r.requested_by
    where v_house or r.requested_by = auth.uid()
    union all
    select r.id, r.status, r.requested_at, r.member_id,
      to_jsonb(r) || jsonb_build_object('category', 'region', 'type', 'region',
        'member', jsonb_build_object('id', m.id, 'full_name', m.full_name, 'preferred_name', m.preferred_name, 'email', m.email, 'member_code', m.member_code, 'region_id', m.region_id),
        'can_decide', r.status = 'pending' and r.member_id <> auth.uid() and (v_sa or r.from_region_id = v_rc),
        'waiting_on', 'Another coordinator or Super Admin')
    from public.member_region_requests r
    join public.members m on m.id = r.member_id
    where v_house or r.from_region_id = v_rc
    union all
    select r.id, r.status, r.requested_at, r.member_id,
      to_jsonb(r) || jsonb_build_object('category', 'certificate', 'type', 'certificate',
        'member', jsonb_build_object('id', m.id, 'full_name', m.full_name, 'preferred_name', m.preferred_name, 'email', m.email, 'member_code', m.member_code, 'region_id', m.region_id),
        'can_decide', r.status = 'pending' and v_sa and r.member_id <> auth.uid(),
        'waiting_on', 'Another Super Admin')
    from public.certificate_name_requests r
    join public.members m on m.id = r.member_id
    where v_house
  ), filtered as (
    select * from visible where (p_status = 'pending') = (status = 'pending')
  ), page as (
    select * from filtered order by requested_at desc, id limit 100 offset p_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'rows', coalesce((select jsonb_agg(p.body || jsonb_build_object(
      'age_seconds', greatest(0, extract(epoch from now() - p.requested_at)),
      'history', coalesce((select jsonb_agg(h.body order by h.requested_at desc, h.id)
        from visible h where h.target_member_id = p.target_member_id and h.id <> p.id and h.status <> 'pending'), '[]'::jsonb)
    ) order by p.requested_at desc, p.id) from page p), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- Overview: Web Ops sees the house-wide numbers; "for you" counts only what the caller can decide.
create or replace function public.admin_dashboard_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_sa boolean := private.is_super_admin();
  v_house boolean := private.sees_house();
  v_rc smallint := private.my_rc_region();
  v_members boolean;
  v_requests jsonb := '[]';
  v_result jsonb;
begin
  if not v_house and v_rc is null and cardinality(private.my_community_ids()) = 0 then
    raise exception 'Admin access is required' using errcode = '42501';
  end if;
  v_members := v_house or v_rc is not null;
  if v_members then
    v_requests := public.admin_dashboard_requests()->'rows';
  end if;
  with members as materialized (
    select m.* from public.members m
    where v_members and (v_house or m.region_id = v_rc) and m.account_status <> 'deleted'
  ), roster as materialized (
    select r.* from public.member_roster r where v_members and (v_house or r.region_id = v_rc)
  ), events as materialized (
    select e.* from public.events e
    where e.deleted_at is null and (v_house or private.manages_event(e.id))
  ), queue as (
    select r.requested_at, v_sa and r.requested_by <> auth.uid() as can_decide
    from public.approval_requests r where v_members and r.status = 'pending' and (v_house or r.requested_by = auth.uid())
    union all
    select r.requested_at, r.member_id <> auth.uid() and (v_sa or r.from_region_id = v_rc)
    from public.member_region_requests r where v_members and r.status = 'pending' and (v_house or r.from_region_id = v_rc)
    union all
    select r.requested_at, v_sa and r.member_id <> auth.uid()
    from public.certificate_name_requests r where v_house and r.status = 'pending'
  )
  select jsonb_build_object(
    'counts', case when v_members then jsonb_build_object(
      'members', (select count(*) from members),
      'roster', (select count(*) from roster),
      'unassigned', (select count(*) from members where region_id is null) + (select count(*) from roster where region_id is null),
      'new_week', (select count(*) from members where created_at >= now() - interval '7 days'),
      'previous_week', (select count(*) from members where created_at >= now() - interval '14 days' and created_at < now() - interval '7 days')
    ) else null end,
    'queue', case when v_members then (
      select jsonb_build_object('for_you', count(*) filter (where q.can_decide),
        'waiting', count(*) filter (where not q.can_decide),
        'oldest_seconds', coalesce(max(extract(epoch from now() - q.requested_at)), 0))
      from queue q
    ) else null end,
    'requests', v_requests,
    'events', (select coalesce(jsonb_agg(to_jsonb(e) || jsonb_build_object('registrations',
      (select count(*) from public.event_registrations r where r.event_id = e.id)) order by e.starts_at, e.id), '[]')
      from (select * from events where published_at <= now() and ends_at > now() and cancelled_at is null and not archive order by starts_at, id limit 5) e),
    'forms', (select coalesce(jsonb_agg(to_jsonb(f) || jsonb_build_object('responses',
      (select count(*) from public.form_responses r where r.form_id = f.id)) order by f.closes_at, f.id), '[]')
      from (select f.id, f.title, f.closes_at from public.lounge_forms f
        where (v_house or private.manages_form(f.id)) and f.archived_at is null and f.is_open and f.published_at <= now()
          and (f.opens_at is null or f.opens_at <= now()) and (f.closes_at is null or f.closes_at > now()) order by f.closes_at, f.id limit 4) f),
    'notices', (select coalesce(jsonb_agg(to_jsonb(n) order by n.starts_at desc, n.id), '[]')
      from (select n.id, n.title, n.starts_at, n.ends_at, n.region_id from public.announcements n
        where v_members and (v_house or private.manages_scope(n.region_id, n.community_id)) and n.published_at is not null
          and n.starts_at <= now() and (n.ends_at is null or n.ends_at > now()) order by n.starts_at desc, n.id limit 4) n),
    'joins', (select coalesce(jsonb_agg(jsonb_build_object('day', d.day::date, 'count',
      (select count(*) from members m where (m.created_at at time zone 'Asia/Kolkata')::date = d.day::date)) order by d.day), '[]')
      from generate_series((now() at time zone 'Asia/Kolkata')::date - 6, (now() at time zone 'Asia/Kolkata')::date, interval '1 day') d(day) where v_members),
    'regions', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'name', r.name, 'code', r.code,
      'members', (select count(*) from members m where m.region_id = r.id),
      'roster', (select count(*) from roster m where m.region_id = r.id),
      'new_week', (select count(*) from members m where m.region_id = r.id and m.created_at >= now() - interval '7 days'),
      'coordinators', (select count(*) from public.admin_assignments a join public.members m on m.id = a.member_id
        where a.region_id = r.id and a.position = 'rc' and a.ended_at is null and m.account_status = 'active' and m.deleted_at is null and m.region_id = r.id),
      'next_event', (select jsonb_build_object('id', e.id, 'name', e.name, 'starts_at', e.starts_at) from events e
        where e.region_id = r.id and e.published_at <= now() and e.starts_at > now() and e.cancelled_at is null and not e.archive order by e.starts_at, e.id limit 1)
    ) order by r.name), '[]') from public.regions r where v_members and (v_house or r.id = v_rc)),
    'audit', (select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc, a.id), '[]')
      from (select a.id, a.action, a.created_at, a.result, m.full_name as actor from public.audit_log a left join public.members m on m.id = a.actor_id where v_house order by a.created_at desc, a.id limit 6) a)
  ) into v_result;
  return v_result;
end;
$$;
