-- Web Ops drafts and requests (spec 009 phase 2). Synthetic identities only (ids e2410000-…,
-- codes 99f1241xxx). Every fixture rolls back.
begin;
select no_plan();
select vault.create_secret(repeat('local-pgtap-only-',3),'blacklist_hash_pepper') where not exists(select 1 from vault.decrypted_secrets where name='blacklist_hash_pepper');

-- 01 Super Admin, 03 Web Ops, 04 RC of region 1, 05/06 students in region 2, 07 Head in region 2.
insert into public.members(id, member_code, email, full_name, region_id, cohort)
values
 ('e2410000-0000-4000-8000-000000000098', '99f1241098', '99f1241098@ds.study.iitm.ac.in', 'Drafts adder', 1, '99F1'),
 ('e2410000-0000-4000-8000-000000000003', '99f1241003', '99f1241003@ds.study.iitm.ac.in', 'Drafts web ops', 1, '99F1'),
 ('e2410000-0000-4000-8000-000000000004', '99f1241004', '99f1241004@ds.study.iitm.ac.in', 'Drafts coordinator', 1, '99F1'),
 ('e2410000-0000-4000-8000-000000000005', '99f1241005', '99f1241005@ds.study.iitm.ac.in', 'Drafts far student', 2, '99F1'),
 ('e2410000-0000-4000-8000-000000000006', '99f1241006', '99f1241006@ds.study.iitm.ac.in', 'Drafts other student', 2, '99F1'),
 ('e2410000-0000-4000-8000-000000000007', '99f1241007', '99f1241007@ds.study.iitm.ac.in', 'Drafts head', 2, '99F1');
insert into public.member_roster(email, full_name, region_id, added_by)
values ('99f1241001@ds.study.iitm.ac.in', 'Drafts super', 1, 'e2410000-0000-4000-8000-000000000098');
insert into auth.users(id, email, aud, role, raw_app_meta_data)
values ('e2410000-0000-4000-8000-000000000001', '99f1241001@ds.study.iitm.ac.in', 'authenticated', 'authenticated', '{"provider":"google"}'::jsonb);
insert into public.super_admin_allowlist(user_id, label) values ('e2410000-0000-4000-8000-000000000001', 'Drafts fixture Super Admin');
insert into public.web_ops_members(member_id, added_by) values ('e2410000-0000-4000-8000-000000000003', 'e2410000-0000-4000-8000-000000000001');
insert into public.admin_assignments(member_id, position, region_id, community_id, assigned_by)
values ('e2410000-0000-4000-8000-000000000004', 'rc', 1, null, 'e2410000-0000-4000-8000-000000000001'),
       ('e2410000-0000-4000-8000-000000000007', 'head', null, (select id from public.communities where code = 'technical'), 'e2410000-0000-4000-8000-000000000001');
insert into public.events(id, name, starts_at, ends_at, created_by)
values ('e2410000-0000-4000-8000-0000000000e9', 'Drafts SA draft', now() + interval '3 days', now() + interval '4 days', 'e2410000-0000-4000-8000-000000000001');
insert into public.announcements(id, title, body, created_by, published_at)
values ('e2410000-0000-4000-8000-0000000000a9', 'SA notice', 'Body', 'e2410000-0000-4000-8000-000000000001', null);

-- ── Events ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000003","role":"authenticated"}';
select lives_ok($$insert into public.events(name, starts_at, ends_at) values ('Web Ops fest', now() + interval '5 days', now() + interval '6 days')$$,
  'Web Ops drafts a house-wide event');
select throws_ok($$insert into public.events(name, starts_at, ends_at, published_at) values ('Published by Web Ops', now() + interval '5 days', now() + interval '6 days', now())$$,
  '42501', 'new row violates row-level security policy for table "events"', 'Web Ops cannot publish an event directly');
select throws_ok($$insert into public.events(name, starts_at, ends_at, region_id) values ('Region by Web Ops', now() + interval '5 days', now() + interval '6 days', 1)$$,
  '42501', 'new row violates row-level security policy for table "events"', 'Web Ops cannot draft a regional event');
select is((select (r->>'can_manage')::boolean from jsonb_array_elements(public.list_lounge_events()) r where (r->>'id')::uuid = (select id from public.events where name = 'Web Ops fest')),
  true, 'Web Ops manages their own draft');
