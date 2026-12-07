-- Web Ops role, phase 2 (spec 009, 2026-12-07)
-- Web Ops can draft house-wide events, forms and notices and file the RC member requests, so they
-- can test those flows end to end. A Super Admin still publishes and approves everything:
-- * Events: Web Ops drafts exactly like an RC house draft (is_my_house_draft), and asks to publish
--   with the existing event_publish request. Approving any house event now also publishes its
--   registration forms, for RC and Web Ops drafts alike, and a pending request freezes them.
-- * Forms: standalone house forms they drafted, or forms on their own draft events. Every Web Ops
--   form needs a Super Admin to publish (form_publish request).
-- * Notices: saved unpublished; a Super Admin publishes from Notices. There is no notice request.
-- * Member requests: profile update, deletion and blacklist, house-wide. Admin targets stay
--   Super Admin only and lock_request_for_review stays Super Admin only.

-- Apply one anchored edit to a live function body, refusing if the anchor count drifted.
create function pg_temp.patch_fn(p_fn regprocedure, p_anchor text, p_new text, p_count integer default 1)
returns void
language plpgsql
as $$
declare
  v_body text := pg_get_functiondef(p_fn);
  v_n integer := (length(v_body) - length(replace(v_body, p_anchor, ''))) / length(p_anchor);
begin
  if v_n <> p_count then
    raise exception '% changed: anchor found % times, expected %: %', p_fn, v_n, p_count, p_anchor;
  end if;
  execute replace(v_body, p_anchor, p_new);
end;
$$;

-- ── Drafts: Web Ops counts as a house drafter ──────────────────────────────
-- Widening this one helper gives Web Ops the RC house-draft path everywhere it is used: the events
-- insert/update/select policies, manages_event (posters, forms on the event, soft delete) and
-- request_event_publish. The draft stops being theirs once a Super Admin publishes it.

create or replace function private.is_my_house_draft(p_region smallint, p_community smallint,
                                                     p_published_at timestamptz, p_created_by uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_region is null and p_community is null and p_published_at is null
     and p_created_by = (select auth.uid())
     and ((select private.my_rc_region()) is not null or (select private.is_web_ops()));
$$;

-- Approving a house event publishes its registration forms too, as they stand. The two request
-- kinds never overlap on one event: an event request is refused while one of its forms has a
-- pending request, and a form request is refused while its event has one (request_* patches
-- below). A pending event request also freezes its forms (gate_form_publish below). So approval
-- touches no form request, and the Super Admin approves the forms they saw. Forms that are
-- archived, closed or still have a pending request (filed before these rules) stay as they are.
-- Locks: forms, then the event, the order save_lounge_form uses.
create or replace function private.approve_event_publish(p_request public.approval_requests, p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.events%rowtype;
  v_forms jsonb;
begin
  perform 1 from public.lounge_forms f where f.event_id = p_request.target_event_id order by f.id for update;
  select * into v_event from public.events where id = p_request.target_event_id for update;

  if not found or v_event.deleted_at is not null or v_event.cancelled_at is not null then
    raise exception 'The event was removed or cancelled; reject this request instead' using errcode = 'PT409';
  end if;
  if v_event.published_at is not null then
    raise exception 'The event is already published; reject this request instead' using errcode = 'PT409';
  end if;
  if v_event.region_id is not null or v_event.community_id is not null then
    raise exception 'The event is no longer house-wide; reject this request instead' using errcode = 'PT409';
  end if;

  update public.events set published_at = now() where id = v_event.id;

  with published as (
    update public.lounge_forms f set published_at = now()
     where f.event_id = v_event.id and f.published_at is null and f.archived_at is null and f.is_open
       and (f.closes_at is null or f.closes_at > now())
       and not exists (select 1 from public.approval_requests r
                        where r.target_form_id = f.id and r.status = 'pending')
    returning f.id, f.title
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title) order by id), '[]') into v_forms from published;

  update public.approval_requests
     set status = 'approved', reviewed_by = (select auth.uid()), reviewed_at = now(),
         review_note = p_note, executed_at = now()
   where id = p_request.id;

  perform private.write_audit('request.approve', 'approval_requests', p_request.id::text,
    jsonb_build_object('event', to_jsonb(v_event)),
    jsonb_build_object('type', p_request.type, 'event_id', v_event.id, 'published', true, 'review_note', p_note,
                       'forms_published', v_forms),
    p_request.id);
  return p_request.id;
