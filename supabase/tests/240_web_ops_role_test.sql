-- Web Ops role (spec 009). Synthetic identities only. Every fixture rolls back.
begin;
select no_plan();
select vault.create_secret(repeat('local-pgtap-only-',3),'blacklist_hash_pepper') where not exists(select 1 from vault.decrypted_secrets where name='blacklist_hash_pepper');

-- 01 WebAdmin, 02 other Super Admin, 03 Web Ops candidate, 04 RC, 05 student in another region.
insert into public.members(id, member_code, email, full_name, region_id, cohort)
values
 ('e2400000-0000-4000-8000-000000000098', '99f1240098', '99f1240098@ds.study.iitm.ac.in', 'Web ops adder', 1, '99F1'),
 ('e2400000-0000-4000-8000-000000000003', '99f1240003', '99f1240003@ds.study.iitm.ac.in', 'Web ops candidate', 1, '99F1'),
 ('e2400000-0000-4000-8000-000000000004', '99f1240004', '99f1240004@ds.study.iitm.ac.in', 'Web ops coordinator', 1, '99F1'),
 ('e2400000-0000-4000-8000-000000000005', '99f1240005', '99f1240005@ds.study.iitm.ac.in', 'Web ops far student', 2, '99F1');
insert into public.member_roster(email, full_name, region_id, added_by)
values
 ('99f1240001@ds.study.iitm.ac.in', 'Web ops webadmin', 1, 'e2400000-0000-4000-8000-000000000098'),
 ('99f1240002@ds.study.iitm.ac.in', 'Web ops second super', 1, 'e2400000-0000-4000-8000-000000000098');
insert into auth.users(id, email, aud, role, raw_app_meta_data)
values
 ('e2400000-0000-4000-8000-000000000001', '99f1240001@ds.study.iitm.ac.in', 'authenticated', 'authenticated', '{"provider":"google"}'::jsonb),
 ('e2400000-0000-4000-8000-000000000002', '99f1240002@ds.study.iitm.ac.in', 'authenticated', 'authenticated', '{"provider":"google"}'::jsonb);
-- The fixture project has no real WebAdmin row; clear any so this one is the only flag.
update public.super_admin_allowlist set web_admin = false where web_admin;
insert into public.super_admin_allowlist(user_id, label, web_admin)
values ('e2400000-0000-4000-8000-000000000001', 'Web ops fixture WebAdmin', true),
       ('e2400000-0000-4000-8000-000000000002', 'Web ops fixture Super Admin', false);
insert into public.admin_assignments(member_id, position, region_id, community_id, assigned_by)
values ('e2400000-0000-4000-8000-000000000004', 'rc', 1, null, 'e2400000-0000-4000-8000-000000000001');
insert into public.certificate_name_requests(member_id, new_name, reason)
values ('e2400000-0000-4000-8000-000000000005', 'Far Student', 'Spelling');

select throws_ok($$insert into public.super_admin_allowlist(user_id, label, web_admin) values ('e2400000-0000-4000-8000-000000000002', 'x', true) on conflict (user_id) do update set web_admin = true$$,
  '23505', null, 'Only one account can be the WebAdmin');

-- ── Adding ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2400000-0000-4000-8000-000000000002","role":"authenticated"}';
select throws_ok($$select public.add_web_ops('99f1240003@ds.study.iitm.ac.in')$$, '42501', 'Only the WebAdmin can add Web Ops members', 'Another Super Admin cannot add');
set local request.jwt.claims = '{"sub":"e2400000-0000-4000-8000-000000000004","role":"authenticated"}';
select throws_ok($$select public.add_web_ops('99f1240003@ds.study.iitm.ac.in')$$, '42501', null, 'An RC cannot add');
select throws_ok($$select public.list_web_ops()$$, '42501', null, 'An RC cannot list the team');
set local request.jwt.claims = '{"sub":"e2400000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(public.get_my_dashboard()->>'role', 'normal', 'Before being added the candidate is a normal member');
select is((select count(*) from public.members)::int, 1, 'Before being added the candidate sees only their own member row');

set local request.jwt.claims = '{"sub":"e2400000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok($$select public.add_web_ops('nobody-240@ds.study.iitm.ac.in')$$, 'PT409', null, 'An unknown email is refused');
select throws_ok($$select public.add_web_ops('99f1240002@ds.study.iitm.ac.in')$$, 'PT409', 'Super Admins already see everything', 'A Super Admin is refused');
select lives_ok($$select public.add_web_ops('  99F1240003@ds.study.iitm.ac.in ')$$, 'The WebAdmin adds by email directly, ignoring case and spaces');
select throws_ok($$select public.add_web_ops('99f1240003@ds.study.iitm.ac.in')$$, 'PT409', 'This member is already on Web Ops', 'Adding twice is refused');
select is(public.list_web_ops()->>'can_add', 'true', 'The WebAdmin sees the add control');
select is(jsonb_array_length(public.list_web_ops()->'rows'), 1, 'The team lists the new member');
reset role;
select is((select actor_role from public.audit_log where action = 'web_ops.add' order by id desc limit 1), 'super_admin', 'The add is audited');
select is((select target_table || ':' || target_id from public.audit_log where action = 'web_ops.add' order by id desc limit 1),
  'members:e2400000-0000-4000-8000-000000000003', 'The add audit targets the member, so the feed names them');

