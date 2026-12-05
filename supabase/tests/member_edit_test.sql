-- 구성원 한 번에 수정(update_member)과 회장단 전용 메모. 가짜 계정만 쓰고 rollback한다.
begin;
select plan(8);

-- E: 회장단 / M: 국원(정보 입력함) / N: 국원(정보 입력 안 함)
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e1160000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.me.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b1160000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.me.m@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b1160000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'test.me.n@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (id, term_id, user_id, role, department_id)
values
  ('a1160000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'e1160000-0000-0000-0000-000000000001', 'EXECUTIVE', null),
  ('a1160000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'b1160000-0000-0000-0000-000000000001', 'MEMBER',
    (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '사무국')),
  ('a1160000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'b1160000-0000-0000-0000-000000000002', 'MEMBER',
    (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '사무국'));
insert into public.profile_private (user_id, student_no, phone, consent_version)
values ('b1160000-0000-0000-0000-000000000001', '2026000001', '010-1111-2222', 'test');

set local role authenticated;
set local request.jwt.claims = '{"sub":"b1160000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.update_member('a1160000-0000-0000-0000-000000000002', '셀프', null, null, 'MEMBER',
       (select department_id from public.memberships where id = 'a1160000-0000-0000-0000-000000000002'), null, '') $$,
  '42501', null, '회장단이 아니면 / 구성원을 / 고칠 수 없다');

set local request.jwt.claims = '{"sub":"e1160000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok(
  $$ select public.update_member('a1160000-0000-0000-0000-000000000002', ' 가짜 새이름 ', '2026000099', '01033334444', 'MEMBER',
       (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '재무국'), null, '가짜 메모') $$,
  '회장단은 / 한 번에 / 고친다');
select is(
  (select display_name || '/' || pp.student_no || '/' || pp.phone from public.profiles p
   join public.profile_private pp on pp.user_id = p.id where p.id = 'b1160000-0000-0000-0000-000000000001'),
  '가짜 새이름/2026000099/010-3333-4444', '이름·학번·전화번호가 / 바뀐다');
select is(
  (select d.name from public.memberships m join public.departments d on d.id = m.department_id
   where m.id = 'a1160000-0000-0000-0000-000000000002'),
  '재무국', '부서가 / 바뀐다');
select is(
  (select memo from public.member_notes where membership_id = 'a1160000-0000-0000-0000-000000000002'),
  '가짜 메모', '메모가 / 저장된다');

-- 정보를 입력하지 않은 사람은 학번·전화번호 없이 고친다
select lives_ok(
  $$ select public.update_member('a1160000-0000-0000-0000-000000000003', '가짜 미입력', null, null, 'MEMBER',
       (select department_id from public.memberships where id = 'a1160000-0000-0000-0000-000000000003'), null, '') $$,
  '정보를 입력하지 않은 사람도 / 학번·전화번호 없이 / 고친다');

-- 하나라도 잘못되면 아무것도 바뀌지 않는다
select throws_ok(
  $$ select public.update_member('a1160000-0000-0000-0000-000000000002', '가짜 또바꿈', '123', '01033334444', 'MEMBER',
       (select department_id from public.memberships where id = 'a1160000-0000-0000-0000-000000000002'), null, '') $$,
  '22023', null, '학번이 틀리면 / 저장되지 / 않는다');

set local request.jwt.claims = '{"sub":"b1160000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  (select count(*)::int from public.member_notes),
  0, '회장단이 아니면 / 메모를 / 볼 수 없다');

select * from finish();
rollback;
