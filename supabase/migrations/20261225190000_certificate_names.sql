-- Certificates without a name to confirm (follows 20261225160000).
-- * The printed name is the one on the Super Admin's list, else the name on the student's record.
-- * A student with an account gets the certificate at once; anyone else the first time their Lounge
--   opens. Only a student with no name anywhere still waits, until they fill in their profile.
-- * list_my_awards also returns the signatures, so the Lounge can draw and download each certificate.

-- The caller holds the member's row lock.
create or replace function private.issue_waiting_awards(p_member uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.members%rowtype;
  v_award  uuid;
  v_count  integer := 0;
begin
  select * into v_member from public.members where id = p_member;
  if v_member.account_status is distinct from 'active' then
    return 0;
  end if;
  for v_award in
    select a.id from public.certificate_awards a
    where (a.member_id = v_member.id or (a.member_id is null and a.email = v_member.email))
      and a.code is null and a.cancelled_at is null
      and coalesce(a.recipient_name, v_member.certificate_name, v_member.full_name) is not null
    order by a.awarded_at, a.id for update
  loop
    update public.certificate_awards
       set code = private.new_certificate_code(), issued_at = now(),
           member_id = v_member.id, 
           recipient_name = coalesce(recipient_name, v_member.certificate_name, v_member.full_name)
     where id = v_award;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- As 20261225160000, plus an optional "name" on each row.
create or replace function public.award_certificates(p_batch jsonb, p_rows jsonb, p_check_only boolean default true)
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
             nullif(btrim(r.value ->> 'team'), '') as team,
             nullif(btrim(regexp_replace(r.value ->> 'name', '\s+', ' ', 'g')), '') as name
      from jsonb_array_elements(p_rows) with ordinality as r(value, n)
      order by 2, r.n
    loop
      if v_row.email is null or v_row.email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
        raise exception 'Row % has no valid email', v_row.n using errcode = '22023';
      end if;
      if length(v_row.name) > 200 then
        raise exception 'Row % has a name longer than 200 characters', v_row.n using errcode = '22023';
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
          (email, recipient_name, member_id, placement, custom_title, community_code, event_name, event_date,
           event_end_date, team, signer_ids, awarded_by)
        values
          (v_row.email, v_row.name, case when v_known then v_member.id end, v_row.placement, v_row.custom_title,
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
      v_results := v_results || jsonb_build_object('n', v_row.n, 'email', v_row.email, 'name', coalesce(v_row.name, v_name), 'state', v_state);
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

drop function public.list_my_awards();
create function public.list_my_awards() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_member public.members%rowtype;
begin
  if not private.is_active_member() then
    raise exception 'Account is not active' using errcode = '42501';
  end if;
  select * into v_member from public.members where id = (select auth.uid());
  if exists (select 1 from public.certificate_awards a
             where a.code is null and a.cancelled_at is null
               and (a.member_id = v_member.id or (a.member_id is null and a.email = v_member.email))) then
    perform 1 from public.members where id = v_member.id for update;
    perform private.issue_waiting_awards(v_member.id);
  end if;
  return coalesce((
    select jsonb_agg(private.award_facts(a) || jsonb_build_object('id', a.id, 'signers', private.award_signers(a.signer_ids))
                     order by a.awarded_at desc, a.placement nulls last, a.id)
    from public.certificate_awards a
    where a.cancelled_at is null
      and (a.member_id = v_member.id or (a.member_id is null and a.email = v_member.email))), '[]');
end;
$$;
revoke execute on function public.list_my_awards() from public, anon, authenticated, service_role;
grant execute on function public.list_my_awards() to authenticated;

-- Back to 20261009150200: only the older event certificates ask for a name.
create or replace function public.confirm_my_certificate_name(p_name text) returns text language plpgsql security definer set search_path='' as $$
declare m public.members; n text:=btrim(p_name); eid uuid;
begin
 if not private.is_active_member() then raise exception 'Account is not active' using errcode='42501'; end if;
 if n is null or length(n) not between 1 and 200 then raise exception 'Enter your certificate name, at most 200 characters' using errcode='22023'; end if;
 select * into m from public.members where id=auth.uid() for update;
 if m.certificate_name is not null and m.certificate_name<>n then raise exception 'Certificate name is locked; request a correction' using errcode='PT409'; end if;
 if not exists(select 1 from public.event_registrations r join public.events e on e.id=r.event_id join public.event_attendance a on a.event_id=e.id and a.member_id=r.member_id where r.member_id=m.id and e.certificates_released_at is not null and ((e.attendance_mode='meet' and a.duration_seconds>=1200) or (e.attendance_mode='reviewed' and a.reviewed_eligible))) then raise exception 'A released event certificate must need your name first' using errcode='PT409'; end if;
 update public.members set certificate_name=n,certificate_name_confirmed_at=coalesce(certificate_name_confirmed_at,now()) where id=m.id;
 for eid in select event_id from public.event_registrations where member_id=m.id loop perform private.issue_eligible_certificates(eid,m.id); end loop;
 return n;
end; $$;
