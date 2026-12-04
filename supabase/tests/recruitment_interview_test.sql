-- 학생회 모집 면접: 질문(공통·국별)·일정·완료 표시·면접관 기록과 열람 권한
-- 모든 계정과 값은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(25);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e9910000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.iv.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d9910000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.iv.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d9910000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'test.iv.d2@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b9910000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.iv.s@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role, department_id)
select '00000000-0000-0000-0000-000000000001', u.user_id, u.role::public.member_role,
  (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = u.dept)
from (values
  ('e9910000-0000-0000-0000-000000000001'::uuid, 'EXECUTIVE', null),
  ('d9910000-0000-0000-0000-000000000001'::uuid, 'DIRECTOR', '사무국'),
  ('d9910000-0000-0000-0000-000000000002'::uuid, 'DIRECTOR', '생활복지국')
) as u (user_id, role, dept);
insert into public.profile_private (user_id, student_no, phone, consent_version)
values ('b9910000-0000-0000-0000-000000000001', '2026000011', '010-0000-0011', 'test');

create temp table ids (k text primary key, id uuid) on commit drop;
grant all on ids to authenticated;

-- 회장단: 공고(사무국·재무국) + 면접 질문(공통 2개, 사무국 1개)
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9910000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids values ('r', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 면접 모집', '', now() - interval '1 day', now() + interval '1 day'));
insert into ids select '사무국', public.save_recruitment_department((select id from ids where k = 'r'), null, '사무국', '', 1);
insert into ids select '재무국', public.save_recruitment_department((select id from ids where k = 'r'), null, '재무국', '', 2);
insert into ids select 'c1', public.save_recruitment_interview_question((select id from ids where k = 'r'), null, null, null, '자기소개');
insert into ids select 'c2', public.save_recruitment_interview_question((select id from ids where k = 'r'), null, null, null, '학생회에서 하고 싶은 일');
insert into ids select 'd1', public.save_recruitment_interview_question((select id from ids where k = 'r'), null,
  (select id from ids where k = '사무국'), null, '회의록을 써 본 경험');
select public.move_recruitment_interview_question((select id from ids where k = 'c2'), true);
select is(array(select label from public.recruitment_interview_questions
  where recruitment_id = (select id from ids where k = 'r') and department_id is null order by sort_order),
  array['학생회에서 하고 싶은 일', '자기소개'], '공통 질문을 / 한 칸 위로 / 옮긴다');
select is((select sort_order from public.recruitment_interview_questions where id = (select id from ids where k = 'd1')),
  0, '국별 질문은 / 따로 / 순서를 센다');
select set_recruitment_status((select id from ids where k = 'r'), 'publish');
select throws_ok($$ select public.save_recruitment_question((select id from ids where k = 'r'), null, '게시 뒤 질문', '', 'LONG', true, 100, null) $$,
  '55000', '게시한 공고의 지원서 질문은 바꿀 수 없습니다.', '게시한 공고의 / 지원서 질문은 / 바꿀 수 없다');

-- 불러오기: 다음 공고에 사무국만 있으면 공통 2개 + 사무국 1개
insert into ids values ('r2', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 다음 면접 모집', '', now() + interval '1 day', now() + interval '2 day'));
select public.save_recruitment_department((select id from ids where k = 'r2'), null, '사무국', '', 1);
select is(public.import_recruitment_interview_questions((select id from ids where k = 'r2'), (select id from ids where k = 'r')),
  3, '지난 공고의 / 면접 질문을 / 같은 이름 국으로 불러온다');
select is(public.import_recruitment_interview_questions((select id from ids where k = 'r2'), (select id from ids where k = 'r')),
  0, '같은 질문은 / 두 번 / 불러오지 않는다');

-- 지원자: 사무국 지원
set local request.jwt.claims = '{"sub":"b9910000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids select 'a', public.submit_recruitment_application((select id from ids where k = 'r'),
  array[(select id from ids where k = '사무국')], '{}');
select is((select count(*)::int from public.recruitment_interview_questions), 0, '지원자는 / 면접 질문을 / 볼 수 없다');

-- 국장: 질문·일정은 회장단만
set local request.jwt.claims = '{"sub":"d9910000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.save_recruitment_interview_question((select id from ids where k = 'r'), null, null, null, '국장 질문') $$,
  '42501', '회장단만 모집을 관리할 수 있습니다.', '국장은 / 면접 질문을 / 만들 수 없다');
select throws_ok($$ select public.save_recruitment_interview((select id from ids where k = 'a'), now(), '학생회실') $$,
  '42501', '회장단만 모집을 관리할 수 있습니다.', '국장은 / 면접 일정을 / 정할 수 없다');
select is((select count(*)::int from public.recruitment_interview_questions where recruitment_id = (select id from ids where k = 'r')),
  3, '모집 국 국장은 / 그 공고의 / 면접 질문을 본다');

-- 회장단: 일정 → 지원자가 자기 일정을 본다
set local request.jwt.claims = '{"sub":"e9910000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.save_recruitment_interview((select id from ids where k = 'a'), now() + interval '3 day', ' 학생회실 ');
set local request.jwt.claims = '{"sub":"b9910000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select location from public.recruitment_interviews where application_id = (select id from ids where k = 'a')),
  '학생회실', '지원자는 / 자기 면접 일정을 / 본다');

