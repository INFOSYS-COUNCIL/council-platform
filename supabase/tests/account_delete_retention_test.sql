-- 계정 삭제·지원서 5년 파기·전화번호 선택 입력. 모든 계정과 값은 가짜이며 rollback한다.
begin;
select plan(20);

-- E: 회장단 / M: 활동 중인 국원 / O: 활동이 끝난 국원 / S1, S2: 일반 학생
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
select id::uuid, 'authenticated', 'authenticated', mail || '@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'
from (values
  ('e9960000-0000-0000-0000-000000000001', 'test.ad.e'), ('c9960000-0000-0000-0000-000000000001', 'test.ad.m'),
  ('c9960000-0000-0000-0000-000000000002', 'test.ad.o'), ('b9960000-0000-0000-0000-000000000001', 'test.ad.s1'),
  ('b9960000-0000-0000-0000-000000000002', 'test.ad.s2')) v (id, mail);
insert into public.approved_council_accounts (id, term_id, email, role, department_id, student_no, activated_user_id, activated_at)
select 'a9960000-0000-0000-0000-000000000001', d.term_id, 'test.ad.o@hanyang.ac.kr', 'MEMBER', d.id, '2026009961', 'c9960000-0000-0000-0000-000000000002', now()
from public.departments d where d.term_id = '00000000-0000-0000-0000-000000000001' and d.name = '사무국';
insert into public.memberships (term_id, user_id, role, department_id, approved_account_id, is_active, left_at)
select '00000000-0000-0000-0000-000000000001', v.id::uuid, v.role::public.member_role,
  case when v.role = 'MEMBER' then (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '사무국') end,
  v.approved::uuid, v.active, case when v.active then null else now() end
from (values
  ('e9960000-0000-0000-0000-000000000001', 'EXECUTIVE', null, true),
  ('c9960000-0000-0000-0000-000000000001', 'MEMBER', null, true),
  ('c9960000-0000-0000-0000-000000000002', 'MEMBER', 'a9960000-0000-0000-0000-000000000001', false)) v (id, role, approved, active);
insert into public.tasks (id, term_id, title, creator_id, manager_id)
values ('79960000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '가짜 업무',
  'c9960000-0000-0000-0000-000000000002', 'e9960000-0000-0000-0000-000000000001');