update public.events set description = 'Edited by Web Ops' where id = (select id from public.events where name = 'Web Ops fest');
update public.events set description = 'Taken over' where id = 'e2410000-0000-4000-8000-0000000000e9';
reset role;
select is((select description from public.events where id = (select id from public.events where name = 'Web Ops fest')), 'Edited by Web Ops', 'Web Ops edits their own draft');
select is((select description from public.events where id = 'e2410000-0000-4000-8000-0000000000e9'), null, 'Web Ops cannot edit a Super Admin''s draft');
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000003","role":"authenticated"}';
select lives_ok($$select public.request_event_publish((select id from public.events where name = 'Web Ops fest'), 'Ready for the house')$$,
  'Web Ops asks a Super Admin to publish');
select throws_ok($$select public.request_event_publish('e2410000-0000-4000-8000-0000000000e9')$$,
  '42501', 'Only the person who drafted this house-wide event can ask to publish it', 'Web Ops cannot ask for someone else''s draft');
select throws_ok($$update public.events set description = 'Edited while pending' where id = (select id from public.events where name = 'Web Ops fest')$$,
  'PT409', 'This event is waiting for a Super Admin to publish it; cancel the request to edit it', 'A pending publish request freezes the draft');
select throws_ok($$select public.approve_request((select id from public.approval_requests where target_event_id = (select id from public.events where name = 'Web Ops fest')), null)$$,
  '42501', 'Only a Super Admin can review requests', 'Web Ops cannot approve the request');

set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok($$select public.approve_request((select id from public.approval_requests where target_event_id = (select id from public.events where name = 'Web Ops fest')), 'Approved')$$,
  'A Super Admin approves the publish');
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000003","role":"authenticated"}';
select ok((select published_at is not null from public.events where id = (select id from public.events where name = 'Web Ops fest')), 'The event is published');
update public.events set description = 'After publish' where id = (select id from public.events where name = 'Web Ops fest');
reset role;
select is((select description from public.events where id = (select id from public.events where name = 'Web Ops fest')), 'Edited by Web Ops', 'A published event is no longer the drafter''s to edit');
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000003","role":"authenticated"}';

-- ── Forms ──
select lives_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f1','title','House survey'))$$,
  'Web Ops drafts a standalone house form');
select throws_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f2','title','Published survey','published_at',now()))$$,
  '42501', 'This form is outside your organizer scope', 'Web Ops cannot publish a form directly');
select throws_ok($$select public.save_lounge_form(jsonb_build_object('title','Region survey','region_id',1))$$,
  '42501', 'This form is outside your organizer scope', 'Web Ops cannot draft a regional form');
select throws_ok($$select public.save_lounge_form(jsonb_build_object('title','Published event form','event_id',(select id from public.events where name = 'Web Ops fest')))$$,
  '42501', 'This form is outside your organizer scope', 'Web Ops cannot add a form to a published event');
select lives_ok($$insert into public.events(name, starts_at, ends_at) values ('Web Ops workshop', now() + interval '7 days', now() + interval '8 days')$$,
  'Web Ops drafts a second event');
select lives_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f3','title','Workshop signup','event_id',(select id from public.events where name = 'Web Ops workshop')))$$,
  'Web Ops adds a form to their own draft event');
select is((select (r->>'can_manage')::boolean from jsonb_array_elements(public.list_lounge_forms()) r where r->>'id' = 'e2410000-0000-4000-8000-0000000000f1'),
  true, 'Web Ops manages their own house form');
select is(private.form_needs_publish_approval(null, null), true, 'Every Web Ops form needs a Super Admin to publish');
select lives_ok($$select public.request_form_publish('e2410000-0000-4000-8000-0000000000f1')$$, 'Web Ops asks to publish the house form');
select lives_ok($$select public.request_form_publish('e2410000-0000-4000-8000-0000000000f3')$$, 'Web Ops asks to publish the event form');
select throws_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f1','title','Edited while pending'))$$,
  'PT409', 'This form is waiting for a Super Admin; cancel the request to edit it', 'A pending request freezes the form');
select throws_ok($$select public.request_event_publish((select id from public.events where name = 'Web Ops workshop'), 'Workshop ready')$$,
  'PT409', 'A form on this event is waiting for a Super Admin; cancel that request first, since approving the event publishes its forms',
  'An event whose form is waiting cannot be sent for approval');
select lives_ok($$select public.cancel_request((select id from public.approval_requests where target_form_id = 'e2410000-0000-4000-8000-0000000000f3' and status = 'pending'))$$,
  'Web Ops cancels the form request');
select lives_ok($$select public.request_event_publish((select id from public.events where name = 'Web Ops workshop'), 'Workshop ready')$$,
  'Web Ops then asks to publish the event');

