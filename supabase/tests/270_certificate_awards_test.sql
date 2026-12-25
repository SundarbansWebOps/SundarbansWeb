-- Community certificates. Synthetic identities only. Every fixture rolls back.
begin;
select no_plan();
select vault.create_secret(repeat('local-pgtap-only-',3),'blacklist_hash_pepper') where not exists(select 1 from vault.decrypted_secrets where name='blacklist_hash_pepper');

-- 01 Super Admin, 02 RC, 03 name already confirmed, 04 signed in without a name, 05 suspended,
-- 06 on the roster only.
insert into public.members(id, member_code, email, full_name, region_id, cohort, account_status, certificate_name, certificate_name_confirmed_at)
values
 ('e2600000-0000-4000-8000-000000000098', '99f1260098', '99f1260098@ds.study.iitm.ac.in', 'Cert adder', 1, '99F1', 'active', null, null),
 ('e2600000-0000-4000-8000-000000000002', '99f1260002', '99f1260002@ds.study.iitm.ac.in', 'Cert coordinator', 1, '99F1', 'active', null, null),
 ('e2600000-0000-4000-8000-000000000003', '99f1260003', '99f1260003@ds.study.iitm.ac.in', 'Asha Lounge', 1, '99F1', 'active', 'Asha Printed', now()),
 ('e2600000-0000-4000-8000-000000000004', '99f1260004', '99f1260004@ds.study.iitm.ac.in', 'Bina Lounge', 1, '99F1', 'active', null, null),
 ('e2600000-0000-4000-8000-000000000005', '99f1260005', '99f1260005@ds.study.iitm.ac.in', 'Chitra Lounge', 1, '99F1', 'suspended', null, null);
insert into public.member_roster(email, full_name, region_id, added_by)
values
 ('99f1260001@ds.study.iitm.ac.in', 'Cert super', 1, 'e2600000-0000-4000-8000-000000000098'),
 ('99f1260006@ds.study.iitm.ac.in', 'Devi Roster', 1, 'e2600000-0000-4000-8000-000000000098');
insert into auth.users(id, email, aud, role, raw_app_meta_data)
values ('e2600000-0000-4000-8000-000000000001', '99f1260001@ds.study.iitm.ac.in', 'authenticated', 'authenticated', '{"provider":"google"}'::jsonb);
insert into public.super_admin_allowlist(user_id, label) values ('e2600000-0000-4000-8000-000000000001', 'Cert fixture Super Admin');
insert into public.admin_assignments(member_id, position, region_id, community_id, assigned_by)
values ('e2600000-0000-4000-8000-000000000002', 'rc', 1, null, 'e2600000-0000-4000-8000-000000000001');

create temp table fx(k text primary key, v jsonb);
grant select on fx to authenticated;
insert into fx values
 ('winner', '{"community_code":"cultural","event_name":" Open Mic Night ","event_date":"2026-12-12"}'),
 ('part', '{"community_code":"girls","event_name":"Voices of Power","event_date":"2026-12-12","event_end_date":"2026-12-14"}'),
 ('rows', '[{"email":" 99F1260003@ds.study.iitm.ac.in","placement":"first"},
            {"email":"99f1260004@ds.study.iitm.ac.in","placement":"custom","custom_title":" Best Voice ","team":"Tide"},
            {"email":"99f1260005@ds.study.iitm.ac.in","placement":"second"},
            {"email":"99f1260006@ds.study.iitm.ac.in","placement":"third"},
            {"email":"99f1269999@ds.study.iitm.ac.in"}]');
create function pg_temp.states(p jsonb) returns text language sql as $$ select string_agg(r->>'state', ',' order by n) from jsonb_array_elements(p) with ordinality x(r, n) $$;

-- ── Who may issue ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2600000-0000-4000-8000-000000000002","role":"authenticated"}';
select throws_ok($$select public.award_certificates((select v from fx where k='winner'), (select v from fx where k='rows'), true)$$, '42501', null, 'An RC cannot even check a list');
select throws_ok($$select public.list_certificate_awards()$$, '42501', null, 'An RC cannot list certificates');
select throws_ok($$select public.cancel_certificate_award(gen_random_uuid(), 'x')$$, '42501', null, 'An RC cannot cancel');
select throws_ok($$select public.release_event_certificates(gen_random_uuid())$$, '42501', 'Only a Super Admin can release certificates', 'An RC cannot release event certificates');
select throws_ok($$select 1 from public.certificate_awards$$, '42501', null, 'The awards table is not readable directly');
select throws_ok($$select 1 from public.certificate_signers$$, '42501', null, 'Signatures are not readable directly');

