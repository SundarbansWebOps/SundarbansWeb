-- Heads and Co-Heads of a members-only community draft house-wide events for a Super Admin to publish. Synthetic identities
-- only (ids e2800000-…, codes 99f1280xxx). Every fixture rolls back.
begin;
select no_plan();
select vault.create_secret(repeat('local-pgtap-only-',3),'blacklist_hash_pepper') where not exists(select 1 from vault.decrypted_secrets where name='blacklist_hash_pepper');

-- 01 Super Admin, 02 Head and 03 Co-Head of the members-only Girls community, 04 plain student,
-- 05 Head of Technical, whose events already reach the whole house.
insert into public.members(id, member_code, email, full_name, region_id, cohort)
values
 ('e2800000-0000-4000-8000-000000000098', '99f1280098', '99f1280098@ds.study.iitm.ac.in', 'House adder', 1, '99F1'),
 ('e2800000-0000-4000-8000-000000000002', '99f1280002', '99f1280002@ds.study.iitm.ac.in', 'House head', 1, '99F1'),
 ('e2800000-0000-4000-8000-000000000003', '99f1280003', '99f1280003@ds.study.iitm.ac.in', 'House co-head', 1, '99F1'),
 ('e2800000-0000-4000-8000-000000000004', '99f1280004', '99f1280004@ds.study.iitm.ac.in', 'House student', 2, '99F1'),
 ('e2800000-0000-4000-8000-000000000005', '99f1280005', '99f1280005@ds.study.iitm.ac.in', 'House tech head', 1, '99F1');
insert into public.member_roster(email, full_name, region_id, added_by)
values ('99f1280001@ds.study.iitm.ac.in', 'House super', 1, 'e2800000-0000-4000-8000-000000000098');
insert into auth.users(id, email, aud, role, raw_app_meta_data)
values ('e2800000-0000-4000-8000-000000000001', '99f1280001@ds.study.iitm.ac.in', 'authenticated', 'authenticated', '{"provider":"google"}'::jsonb);
insert into public.super_admin_allowlist(user_id, label) values ('e2800000-0000-4000-8000-000000000001', 'House fixture Super Admin');
insert into public.admin_assignments(member_id, position, region_id, community_id, assigned_by)
select m.id, m.pos::public.admin_position, null, (select id from public.communities where code = 'girls'), 'e2800000-0000-4000-8000-000000000001'
  from (values ('e2800000-0000-4000-8000-000000000002'::uuid, 'head'), ('e2800000-0000-4000-8000-000000000003'::uuid, 'co_head')) m(id, pos);
insert into public.admin_assignments(member_id, position, region_id, community_id, assigned_by)
values ('e2800000-0000-4000-8000-000000000005', 'head', null, (select id from public.communities where code = 'technical'), 'e2800000-0000-4000-8000-000000000001');

set local role authenticated;
set local request.jwt.claims = '{"sub":"e2800000-0000-4000-8000-000000000002","role":"authenticated"}';
select lives_ok($$insert into public.events(name, community_id, starts_at, ends_at)
  values ('Soiree', (select id from public.communities where code = 'girls'), now() + interval '5 days', now() + interval '6 days')$$,
  'A Head drafts a community event');
reset role;
create temp table soiree as select id from public.events where name = 'Soiree';
grant select on soiree to authenticated;
set local role authenticated;
select lives_ok($$update public.events set community_id = null, is_public = true where id = (select id from soiree)$$,
  'The Head moves their own draft to the whole house, public');
select throws_ok($$update public.events set published_at = now() where id = (select id from soiree)$$,
  '42501', null, 'The Head cannot publish it');
select throws_ok($$insert into public.events(name, starts_at, ends_at, published_at) values ('Straight out', now() + interval '5 days', now() + interval '6 days', now())$$,
  '42501', null, 'The Head cannot insert a published house event');
select throws_ok($$insert into public.events(name, region_id, starts_at, ends_at) values ('Regional', 1, now() + interval '5 days', now() + interval '6 days')$$,
  '42501', null, 'The Head cannot draft a regional event');
select throws_ok($$select public.save_lounge_form(jsonb_build_object('id','e2800000-0000-4000-8000-0000000000f1','title','House survey'))$$,
  '42501', 'This form is outside your organizer scope', 'The Head still cannot make a standalone house form');
select throws_ok($$select public.save_announcement(jsonb_build_object('title','House notice','body','Body'))$$,
  '42501', null, 'The Head still cannot make a house notice');

-- Another manager of the community does not own the draft.
set local request.jwt.claims = '{"sub":"e2800000-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.events where id = (select id from soiree)), 0, 'The Co-Head does not see the Head''s house draft');
select throws_ok($$select public.request_event_publish((select id from soiree))$$, '42501', null, 'The Co-Head cannot ask for it');
select lives_ok($$insert into public.events(name, starts_at, ends_at) values ('Co-Head fest', now() + interval '7 days', now() + interval '8 days')$$, 'A Co-Head drafts their own house event');

-- An open community's Head keeps publishing directly and gains no house drafts.
set local request.jwt.claims = '{"sub":"e2800000-0000-4000-8000-000000000005","role":"authenticated"}';
select lives_ok($$insert into public.events(name, community_id, starts_at, ends_at, published_at, is_public)
  values ('Tech night', (select id from public.communities where code = 'technical'), now() + interval '5 days', now() + interval '6 days', now(), true)$$,
  'The Technical Head publishes a public community event directly');
select throws_ok($$insert into public.events(name, starts_at, ends_at) values ('Tech house', now() + interval '5 days', now() + interval '6 days')$$,
  '42501', null, 'The Technical Head cannot draft a house-wide event');

-- A plain student gains nothing.
set local request.jwt.claims = '{"sub":"e2800000-0000-4000-8000-000000000004","role":"authenticated"}';
select throws_ok($$insert into public.events(name, starts_at, ends_at) values ('Student fest', now() + interval '5 days', now() + interval '6 days')$$,
  '42501', null, 'A student cannot draft a house event');

set local request.jwt.claims = '{"sub":"e2800000-0000-4000-8000-000000000002","role":"authenticated"}';
select lives_ok($$select public.request_event_publish((select id from soiree))$$, 'The Head asks a Super Admin to publish');
select throws_ok($$update public.events set name = 'Changed' where id = (select id from soiree)$$, 'PT409', null, 'The draft is frozen while it waits');
set local request.jwt.claims = '{"sub":"e2800000-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok($$select public.approve_request((select id from public.approval_requests where target_event_id = (select id from soiree)), 'ok')$$, 'A Super Admin approves');
set local request.jwt.claims = '{"sub":"e2800000-0000-4000-8000-000000000002","role":"authenticated"}';
update public.events set name = 'After publish' where id = (select id from soiree);
reset role;
select is((select name from public.events where id = (select id from soiree)), 'Soiree', 'Once published it is no longer the Head''s to edit');
select ok((select published_at is not null and is_public from public.events where id = (select id from soiree)), 'It is published and public');
select * from finish();
rollback;