set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000004","role":"authenticated"}';
select throws_ok($$select public.save_lounge_form(jsonb_build_object('title','RC house survey'))$$,
  '42501', 'This form is outside your organizer scope', 'An RC still cannot draft a standalone house form');
select is(private.form_needs_publish_approval(null, null), false, 'An RC still publishes their regional forms directly');

set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok($$select public.approve_request((select id from public.approval_requests where target_form_id = 'e2410000-0000-4000-8000-0000000000f1' and status = 'pending'), 'Approved')$$,
  'A Super Admin approves the house form');
select ok((select published_at is not null from public.lounge_forms where id = 'e2410000-0000-4000-8000-0000000000f1'), 'The house form is published');
select lives_ok($$select public.approve_request((select id from public.approval_requests where target_event_id = (select id from public.events where name = 'Web Ops workshop') and status = 'pending'), 'Approved')$$,
  'A Super Admin approves the workshop');
select ok((select published_at is not null from public.lounge_forms where id = 'e2410000-0000-4000-8000-0000000000f3'), 'Approving the event publishes its registration form');
select is((select status::text from public.approval_requests where target_form_id = 'e2410000-0000-4000-8000-0000000000f3' and type = 'form_publish'),
  'cancelled', 'Event approval leaves form requests alone');
select lives_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f4','title','SA event form','event_id','e2410000-0000-4000-8000-0000000000e9'))$$,
  'A Super Admin adds a form to their own draft event');
select lives_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f5','title','Region 1 form','region_id',1))$$,
  'A Super Admin drafts a regional form');
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f4','title','Taken over','event_id','e2410000-0000-4000-8000-0000000000e9'))$$,
  '42501', 'This form is outside your organizer scope', 'Web Ops cannot edit a form on someone else''s draft event');
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000001","role":"authenticated"}';