-- ── Checking and issuing ──
set local request.jwt.claims = '{"sub":"e2600000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(pg_temp.states(public.award_certificates((select v from fx where k='winner'), (select v from fx where k='rows'), true)),
  'issued,needs_name,blocked,waiting_login,not_on_list', 'Checking reports every student in order');
select is(jsonb_array_length(public.list_certificate_awards()->'rows'), 0, 'Checking saves nothing');
select throws_ok($$select public.award_certificates((select v from fx where k='winner'), (select v from fx where k='rows'), false)$$,
  'PT409', null, 'Winners cannot be issued before the signatures are loaded');
reset role;
insert into public.certificate_signers(position, name, role, signature) values
 (2, 'Test Deputy', 'Deputy Secretary, Sundarbans House', '<svg>d</svg>'),
 (1, 'Test Secretary', 'Secretary, Sundarbans House', '<svg>s</svg>');
set local role authenticated;
select is(pg_temp.states(public.award_certificates((select v from fx where k='winner'), (select v from fx where k='rows'), false)),
  'issued,needs_name,blocked,waiting_login,not_on_list', 'Issuing gives the same answer as checking');
select is(pg_temp.states(public.award_certificates((select v from fx where k='winner'), (select v from fx where k='rows'), false)),
  'duplicate,duplicate,blocked,duplicate,not_on_list', 'The same list twice saves nothing new');
select is(pg_temp.states(public.award_certificates((select v from fx where k='part'), '[{"email":"99f1260003@ds.study.iitm.ac.in"}]', false)),
  'issued', 'One student can hold several certificates');
select throws_ok($$select public.award_certificates((select v from fx where k='part'), '[{"email":"99f1260003@ds.study.iitm.ac.in","placement":"custom"}]', false)$$, '23514', null, 'A custom award needs its title');
select throws_ok($$select public.award_certificates((select v from fx where k='part'), '[{"email":"nope"}]', true)$$, '22023', null, 'A bad email stops the whole list');
select is(jsonb_array_length(public.list_certificate_awards()->'rows'), 4, 'Four certificates are saved');
select is((select string_agg(r->>'state', ',' order by r->>'state') from jsonb_array_elements(public.list_certificate_awards()->'rows') r),
  'issued,issued,needs_name,waiting_login', 'The list separates issued from waiting');

reset role;
create temp table codes as select email, kind, code from public.certificate_awards;
grant select on codes to anon, authenticated;
select matches((select code from codes where email like '99f1260003%' and kind = 'winner'), '^SH[0-9]{2}-[0-9A-HJKMNP-TV-Z]{6}$', 'The ID has the printed shape');
select is((select count(*)::int from codes where code is null), 2, 'Waiting certificates have no ID');
select is((select count(*)::int from public.audit_log where action = 'certificates.award'), 2, 'Only runs that saved something are audited');

-- ── The student confirms a name ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2600000-0000-4000-8000-000000000004","role":"authenticated"}';
select is(public.list_my_awards()->0->>'code', null, 'The student sees the waiting certificate');
select is(public.get_certificate((select code from codes where email like '99f1260003%' and kind = 'winner')), null::jsonb, 'Nobody opens another student''s certificate');
select lives_ok($$select public.confirm_my_certificate_name('Bina Printed')$$, 'A waiting certificate lets the student confirm a name');
select isnt(public.list_my_awards()->0->>'code', null, 'Confirming issues it');
select is(public.get_certificate(public.list_my_awards()->0->>'code')->>'name', 'Bina Printed', 'It prints the confirmed name');
select is(public.get_certificate(public.list_my_awards()->0->>'code')->'signers'->0->>'name', 'Test Secretary', 'The Secretary signs first');
select is(public.list_my_awards()->0->>'custom_title', 'Best Voice', 'The custom title is trimmed');

-- ── First sign-in from the roster ──
reset role;
insert into auth.users(id, email, aud, role, raw_app_meta_data)
values ('e2600000-0000-4000-8000-000000000006', '99f1260006@ds.study.iitm.ac.in', 'authenticated', 'authenticated', '{"provider":"google"}'::jsonb);
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2600000-0000-4000-8000-000000000006","role":"authenticated"}';
select is(jsonb_array_length(public.list_my_awards()), 1, 'The certificate is there at the first sign-in');
select lives_ok($$select public.confirm_my_certificate_name('Devi Printed')$$, 'They confirm a name');
select isnt(public.list_my_awards()->0->>'code', null, 'And it is issued');
set local request.jwt.claims = '{"sub":"e2600000-0000-4000-8000-000000000002","role":"authenticated"}';
select throws_ok($$select public.confirm_my_certificate_name('No Award')$$, 'PT409', null, 'Without a certificate there is no name to confirm');

