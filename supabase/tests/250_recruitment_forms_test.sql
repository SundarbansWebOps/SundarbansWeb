-- Recruitment forms constraints, archived submission guard, and community metadata.
-- Synthetic identities only (ids e2500000-..., codes 99f1250xxx). Every fixture rolls back.
begin;
select no_plan();
select vault.create_secret(repeat('local-pgtap-only-',3),'blacklist_hash_pepper') where not exists(select 1 from vault.decrypted_secrets where name='blacklist_hash_pepper');

insert into public.members(id, member_code, email, full_name, region_id, cohort)
values
 ('e2500000-0000-4000-8000-000000000098', '99f1250098', '99f1250098@ds.study.iitm.ac.in', 'Recruit Adder', 1, '99F1'),
 ('e2500000-0000-4000-8000-000000000002', '99f1250002', '99f1250002@ds.study.iitm.ac.in', 'Recruit Student', 1, '99F1');
insert into public.member_roster(email, full_name, region_id, added_by)
values ('99f1250001@ds.study.iitm.ac.in', 'Recruit Admin', 1, 'e2500000-0000-4000-8000-000000000098');
insert into auth.users(id, email, aud, role, raw_app_meta_data)
values ('e2500000-0000-4000-8000-000000000001', '99f1250001@ds.study.iitm.ac.in', 'authenticated', 'authenticated', '{"provider":"google"}'::jsonb);
insert into public.super_admin_allowlist(user_id, label)
values ('e2500000-0000-4000-8000-000000000001', 'Recruit fixture SA');
insert into public.events(id, name, starts_at, ends_at, created_by, published_at)
values ('e2500000-0000-4000-8000-0000000000e1', 'Recruit event', now() + interval '2 days', now() + interval '3 days', 'e2500000-0000-4000-8000-000000000001', now());

set local role authenticated;
set local request.jwt.claims = '{"sub":"e2500000-0000-4000-8000-000000000001","role":"authenticated"}';

-- Recruitment form saves cleanly with community metadata and blocks event_id / joins_community.
select lives_ok($$select public.save_lounge_form(jsonb_build_object(
  'id','e2500000-0000-4000-8000-0000000000f1',
  'title','E-Sports Core Team Recruitment',
  'form_kind','recruitment',
  'community_id',(select id from public.communities where code = 'esports'),
  'is_open',true,
  'published_at',now(),
  'fields',jsonb_build_array(jsonb_build_object('key','why','label','Why join','type','text','required',true))
))$$, 'standalone recruitment form saves');

select throws_ok($$select public.save_lounge_form(jsonb_build_object(
  'id','e2500000-0000-4000-8000-0000000000f2',
  'title','Bad join recruitment',
  'form_kind','recruitment',
  'community_id',(select id from public.communities where code = 'esports'),
  'joins_community',true,
  'fields','[]'::jsonb
))$$, '23514', null, 'recruitment form cannot enable joins_community');

select throws_ok($$select public.save_lounge_form(jsonb_build_object(
  'id','e2500000-0000-4000-8000-0000000000f3',
  'title','Bad event recruitment',
  'form_kind','recruitment',
  'event_id','e2500000-0000-4000-8000-0000000000e1',
  'fields','[]'::jsonb
))$$, '23514', null, 'recruitment form cannot bind to an event');

-- Archived form stops accepting submissions even if is_open=true and published.
select lives_ok($$select public.save_lounge_form(jsonb_build_object(
  'id','e2500000-0000-4000-8000-0000000000f4',
  'title','Archived open recruitment',
  'form_kind','recruitment',
  'is_open',true,
  'published_at',now(),
  'archived_at',now(),
  'fields',jsonb_build_array(jsonb_build_object('key','why','label','Why join','type','text','required',true))
))$$, 'archived recruitment saves');

set local request.jwt.claims = '{"sub":"e2500000-0000-4000-8000-000000000002","role":"authenticated"}';

select is(
  (select f->>'community_code' from jsonb_array_elements(public.list_lounge_forms()) f where f->>'id' = 'e2500000-0000-4000-8000-0000000000f1'),
  'esports',
  'list_lounge_forms includes community_code'
);
select is(
  (select f->>'community_name' from jsonb_array_elements(public.list_lounge_forms()) f where f->>'id' = 'e2500000-0000-4000-8000-0000000000f1'),
  'E-Sports',
  'list_lounge_forms includes community_name'
);

select throws_ok(
  $$select public.submit_lounge_form('e2500000-0000-4000-8000-0000000000f4', '{"why":"test"}'::jsonb, false)$$,
  '42501',
  null,
  'archived form refuses submissions'
);

select * from finish();
rollback;