-- ── Notices ──
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000003","role":"authenticated"}';
select lives_ok($$select public.save_announcement(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000a1','title','Web Ops notice','body','Hello house'))$$,
  'Web Ops drafts a house notice');
select ok((select published_at is null from public.announcements where id = 'e2410000-0000-4000-8000-0000000000a1'), 'The notice is saved unpublished');
select lives_ok($$select public.save_announcement(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000a1','title','Web Ops notice v2','body','Hello house'))$$,
  'Web Ops edits their draft notice');
select ok((select published_at is null and title = 'Web Ops notice v2' from public.announcements where id = 'e2410000-0000-4000-8000-0000000000a1'), 'Editing keeps it unpublished');
select throws_ok($$select public.save_announcement(jsonb_build_object('title','Region notice','body','x','region_id',1))$$,
  '42501', 'This notice is outside your organizer scope', 'Web Ops cannot draft a regional notice');
select throws_ok($$select public.save_announcement(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000a9','title','Taken over','body','x'))$$,
  '42501', 'This notice is outside your organizer scope', 'Web Ops cannot edit a Super Admin''s notice');
select throws_ok($$select public.set_announcement_published('e2410000-0000-4000-8000-0000000000a1', true)$$,
  '42501', 'This notice is outside your organizer scope', 'Web Ops cannot publish a notice');
select lives_ok($$select public.save_announcement(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000a2','title','Scrap notice','body','x'))$$,
  'Web Ops drafts a second notice');
select lives_ok($$select public.delete_announcement('e2410000-0000-4000-8000-0000000000a2')$$, 'Web Ops deletes their own draft notice');
select throws_ok($$select public.delete_announcement('e2410000-0000-4000-8000-0000000000a9')$$,
  '42501', 'This notice is outside your organizer scope', 'Web Ops cannot delete a Super Admin''s notice');

set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok($$select public.set_announcement_published('e2410000-0000-4000-8000-0000000000a1', true)$$, 'A Super Admin publishes the Web Ops notice');
select lives_ok($$select public.save_announcement(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000a3','title','SA notice now','body','x'))$$,
  'A Super Admin saves a house notice');
select ok((select published_at is not null from public.announcements where id = 'e2410000-0000-4000-8000-0000000000a3'), 'A Super Admin notice still publishes on save');

set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$select public.save_announcement(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000a1','title','After publish','body','x'))$$,
  '42501', 'This notice is outside your organizer scope', 'A published notice is no longer Web Ops'' to edit');
select throws_ok($$select public.delete_announcement('e2410000-0000-4000-8000-0000000000a1')$$,
  '42501', 'This notice is outside your organizer scope', 'Web Ops cannot delete a published notice');

-- ── Member requests ──
select lives_ok($$select public.request_member_update('e2410000-0000-4000-8000-000000000005', '{"full_name":"Far Student New"}', 'Spelling correction')$$,
  'Web Ops files a profile update in any region');
select lives_ok($$select public.request_member_deletion('e2410000-0000-4000-8000-000000000005', 'Duplicate account')$$,
  'Web Ops files a deletion request');
select lives_ok($$select public.request_blacklist('e2410000-0000-4000-8000-000000000006', 'Test blacklist flow')$$,
  'Web Ops files a blacklist request');
select throws_ok($$select public.request_member_update('e2410000-0000-4000-8000-000000000007', '{"full_name":"Head New"}', 'x')$$,
  'PT409', 'Requests cannot target a member who holds an admin position', 'Web Ops cannot target a position holder');
select throws_ok($$select public.request_member_update('e2410000-0000-4000-8000-000000000003', '{"full_name":"Me New"}', 'x')$$,
  'PT409', 'You cannot file a request about yourself', 'Web Ops cannot target themselves');
select throws_ok($$select public.request_status_change('e2410000-0000-4000-8000-000000000005', 'suspend', 'test')$$,
  '42501', 'Only a Super Admin can request a status change', 'Status changes stay Super Admin only');
select throws_ok($$select public.approve_request((select id from public.approval_requests where type = 'member_profile_update' and target_member_id = 'e2410000-0000-4000-8000-000000000005'), null)$$,
  '42501', 'Only a Super Admin can review requests', 'Web Ops cannot approve member requests');
select lives_ok($$select public.cancel_request((select id from public.approval_requests where type = 'member_blacklist' and target_member_id = 'e2410000-0000-4000-8000-000000000006'))$$,
  'Web Ops cancels their own request');

set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok($$select public.approve_request((select id from public.approval_requests where type = 'member_profile_update' and target_member_id = 'e2410000-0000-4000-8000-000000000005'), 'Approved')$$,
  'A Super Admin approves the profile update');
reset role;
select is((select full_name from public.members where id = 'e2410000-0000-4000-8000-000000000005'), 'Far Student New', 'The approved change is applied');
select is((select actor_role from public.audit_log where action = 'request.create' and new_values->>'type' = 'member_deletion' order by id desc limit 1),
  'web_ops', 'Requests are audited as Web Ops');

-- ── A pending event request freezes its forms ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000003","role":"authenticated"}';
select lives_ok($$insert into public.events(name, starts_at, ends_at) values ('Web Ops talk', now() + interval '9 days', now() + interval '10 days')$$,
  'Web Ops drafts a third event');
select lives_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f7','title','Talk signup','event_id',(select id from public.events where name = 'Web Ops talk')))$$,
  'Web Ops adds its form');
select lives_ok($$select public.request_event_publish((select id from public.events where name = 'Web Ops talk'), 'Talk ready')$$, 'Web Ops asks to publish the talk');
select throws_ok($$select public.request_form_publish('e2410000-0000-4000-8000-0000000000f7')$$,
  'PT409', 'This form''s event is waiting for a Super Admin to publish it; approving the event publishes this form', 'No form request on a pending event');
select throws_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f7','title','Moved away'))$$,
  'PT409', 'This form''s event is waiting for a Super Admin to publish it; cancel that request to edit the form', 'A form cannot leave a pending event');
select throws_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f7','title','Changed after asking','event_id',(select id from public.events where name = 'Web Ops talk')))$$,
  'PT409', 'This form''s event is waiting for a Super Admin to publish it; cancel that request to edit the form', 'The event request freezes its form');
select lives_ok($$select public.cancel_request((select id from public.approval_requests where type = 'event_publish' and target_event_id = (select id from public.events where name = 'Web Ops talk') and status = 'pending'))$$,
  'Web Ops cancels the event request');
select lives_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f7','title','Changed after cancelling','event_id',(select id from public.events where name = 'Web Ops talk')))$$,
  'Cancelling the event request unfreezes the form');

-- ── Approving an RC house event publishes only its live forms ──
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000004","role":"authenticated"}';
select lives_ok($$insert into public.events(name, starts_at, ends_at) values ('RC house fair', now() + interval '9 days', now() + interval '10 days')$$,
  'An RC drafts a house event');
select lives_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000b' || n,'title','Fair form ' || n,'event_id',(select id from public.events where name = 'RC house fair'))) from generate_series(1,4) n$$,
  'The RC adds four forms to it');