-- ── What Web Ops sees ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2400000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(public.get_my_dashboard()->>'role', 'web_ops', 'The dashboard role is web_ops');
select ok((select count(*) from public.members) >= 6, 'Web Ops reads every member row');
select ok(exists(select 1 from public.members where id = 'e2400000-0000-4000-8000-000000000005'), 'Including members of other regions');
select ok((select count(*) from public.audit_log) >= 1, 'Web Ops reads the audit log');
select ok((select count(*) from public.admin_assignments) >= 1, 'Web Ops reads positions');
select is((select count(*) from public.blacklist_entries)::int, 0, 'Blacklist entries stay hidden');
select is((select count(*) from public.member_private where member_id <> 'e2400000-0000-4000-8000-000000000003')::int, 0, 'Other members'' private rows stay hidden');
select lives_ok($$select public.list_students('', 'current', null, null, 0)$$, 'Web Ops lists students');
select lives_ok($$select public.search_members('Web ops', false)$$, 'Web Ops searches members');
select lives_ok($$select public.admin_audit_feed(p_role => 'web_ops')$$, 'The audit feed accepts the web_ops role filter');
select ok((public.admin_dashboard_summary()->'counts'->>'members')::int >= 6, 'The overview counts the whole house');
select is(public.admin_dashboard_summary()->'queue'->>'for_you', '0', 'Nothing in the overview queue is for Web Ops to decide');
select ok(exists(select 1 from jsonb_array_elements(public.admin_dashboard_requests()->'rows') r where r->>'category' = 'certificate'),
  'Web Ops sees certificate requests');
select ok(not exists(select 1 from jsonb_array_elements(public.admin_dashboard_requests()->'rows') r where (r->>'can_decide')::boolean),
  'Web Ops can decide no request');
select is(public.list_web_ops()->>'can_add', 'false', 'Web Ops cannot add');
select is(public.list_web_ops()->>'can_end', 'false', 'Web Ops cannot end');
select is(public.admin_lookup_email('99f1240005@ds.study.iitm.ac.in')->>'found', 'true', 'Web Ops looks up one email');
reset role;
select is((select actor_role from public.audit_log where action = 'member.lookup' order by id desc limit 1), 'web_ops', 'The lookup is audited as Web Ops');

-- ── What Web Ops cannot do ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2400000-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$select public.search_student_directory('Web ops')$$, '42501', null, 'The house-upload directory stays closed');
select throws_ok($$select public.export_form_responses(gen_random_uuid())$$, '42501', null, 'Bulk form export stays closed');
select throws_ok($$select public.export_event_records(gen_random_uuid())$$, '42501', null, 'Bulk event export stays closed');
select throws_ok($$select public.roster_add('99f1249999@ds.study.iitm.ac.in', null, null, 1::smallint, null)$$, '42501', 'You can only add students to your own region', 'Web Ops cannot add to the roster');
select throws_ok($$select public.request_status_change('e2400000-0000-4000-8000-000000000005', 'suspend', 'test')$$, '42501', 'Only a Super Admin can request a status change', 'Web Ops cannot file member requests');
select throws_ok($$select public.review_certificate_name_change((select id from public.certificate_name_requests where member_id = 'e2400000-0000-4000-8000-000000000005'), true, null)$$, '42501', 'Only a Super Admin reviews certificate names', 'Web Ops cannot review certificate names');
select throws_ok($$select public.end_web_ops('e2400000-0000-4000-8000-000000000003')$$, '42501', null, 'Web Ops cannot end Web Ops');
select throws_ok($$update public.members set full_name = 'Changed' where id = 'e2400000-0000-4000-8000-000000000005'$$, '42501', null, 'Web Ops cannot edit members');
select throws_ok($$insert into public.events(name, starts_at, ends_at, region_id) values ('Web ops event', now() + interval '1 day', now() + interval '2 days', 1)$$, '42501', 'new row violates row-level security policy for table "events"', 'Web Ops cannot create regional events');

-- ── Ending ──
set local request.jwt.claims = '{"sub":"e2400000-0000-4000-8000-000000000002","role":"authenticated"}';
select is(public.list_web_ops()->>'can_end', 'true', 'Any Super Admin sees the end control');
select lives_ok($$select public.end_web_ops('e2400000-0000-4000-8000-000000000003')$$, 'Any Super Admin ends Web Ops directly');
select throws_ok($$select public.end_web_ops('e2400000-0000-4000-8000-000000000003')$$, 'PT409', null, 'Ending twice is refused');
set local request.jwt.claims = '{"sub":"e2400000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(public.get_my_dashboard()->>'role', 'normal', 'Ended Web Ops is a normal member again');
select is((select count(*) from public.members)::int, 1, 'Ended Web Ops sees only their own row');
select throws_ok($$select public.list_students('', 'current', null, null, 0)$$, '42501', null, 'Ended Web Ops cannot list students');

-- ── A suspended Web Ops member loses access at once ──
set local request.jwt.claims = '{"sub":"e2400000-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok($$select public.add_web_ops('99f1240003@ds.study.iitm.ac.in')$$, 'The WebAdmin can add them back');
reset role;
update public.members set account_status = 'suspended' where id = 'e2400000-0000-4000-8000-000000000003';
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2400000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(private.is_web_ops(), false, 'A suspended member is not Web Ops');
select is(private.sees_house(), false, 'A suspended member does not see the house');
reset role;

select * from finish();
rollback;
