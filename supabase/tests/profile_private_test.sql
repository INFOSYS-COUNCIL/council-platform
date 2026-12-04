-- 로그인 정보(이름·학번·전화번호) 저장·열람 권한 테스트
-- 모든 계정과 값은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(14);

-- E: 회장단 / D: 국장 / S1, S2: 소속 없는 학생
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e4400000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.pp.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d4400000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.pp.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b4400000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.pp.s1@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b4400000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'test.pp.s2@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');

insert into public.memberships (term_id, user_id, role, department_id)
select '00000000-0000-0000-0000-000000000001', u.user_id, u.role::public.member_role,
  case when u.role = 'DIRECTOR' then (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' order by sort_order limit 1) end
from (values
  ('e4400000-0000-0000-0000-000000000001'::uuid, 'EXECUTIVE'),
  ('d4400000-0000-0000-0000-000000000001'::uuid, 'DIRECTOR')
) as u (user_id, role);

set local role authenticated;
set local request.jwt.claims = '{"sub":"b4400000-0000-0000-0000-000000000001","role":"authenticated"}';

select throws_ok(
  $$ select public.save_my_private_info('가짜학생', '2026000001', '010-1234-5678', '') $$,
  '22023', '개인정보 수집·이용에 동의해 주세요.', '동의하지 않으면 / 저장되지 / 않는다');
select throws_ok(
  $$ select public.save_my_private_info('가짜학생', '20260001', '010-1234-5678', '2026-12-04') $$,
  '22023', '학번은 숫자 10자리로 입력해 주세요.', '학번이 10자리가 아니면 / 저장되지 / 않는다');
select throws_ok(
  $$ select public.save_my_private_info('가짜학생', '2026000001', '02-123-4567', '2026-12-04') $$,
  '22023', '전화번호는 010으로 시작하는 11자리로 입력해 주세요.', '010 휴대전화가 아니면 / 저장되지 / 않는다');
select is(
  (public.save_my_private_info(' 가짜학생 ', '2026000001', '010 1234 5678', '2026-12-04')).phone,
  '010-1234-5678', '전화번호는 / 숫자만 남겨 010-0000-0000으로 / 저장된다');
select is(
  (select display_name from public.profiles where id = 'b4400000-0000-0000-0000-000000000001'),
  '가짜학생', '입력한 이름이 / 화면에 보이는 이름으로 / 쓰인다');
select throws_ok(
  $$ select public.save_my_private_info('가짜학생', '2026000009', '010-1234-5678', '2026-12-04') $$,
  '42501', '이름·학번은 처음 입력한 뒤에는 바꿀 수 없습니다. 회장단에 요청해 주세요.', '본인은 / 처음 넣은 학번을 / 바꿀 수 없다');
select throws_ok(
  $$ select public.save_my_private_info('가짜 새이름', '2026000001', '010-1234-5678', '2026-12-04') $$,
  '42501', null, '본인은 / 처음 넣은 이름을 / 바꿀 수 없다');
select is(
  (public.save_my_private_info('가짜학생', '2026000001', '01099998888', '2026-12-05')).phone,
  '010-9999-8888', '전화번호는 / 본인이 / 고칠 수 있다');

set local request.jwt.claims = '{"sub":"b4400000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.profile_private), 0, '다른 학생의 / 학번·전화번호는 / 보이지 않는다');
select throws_ok(
  $$ insert into public.profile_private (user_id, student_no, phone, consent_version)
     values ('b4400000-0000-0000-0000-000000000002', '2026000002', '010-0000-0000', 'x') $$,
  '42501', null, '표에 직접 쓰는 것은 / 본인이라도 / 막힌다');

set local request.jwt.claims = '{"sub":"d4400000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.profile_private), 0, '국장도 / 학생의 학번·전화번호를 / 볼 수 없다');
select throws_ok(
  $$ select public.set_member_private_info('b4400000-0000-0000-0000-000000000001', '2026000009', '01099998888') $$,
  '42501', '지금 기수 회장단만 학번·전화번호를 고칠 수 있습니다.', '국장은 / 학번·전화번호를 / 고칠 수 없다');

set local request.jwt.claims = '{"sub":"e4400000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok(
  $$ select public.set_member_private_info('b4400000-0000-0000-0000-000000000001', '2026000009', '01099998888') $$,
  '회장단은 / 학번·전화번호를 / 고친다');
select is((select phone from public.profile_private where user_id = 'b4400000-0000-0000-0000-000000000001'),
  '010-9999-8888', '회장단은 / 학생의 연락처를 / 볼 수 있다');

select * from finish();
rollback;
