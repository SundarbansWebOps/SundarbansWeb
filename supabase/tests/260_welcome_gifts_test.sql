-- Welcome gifts: each member sees and opens only the letters written to their own email.
-- Synthetic identities only (ids e2600000-..., codes 99f1260xxx). Every fixture rolls back.
begin;
select no_plan();

insert into public.members(id, member_code, email, full_name, region_id, cohort)
values
 ('e2600000-0000-4000-8000-000000000001', '99f1260001', '99f1260001@ds.study.iitm.ac.in', 'Gift Reader', 1, '99F1'),
 ('e2600000-0000-4000-8000-000000000002', '99f1260002', '99f1260002@ds.study.iitm.ac.in', 'Gift Other', 1, '99F1');
insert into public.welcome_gifts(id, email, name, team, role, letter, signed_name, signed_role)
values
 ('e2600000-0000-4000-8000-0000000000a1', '99f1260001@ds.study.iitm.ac.in', 'Gift Reader', 'Test Team', 'Member', 'Hello.', 'Signer', 'Web Admin'),
 ('e2600000-0000-4000-8000-0000000000a2', '99f1260002@ds.study.iitm.ac.in', 'Gift Other', 'Test Team', 'Co-head', 'Hello.', 'Signer', 'Web Admin');

select throws_ok(
  $$insert into public.welcome_gifts(email, name, team, letter, signed_name, signed_role)
    values ('Mixed@Case.in', 'A', 'B', 'C', 'D', 'E')$$,
  '23514', null, 'emails are stored lower case');

set local role authenticated;
set local request.jwt.claims = '{"sub":"e2600000-0000-4000-8000-000000000001","role":"authenticated"}';

select throws_ok('select * from public.welcome_gifts', '42501', null, 'the table itself is closed');
select is(jsonb_array_length(public.list_my_welcome_gifts()), 1, 'only my letter is listed');
select is(public.list_my_welcome_gifts()->0->>'name', 'Gift Reader', 'it is addressed to me');
select ok(not (public.list_my_welcome_gifts()->0 ? 'email'), 'the email is not sent back');
select is(public.list_my_welcome_gifts()->0->>'opened_at', null, 'it starts unopened');
select isnt(public.open_my_welcome_gift('e2600000-0000-4000-8000-0000000000a1'), null, 'I can open mine');
select isnt(public.list_my_welcome_gifts()->0->>'opened_at', null, 'and it stays opened');
select throws_ok(
  $$select public.open_my_welcome_gift('e2600000-0000-4000-8000-0000000000a2')$$,
  '42501', null, 'I cannot open someone else''s');

set local role anon;
select throws_ok('select public.list_my_welcome_gifts()', '42501', null, 'signed out: no list');

select * from finish();
rollback;