end;
$$;

-- A form on an event waiting for a Super Admin to publish it is frozen like the event, for
-- everyone but a Super Admin (who returns earlier in this trigger).
select pg_temp.patch_fn('private.gate_form_publish()'::regprocedure,
  'cancel the request to edit it'' using errcode=''PT409'';
 end if;',
  'cancel the request to edit it'' using errcode=''PT409'';
 end if;
 if exists(select 1 from public.approval_requests r where r.type=''event_publish'' and r.status=''pending''
             and r.target_event_id in (new.event_id, case when tg_op=''UPDATE'' then old.event_id end)) then
  raise exception ''This form''''s event is waiting for a Super Admin to publish it; cancel that request to edit the form'' using errcode=''PT409'';
 end if;');

-- The filing rules. request_event_publish holds the event row; the form requests hold the form,
-- then share the event row, so whichever files second waits and then sees the first.
select pg_temp.patch_fn('public.request_event_publish(uuid,text)'::regprocedure,
  '  begin
    insert into public.approval_requests (type, target_member_id, target_event_id,',
  '  if exists (select 1 from public.approval_requests r join public.lounge_forms f on f.id = r.target_form_id
              where f.event_id = v_event.id and r.status = ''pending'' and r.type in (''form_publish'', ''form_delete'')) then
    raise exception ''A form on this event is waiting for a Super Admin; cancel that request first, since approving the event publishes its forms''
      using errcode = ''PT409'';
  end if;

  begin
    insert into public.approval_requests (type, target_member_id, target_event_id,');

select pg_temp.patch_fn('public.request_form_publish(uuid,text)'::regprocedure,
  ' if v_form.published_at is not null then raise exception ''This form is already published''',
  ' if v_form.event_id is not null then
  perform 1 from public.events where id=v_form.event_id for share;
  if exists(select 1 from public.approval_requests r where r.type=''event_publish'' and r.status=''pending'' and r.target_event_id=v_form.event_id) then
   raise exception ''This form''''s event is waiting for a Super Admin to publish it; approving the event publishes this form'' using errcode=''PT409'';
  end if;
 end if;
 if v_form.published_at is not null then raise exception ''This form is already published''');