-- 기록: 사무국 국장과 회장단이 같은 질문에 남긴다
set local request.jwt.claims = '{"sub":"d9910000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.save_recruitment_interview_note((select id from ids where k = 'a'), (select id from ids where k = 'c1'), '차분하게 답함');
select public.save_recruitment_interview_note((select id from ids where k = 'a'), (select id from ids where k = 'c1'), ' 차분하고 구체적 ');
select public.set_recruitment_interview_done((select id from ids where k = 'a'), true);
set local request.jwt.claims = '{"sub":"e9910000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.save_recruitment_interview_note((select id from ids where k = 'a'), (select id from ids where k = 'c1'), '경험이 많음');
select is(array(select body from public.recruitment_interview_notes where application_id = (select id from ids where k = 'a') order by body),
  array['경험이 많음', '차분하고 구체적'], '면접관마다 / 한 질문에 / 기록 하나씩 남고 고쳐 쓴다');
select isnt((select done_at from public.recruitment_interviews where application_id = (select id from ids where k = 'a')),
  null, '면접관이 / 면접 완료를 / 표시한다');
select is((select location from public.recruitment_interviews where application_id = (select id from ids where k = 'a')),
  '학생회실', '완료 표시는 / 일정을 / 지우지 않는다');
select throws_ok($$ select public.delete_recruitment_interview_question((select id from ids where k = 'c1')) $$,
  '23503', '이미 기록이 남은 질문이라 지울 수 없습니다.', '기록이 있는 질문은 / 지울 수 / 없다');
select public.save_recruitment_interview_note((select id from ids where k = 'a'), (select id from ids where k = 'c1'), '  ');

-- 다른 국 국장·지원자는 기록을 못 본다
set local request.jwt.claims = '{"sub":"d9910000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$ select public.save_recruitment_interview_note((select id from ids where k = 'a'), (select id from ids where k = 'c1'), '몰래') $$,
  '42501', '이 지원서에 면접 기록을 남길 권한이 없습니다.', '지망하지 않은 국 국장은 / 기록을 / 남길 수 없다');
set local request.jwt.claims = '{"sub":"b9910000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.recruitment_interview_notes), 0, '지원자는 / 면접 기록을 / 볼 수 없다');
set local request.jwt.claims = '{"sub":"d9910000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(array(select body from public.recruitment_interview_notes where application_id = (select id from ids where k = 'a')),
  array['차분하고 구체적'], '빈 기록을 저장하면 / 내 기록만 / 지운다');

-- 보드 칸 옮기기: 국장은 결과 칸으로 못 옮기고, 회장단이 합격으로 옮기면 1지망 국 합격
select throws_ok($$ select public.move_recruitment_interview_stage((select id from ids where k = 'a'), 'PASSED', null) $$,
  '42501', '회장단만 모집을 관리할 수 있습니다.', '국장은 / 합격 칸으로 / 옮길 수 없다');
select lives_ok($$ select public.move_recruitment_interview_stage((select id from ids where k = 'a'), 'BEFORE', null) $$,
  '국장도 / 면접 전·완료 칸은 / 옮긴다');
set local request.jwt.claims = '{"sub":"e9910000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.move_recruitment_interview_stage((select id from ids where k = 'a'), 'PASSED', null);
select is((select department_id from public.recruitment_results where application_id = (select id from ids where k = 'a')),
  (select id from ids where k = '사무국'), '합격 칸으로 옮기면 / 1지망 국으로 / 합격한다');
select public.move_recruitment_interview_stage((select id from ids where k = 'a'), 'DONE', null);
select is((select count(*)::int from public.recruitment_results where application_id = (select id from ids where k = 'a')),
  0, '면접 완료 칸으로 / 되돌리면 / 결과를 비운다');

-- 기타 질문: 지원서를 보는 면접관(국장)이 그 지원자에게만 더한다
set local request.jwt.claims = '{"sub":"d9910000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids select 'x', public.save_recruitment_interview_question((select id from ids where k = 'r'), null, null,
  (select id from ids where k = 'a'), '동아리 활동과 겹치는지');
select is((select sort_order from public.recruitment_interview_questions where id = (select id from ids where k = 'x')),
  0, '기타 질문은 / 공통 질문과 따로 / 순서를 센다');
set local request.jwt.claims = '{"sub":"d9910000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.recruitment_interview_questions where id = (select id from ids where k = 'x')),
  0, '다른 국 국장은 / 그 지원자의 기타 질문을 / 보지 못한다');
select throws_ok($$ select public.delete_recruitment_interview_question((select id from ids where k = 'x')) $$,
  '42501', '이 지원서에 질문을 더할 권한이 없습니다.', '다른 국 국장은 / 기타 질문을 / 지울 수 없다');
set local request.jwt.claims = '{"sub":"d9910000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ select public.delete_recruitment_interview_question((select id from ids where k = 'x')) $$,
  '면접관은 / 기타 질문을 / 지운다');

select * from finish();
rollback;