-- ── A new council does not change what was issued ──
reset role;
update public.certificate_signers set active = false;
insert into public.certificate_signers(position, name, role, signature) values
 (1, 'Next Secretary', 'Secretary, Sundarbans House', '<svg>n</svg>'), (2, 'Next Deputy', 'Deputy Secretary, Sundarbans House', '<svg>m</svg>');
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2600000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(public.get_certificate((select code from codes where email like '99f1260003%' and kind = 'winner'))->'signers'->0->>'name', 'Test Secretary', 'Old certificates keep the old signers');
select is(jsonb_array_length(public.get_certificate((select code from codes where kind = 'participation'))->'signers'), 0, 'Participation has no signatures');

-- ── Public verification ──
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
create function pg_temp.v(p text) returns jsonb language sql as $$ select public.verify_certificate(p) $$;
select is(pg_temp.v((select code from codes where email like '99f1260003%' and kind = 'winner'))->>'name', 'Asha Printed', 'Anyone sees the printed name');
select is(pg_temp.v((select code from codes where email like '99f1260003%' and kind = 'winner'))->>'status', 'valid', 'It is valid');
select ok(not (pg_temp.v((select code from codes where email like '99f1260003%' and kind = 'winner')) ?| array['email','member_id','id','signers','signature','cancel_reason']), 'Verification shows no contact details or signatures');
select is(pg_temp.v(lower(replace((select code from codes where kind = 'participation'), '-', '')))->>'event_name', 'Voices of Power', 'Lower case without the dash still verifies');
select is(pg_temp.v(translate((select code from codes where kind = 'participation'), '01', 'OI'))->>'event_name', 'Voices of Power', 'O and I typed for 0 and 1 still verify');
select is(pg_temp.v('SH26-ZZZZZZ'), null::jsonb, 'An unknown ID is not found');
select is(pg_temp.v(repeat('x', 5000)), null::jsonb, 'Junk is not found');
select is(pg_temp.v(null), null::jsonb, 'Nothing is not found');
select throws_ok($$select public.get_certificate('SH26-ZZZZZZ')$$, '42501', null, 'Visitors cannot open the printable certificate');
select throws_ok($$select public.list_my_awards()$$, '42501', null, 'Visitors have no certificates');

-- ── Cancelling ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"e2600000-0000-4000-8000-000000000001","role":"authenticated"}';
create function pg_temp.id_of(p text) returns uuid language sql as $$ select (r->>'id')::uuid from jsonb_array_elements(public.list_certificate_awards()->'rows') r where r->>'code' = p $$;
select throws_ok($$select public.cancel_certificate_award(pg_temp.id_of((select code from codes where kind = 'participation')), ' ')$$, null, null, 'Cancelling needs a reason');
select lives_ok($$select public.cancel_certificate_award(pg_temp.id_of((select code from codes where kind = 'participation')), 'Wrong event')$$, 'A Super Admin cancels');
select throws_ok($$select public.cancel_certificate_award(pg_temp.id_of((select code from codes where kind = 'participation')), 'Again')$$, 'PT409', null, 'Only once');
select is(pg_temp.v((select code from codes where kind = 'participation'))->>'status', 'cancelled', 'It verifies as cancelled');
select is(public.get_certificate((select code from codes where kind = 'participation')), null::jsonb, 'And can no longer be printed');
select is(pg_temp.states(public.award_certificates((select v from fx where k='part'), '[{"email":"99f1260003@ds.study.iitm.ac.in"}]', false)), 'issued', 'A corrected one can be issued again');

-- ── Hard delete ──
reset role;
update public.members set email = 'deleted-' || id::text || '@deleted.invalid', anonymised_at = now(), account_status = 'deleted', deleted_at = now()
 where id = 'e2600000-0000-4000-8000-000000000003';
select is((select count(*)::int from public.certificate_awards where email like '99f1260003%' or recipient_name = 'Asha Printed'), 0, 'A hard delete removes the name and email');
select is(public.verify_certificate((select code from codes where email like '99f1260003%' and kind = 'winner'))->>'status', 'valid', 'The certificate still verifies, without a name');

select * from finish();
rollback;