select pg_temp.patch_fn('public.request_form_delete(uuid,text)'::regprocedure,
  ' select count(*)::int into v_responses from public.form_responses where form_id=v_form.id;',
  ' if v_form.event_id is not null then
  perform 1 from public.events where id=v_form.event_id for share;
  if exists(select 1 from public.approval_requests r where r.type=''event_publish'' and r.status=''pending'' and r.target_event_id=v_form.event_id) then
   raise exception ''This form''''s event is waiting for a Super Admin to publish it; cancel that request to change the form'' using errcode=''PT409'';
  end if;
 end if;
 select count(*)::int into v_responses from public.form_responses where form_id=v_form.id;');

select pg_temp.patch_fn('public.request_event_publish(uuid,text)'::regprocedure,
  'Only the Regional Coordinator who drafted a house-wide event can ask to publish it',
  'Only the person who drafted this house-wide event can ask to publish it');

-- ── Forms ──────────────────────────────────────────────────────────────────
-- A standalone form with no region or community is a house form. Only Web Ops drafts one: the
-- is_web_ops() guard keeps RCs to their region, as before. save_lounge_form checks the stored
-- creator of an existing form, so a member who is both RC and Web Ops cannot move someone else's
-- regional form into house scope.

create or replace function private.manages_form(p_form uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select private.is_super_admin()
        or case when f.event_id is not null then private.manages_event(f.event_id)
                else private.manages_scope(f.region_id, f.community_id)
                  or ((select private.is_web_ops())
                      and private.is_my_house_draft(f.region_id, f.community_id, f.published_at, f.created_by))
           end
    from public.lounge_forms f where f.id = p_form), false);
$$;

-- Web Ops never publishes a form directly. A Web Ops member who also holds a position sees only the
-- Web Ops lounge, so their position forms go through approval too: a restriction, never a grant.
create or replace function private.form_needs_publish_approval(p_community smallint, p_event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not private.is_super_admin()
     and ((select private.is_web_ops())
          or p_community is not null
          or exists (select 1 from public.events e where e.id = p_event and e.community_id is not null));
$$;

select pg_temp.patch_fn('public.save_lounge_form(jsonb)'::regprocedure,
  'else private.manages_scope(r,c) end) is not true',
  'else private.manages_scope(r,c) or (private.is_web_ops() and private.is_my_house_draft(r,c,(p_form->>''published_at'')::timestamptz,coalesce(oldf.created_by,auth.uid()))) end) is not true');

select pg_temp.patch_fn('public.request_form_publish(uuid,text)'::regprocedure,
  'Only a Head or Co-Head who manages this form can ask to publish it',
  'Only an organizer who manages this form and needs a Super Admin to publish it can ask');

-- ── Notices ────────────────────────────────────────────────────────────────
-- v_draft: a Web Ops house notice that is new, or their own unpublished one. It is saved with
-- published_at null, and stays null on every later save; a Super Admin publishes it.

select pg_temp.patch_fn('public.save_announcement(jsonb)'::regprocedure,
  'oldn public.announcements; cohorts text[];',
  'oldn public.announcements; cohorts text[]; v_draft boolean;');

select pg_temp.patch_fn('public.save_announcement(jsonb)'::regprocedure,
  ' if private.manages_scope(r,c) is not true or',
  ' v_draft:=private.is_web_ops() and not private.is_super_admin() and r is null and c is null'
  || ' and (oldn.id is null or private.is_my_house_draft(oldn.region_id,oldn.community_id,oldn.published_at,oldn.created_by));'
  || chr(10) || ' if not v_draft and private.manages_scope(r,c) is not true or not v_draft and');

select pg_temp.patch_fn('public.save_announcement(jsonb)'::regprocedure,
  'created_by,community_id,audience_cohorts) values(',
  'created_by,community_id,audience_cohorts,published_at) values(');

select pg_temp.patch_fn('public.save_announcement(jsonb)'::regprocedure,
  'auth.uid(),c,cohorts)',
  'auth.uid(),c,cohorts,case when v_draft then null else now() end)');

select pg_temp.patch_fn('public.save_announcement(jsonb)'::regprocedure,
  'published_at=coalesce(current_notice.published_at,now());',
  'published_at=case when v_draft then null else coalesce(current_notice.published_at,now()) end;');

select pg_temp.patch_fn('public.delete_announcement(uuid)'::regprocedure,
  'if not found or private.manages_scope(oldn.region_id,oldn.community_id) is not true then',
  'if not found or (private.manages_scope(oldn.region_id,oldn.community_id) is not true and not (private.is_web_ops() and private.is_my_house_draft(oldn.region_id,oldn.community_id,oldn.published_at,oldn.created_by))) then');

-- ── Member requests: the RC set, house-wide ────────────────────────────────
-- request_member_deletion and request_blacklist go through file_member_request; profile updates
-- through request_member_update and lock_request_target. lock_request_target's other callers check
-- for a Super Admin first, so Web Ops cannot reach them. Approval stays Super Admin only.

select pg_temp.patch_fn('private.file_member_request(public.request_type,uuid,text)'::regprocedure,
  '  if not v_sa and v_region is null then
    raise exception ''Only a Regional Coordinator or Super Admin can file this request''',
  '  if not v_sa and v_region is null and not (select private.is_web_ops()) then
    raise exception ''Only a Regional Coordinator, Web Ops member or Super Admin can file this request''');

select pg_temp.patch_fn('private.file_member_request(public.request_type,uuid,text)'::regprocedure,
  '(not v_sa and v_member.region_id is distinct from v_region)',
  '(not v_sa and not (select private.is_web_ops()) and v_member.region_id is distinct from v_region)');

select pg_temp.patch_fn('public.request_member_update(uuid,jsonb,text)'::regprocedure,
  '  if not v_sa and (select private.my_rc_region()) is null then
    raise exception ''Only a Regional Coordinator or Super Admin can request profile changes''',
  '  if not v_sa and (select private.my_rc_region()) is null and not (select private.is_web_ops()) then
    raise exception ''Only a Regional Coordinator, Web Ops member or Super Admin can request profile changes''');

select pg_temp.patch_fn('private.lock_request_target(uuid,boolean)'::regprocedure,
  '(not v_sa and v_member.region_id is distinct from v_region)',
  '(not v_sa and not (select private.is_web_ops()) and v_member.region_id is distinct from v_region)');

drop function pg_temp.patch_fn(regprocedure, text, text, integer);
