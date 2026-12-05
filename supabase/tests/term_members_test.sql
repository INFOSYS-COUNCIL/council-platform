-- 학생회 명단 기수 배지: list_term_members는 지금 기수 회장단만 부른다. 가짜 계정만 쓰고 rollback한다.
begin;
select plan(5);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e9910000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.tm.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('c9910000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.tm.m@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role, department_id)
values
  ('00000000-0000-0000-0000-000000000001', 'e9910000-0000-0000-0000-000000000001', 'EXECUTIVE', null),
  ('00000000-0000-0000-0000-000000000001', 'c9910000-0000-0000-0000-000000000001', 'MEMBER',
    (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '재무국'));

set local role authenticated;
set local request.jwt.claims = '{"sub":"e9910000-0000-0000-0000-000000000001","role":"authenticated"}';
select ok((select count(*) from public.list_term_members('00000000-0000-0000-0000-000000000001')) >= 2,
  '회장단은 / 기수 가입자를 / 본다');
select is((select department from public.list_term_members('00000000-0000-0000-0000-000000000001') where email = 'test.tm.m@hanyang.ac.kr'),
  '재무국', '부서 이름도 / 함께 / 돌려준다');
select lives_ok($$ insert into public.council_contacts (term_id, name, student_no, role, memo)
  values ('00000000-0000-0000-0000-000000000001', '테스트 직접', '2020000000', 'DIRECTOR', '메모') $$,
  '회장단은 / 학번·역할·메모를 넣어 / 직접 명단에 적는다');
select throws_ok($$ insert into public.council_contacts (term_id, name, student_no)
  values ('00000000-0000-0000-0000-000000000001', '테스트 직접2', '20a0') $$,
  '23514', null, '학번은 / 숫자만 / 받는다');

set local request.jwt.claims = '{"sub":"c9910000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select * from public.list_term_members('00000000-0000-0000-0000-000000000001') $$,
  '42501', '지금 기수 회장단만 볼 수 있습니다.', '국원은 / 기수 명단 함수를 / 못 부른다');

select * from finish();
rollback;
