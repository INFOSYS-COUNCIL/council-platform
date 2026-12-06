-- 전체 계정 목록: 회장단만 보고, 학생회가 아닌 계정도 나온다. 모든 계정과 값은 가짜이며 rollback한다.
begin;
select plan(8);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e9950000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.la.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d9950000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.la.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b9950000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.la.s@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role, department_id)
values
  ('00000000-0000-0000-0000-000000000001', 'e9950000-0000-0000-0000-000000000001', 'EXECUTIVE', null),
  ('00000000-0000-0000-0000-000000000001', 'd9950000-0000-0000-0000-000000000001', 'DIRECTOR',
    (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '사무국'));
insert into public.profile_private (user_id, student_no, phone, consent_version)
values ('b9950000-0000-0000-0000-000000000001', '2026009951', '010-0000-9951', 'test');

set local role authenticated;
set local request.jwt.claims = '{"sub":"e9950000-0000-0000-0000-000000000001","role":"authenticated"}';
select ok((public.list_site_accounts('test.la.s', 'ALL', 1) -> 'rows' -> 0 ->> 'email') = 'test.la.s@hanyang.ac.kr',
  '회장단은 / 학생회가 아닌 계정도 / 본다');
select is(public.list_site_accounts('2026009951', 'ALL', 1) -> 'rows' -> 0 ->> 'phone', '010-0000-9951',
  '학번으로 찾고 / 전화번호까지 / 받는다');
select is((public.list_site_accounts('test.la.', 'GENERAL', 1) ->> 'total')::int, 1,
  '일반 계정만 고르면 / 학생회 계정은 / 빠진다');
select is((public.list_site_accounts('test.la.d', 'COUNCIL', 1) -> 'rows' -> 0 ->> 'department'), '사무국',
  '학생회 계정은 / 부서와 함께 / 나온다');
select is((public.list_site_accounts('test.la%', 'ALL', 1) ->> 'total')::int, 0,
  '검색어의 % 는 / 글자 그대로 / 찾는다');

set local request.jwt.claims = '{"sub":"d9950000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.list_site_accounts('', 'ALL', 1) $$, '42501', null, '국장은 / 전체 계정을 / 못 본다');
set local request.jwt.claims = '{"sub":"b9950000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.list_site_accounts('', 'ALL', 1) $$, '42501', null, '일반 학생은 / 전체 계정을 / 못 본다');
reset role;
select ok(not has_function_privilege('anon', 'public.list_site_accounts(text, text, integer)', 'execute'),
  '로그인하지 않은 사람은 / 함수를 / 부를 수 없다');

select * from finish();
rollback;
