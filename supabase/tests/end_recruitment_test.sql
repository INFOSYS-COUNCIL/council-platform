-- 모집 종료와 되돌리기. 모든 계정과 값은 가짜이며 rollback한다.
begin;
select plan(12);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e9970000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.er.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b9970000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.er.s@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role)
values ('00000000-0000-0000-0000-000000000001', 'e9970000-0000-0000-0000-000000000001', 'EXECUTIVE');
-- 1: 결과 공개 / 2: 결과 공개 예정
insert into public.recruitments (id, term_id, title, starts_at, ends_at, status, results_published_at, created_by)
values
  ('99970000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '가짜 모집', now() - interval '9 days', now() - interval '2 days', 'PUBLISHED', now() - interval '1 day', 'e9970000-0000-0000-0000-000000000001'),
  ('99970000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', '가짜 예정 모집', now() - interval '9 days', now() - interval '2 days', 'PUBLISHED', now() + interval '1 day', 'e9970000-0000-0000-0000-000000000001');
insert into public.recruitment_applications (id, recruitment_id, user_id, name, student_no, phone)
values ('89970000-0000-0000-0000-000000000001', '99970000-0000-0000-0000-000000000001', 'b9970000-0000-0000-0000-000000000001', '가짜학생', '2026009971', '010-0000-0000');
insert into public.recruitment_results (application_id, recruitment_id, result, decided_by)
values ('89970000-0000-0000-0000-000000000001', '99970000-0000-0000-0000-000000000001', 'FAILED', 'e9970000-0000-0000-0000-000000000001');

set local role authenticated;
set local request.jwt.claims = '{"sub":"b9970000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.set_recruitment_ended('99970000-0000-0000-0000-000000000001', true) $$, '42501', null, '학생은 / 모집을 / 종료할 수 없다');

set local request.jwt.claims = '{"sub":"e9970000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.set_recruitment_ended('99970000-0000-0000-0000-000000000002', true) $$, '55000', null, '결과가 아직 공개되지 않은 모집은 / 종료할 수 / 없다');
select throws_ok($$ select public.set_recruitment_ended('99970000-0000-0000-0000-000000000001', false) $$, '55000', null, '종료하지 않은 모집은 / 되돌릴 수 / 없다');
select lives_ok($$ select public.set_recruitment_ended('99970000-0000-0000-0000-000000000001', true) $$, '회장단은 / 결과를 공개한 모집을 / 종료한다');
select throws_ok($$ select public.set_recruitment_ended('99970000-0000-0000-0000-000000000001', true) $$, '55000', null, '이미 종료한 모집은 / 다시 / 종료되지 않는다');
select throws_ok($$ select public.set_recruitment_status('99970000-0000-0000-0000-000000000001', 'unpublish_results') $$, '55000', null, '종료한 모집은 / 결과 공개를 / 되돌릴 수 없다');
select throws_ok($$ select public.register_recruitment_passed('99970000-0000-0000-0000-000000000001') $$, '55000', null, '종료한 모집은 / 합격자를 / 등록할 수 없다');
select throws_ok($$ select public.add_recruitment_review('89970000-0000-0000-0000-000000000001', '가짜 메모') $$, '55000', null, '종료한 모집에는 / 지원서 메모를 / 남길 수 없다');

set local request.jwt.claims = '{"sub":"b9970000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select result::text from public.recruitment_results where application_id = '89970000-0000-0000-0000-000000000001'), 'FAILED', '지원자는 / 종료 뒤에도 / 자기 결과를 본다');
set local role anon;
select ok((select ended_at is not null from public.recruitments where id = '99970000-0000-0000-0000-000000000001'), '로그인하지 않아도 / 종료 여부를 / 읽는다');

set local role authenticated;
set local request.jwt.claims = '{"sub":"e9970000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ select public.set_recruitment_ended('99970000-0000-0000-0000-000000000001', false) $$, '회장단은 / 종료를 / 되돌린다');
select lives_ok($$ select public.set_recruitment_status('99970000-0000-0000-0000-000000000001', 'unpublish_results') $$, '되돌리면 / 다시 / 고칠 수 있다');

select * from finish();
rollback;