select lives_ok($$select public.request_form_delete('e2410000-0000-4000-8000-0000000000b4', 'Duplicate')$$, 'The RC asks to remove one form');
select throws_ok($$select public.request_event_publish((select id from public.events where name = 'RC house fair'), 'Fair ready')$$,
  'PT409', 'A form on this event is waiting for a Super Admin; cancel that request first, since approving the event publishes its forms',
  'A pending removal blocks the event request too');
select lives_ok($$select public.cancel_request((select id from public.approval_requests where target_form_id = 'e2410000-0000-4000-8000-0000000000b4' and status = 'pending'))$$,
  'The RC cancels the removal');
reset role;
update public.lounge_forms set archived_at = now() where id = 'e2410000-0000-4000-8000-0000000000b2';
update public.lounge_forms set closes_at = now() - interval '1 minute' where id = 'e2410000-0000-4000-8000-0000000000b3';
update public.lounge_forms set is_open = false where id = 'e2410000-0000-4000-8000-0000000000b4';
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000004","role":"authenticated"}';
select lives_ok($$select public.request_event_publish((select id from public.events where name = 'RC house fair'), 'Fair ready')$$, 'The RC asks to publish the fair');
select throws_ok($$select public.request_form_delete('e2410000-0000-4000-8000-0000000000b1', 'Changed my mind')$$,
  'PT409', 'This form''s event is waiting for a Super Admin to publish it; cancel that request to change the form', 'No removal request on a pending event');
select throws_ok($$select public.save_lounge_form(jsonb_build_object('title','Late fair form','event_id',(select id from public.events where name = 'RC house fair')))$$,
  'PT409', 'This form''s event is waiting for a Super Admin to publish it; cancel that request to edit the form', 'No new form joins a pending event');
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok($$select public.approve_request((select id from public.approval_requests where type = 'event_publish' and target_event_id = (select id from public.events where name = 'RC house fair') and status = 'pending'), 'Approved')$$,
  'A Super Admin approves the fair');
reset role;
select is((select array_agg(right(id::text, 2) order by id) from public.lounge_forms where event_id = (select id from public.events where name = 'RC house fair') and published_at is not null),
  array['b1'], 'Only the open form is published; archived, expired and manually closed forms stay drafts');
select is((select count(*)::int from public.lounge_forms where event_id = (select id from public.events where name = 'RC house fair') and published_at is null),
  3, 'The skipped forms stay on the event as drafts');
select is((select new_values->'forms_published' from public.audit_log where action = 'request.approve'
            and target_id = (select id::text from public.approval_requests where type = 'event_publish' and target_event_id = (select id from public.events where name = 'RC house fair'))),
  jsonb_build_array(jsonb_build_object('id', 'e2410000-0000-4000-8000-0000000000b1', 'title', 'Fair form 1')),
  'The event approval audit lists the forms it published');

-- ── A member who is both RC and Web Ops ──
reset role;
insert into public.web_ops_members(member_id, added_by) values ('e2410000-0000-4000-8000-000000000004', 'e2410000-0000-4000-8000-000000000001');
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000004","role":"authenticated"}';
select throws_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f5','title','Moved to house'))$$,
  '42501', 'This form is outside your organizer scope', 'An RC on Web Ops cannot move someone else''s regional form into house scope');
select throws_ok($$select public.save_lounge_form(jsonb_build_object('title','RC live form','region_id',1,'published_at',now()))$$,
  '42501', 'A Super Admin publishes Head and Co-Head forms; send it for approval', 'An RC on Web Ops sends every new form to a Super Admin to publish');
select lives_ok($$select public.save_lounge_form(jsonb_build_object('id','e2410000-0000-4000-8000-0000000000f6','title','RC draft','region_id',1))$$,
  'An RC on Web Ops still drafts regional forms');
reset role;

-- ── Ending Web Ops ends draft rights ──
update public.web_ops_members set ended_at = now(), ended_by = 'e2410000-0000-4000-8000-000000000001' where member_id = 'e2410000-0000-4000-8000-000000000003';
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2410000-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$select public.save_announcement(jsonb_build_object('title','After ending','body','x'))$$,
  '42501', 'This notice is outside your organizer scope', 'Ended Web Ops cannot draft notices');
select throws_ok($$insert into public.events(name, starts_at, ends_at) values ('After ending', now() + interval '5 days', now() + interval '6 days')$$,
  '42501', 'new row violates row-level security policy for table "events"', 'Ended Web Ops cannot draft events');
select throws_ok($$select public.request_member_deletion('e2410000-0000-4000-8000-000000000006', 'x')$$,
  '42501', 'Only a Regional Coordinator, Web Ops member or Super Admin can file this request', 'Ended Web Ops cannot file member requests');
reset role;

select * from finish();
rollback;