-- 지원서: S1은 방금 끝난 모집과 5년 지난 모집, S2는 5년이 하루 안 된 모집
insert into public.recruitments (id, term_id, title, starts_at, ends_at, status, results_published_at, created_by)
values
  ('99960000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '가짜 새 모집', now() - interval '9 days', now() - interval '2 days', 'PUBLISHED', now() - interval '1 day', 'e9960000-0000-0000-0000-000000000001'),
  ('99960000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', '가짜 옛 모집', now() - interval '6 years', now() - interval '5 years 9 days', 'PUBLISHED', now() - interval '5 years 1 day', 'e9960000-0000-0000-0000-000000000001'),
  ('99960000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', '가짜 덜 지난 모집', now() - interval '6 years', now() - interval '5 years 9 days', 'PUBLISHED', now() - interval '4 years 364 days', 'e9960000-0000-0000-0000-000000000001');
insert into public.recruitment_applications (id, recruitment_id, user_id, name, student_no, phone)
values
  ('89960000-0000-0000-0000-000000000001', '99960000-0000-0000-0000-000000000001', 'b9960000-0000-0000-0000-000000000001', '가짜학생', '2026009962', '010-0000-0000'),
  ('89960000-0000-0000-0000-000000000002', '99960000-0000-0000-0000-000000000002', 'b9960000-0000-0000-0000-000000000001', '가짜학생', '2026009962', '010-0000-0000'),
  ('89960000-0000-0000-0000-000000000003', '99960000-0000-0000-0000-000000000003', 'b9960000-0000-0000-0000-000000000002', '가짜학생이', '2026009963', '010-0000-0000');
insert into public.recruitment_reviews (application_id, author_id, body)
select id, 'e9960000-0000-0000-0000-000000000001', '가짜 평가' from public.recruitment_applications where id::text like '8996%';
insert into public.recruitment_results (application_id, recruitment_id, result, decided_by)
select id, recruitment_id, 'FAILED', 'e9960000-0000-0000-0000-000000000001' from public.recruitment_applications where id::text like '8996%';

select private.purge_expired_applications();
select is((select array_agg(id::text order by id) from public.recruitment_applications where id::text like '8996%'),
  array['89960000-0000-0000-0000-000000000001', '89960000-0000-0000-0000-000000000003'],
  '결과 발표 5년이 지난 지원서만 / 평가·결과와 함께 / 지워진다');
select is((select count(*)::int from cron.job where jobname = 'purge-expired-applications' and active), 1,
  '파기 작업이 / 매일 / 예약되어 있다');

-- 전화번호는 선택
set local role authenticated;
set local request.jwt.claims = '{"sub":"b9960000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((public.save_my_private_info('가짜학생', '2026009962', '', 'test')).phone, null, '전화번호를 비워도 / 정보가 / 저장된다');
select is((public.save_my_private_info('가짜학생', '2026009962', '01000000000', 'test')).phone, '010-0000-0000', '나중에 / 전화번호를 / 넣을 수 있다');
select is((public.save_my_private_info('가짜학생', '2026009962', '', 'test')).phone, null, '넣은 전화번호를 / 본인이 / 지울 수 있다');
select throws_ok($$ select public.save_my_private_info('가짜학생', '2026009962', '02-123', 'test') $$, '22023', null, '형식이 틀린 번호는 / 여전히 / 막힌다');

-- 권한
select throws_ok($$ select public.delete_account('b9960000-0000-0000-0000-000000000002') $$, '42501', null, '학생은 / 다른 사람 계정을 / 지울 수 없다');
set local request.jwt.claims = '{"sub":"c9960000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.delete_account('b9960000-0000-0000-0000-000000000002') $$, '42501', null, '국원도 / 다른 사람 계정을 / 지울 수 없다');
select throws_ok($$ select public.delete_account('c9960000-0000-0000-0000-000000000001') $$, '55000', null, '활동 중인 구성원은 / 본인 계정도 / 바로 지울 수 없다');

-- 본인 삭제
set local request.jwt.claims = '{"sub":"b9960000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ select public.delete_account('b9960000-0000-0000-0000-000000000001') $$, '학생은 / 본인 계정을 / 지운다');
select throws_ok($$ select public.save_my_private_info('가짜학생', '2026009962', '', 'test') $$, '42501', null, '지운 뒤 / 남은 로그인으로 / 정보를 다시 넣을 수 없다');
select throws_ok($$ select public.delete_account('b9960000-0000-0000-0000-000000000001') $$, '22023', null, '이미 지운 계정은 / 다시 / 지울 수 없다');

-- 회장단 삭제(활동이 끝난 구성원)
set local request.jwt.claims = '{"sub":"e9960000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ select public.delete_account('c9960000-0000-0000-0000-000000000002') $$, '회장단은 / 활동이 끝난 사람의 계정을 / 지운다');
reset role;

select is((select count(*)::int from auth.users where id in ('b9960000-0000-0000-0000-000000000001', 'c9960000-0000-0000-0000-000000000002')), 0, '로그인 계정이 / 실제로 / 지워진다');
select is((select count(*)::int from public.profile_private where user_id = 'b9960000-0000-0000-0000-000000000001'), 0, '학번·전화번호가 / 함께 / 지워진다');
select is((select count(*)::int from public.recruitment_applications where user_id = 'b9960000-0000-0000-0000-000000000001'), 0, '본인이 낸 지원서도 / 함께 / 지워진다');
select is((select display_name from public.profiles where id = 'c9960000-0000-0000-0000-000000000002'), '탈퇴한 사용자', '남는 기록의 이름은 / 탈퇴한 사용자로 / 바뀐다');
select is((select creator_id from public.tasks where id = '79960000-0000-0000-0000-000000000001'), 'c9960000-0000-0000-0000-000000000002'::uuid, '만든 업무는 / 이름 없이 / 남는다');
select is((select count(*)::int from public.profiles p full join public.approved_council_accounts a on false
  where p.email like 'test.ad.o@%' or p.email like 'test.ad.s1@%' or a.email like 'test.ad.o@%' or a.student_no = '2026009961'), 0, '이메일·학번이 / 명단에도 / 남지 않는다');

-- 같은 학교 계정으로 새로 가입할 수 있다
select lives_ok($$ insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
  values ('b9960000-0000-0000-0000-000000000009', 'authenticated', 'authenticated', 'test.ad.s1@hanyang.ac.kr', now(), '{"provider":"google"}', '{}') $$,
  '지운 뒤 / 같은 이메일로 / 다시 가입할 수 있다');

select * from finish();
rollback;
