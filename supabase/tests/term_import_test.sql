-- 지난 기수 불러오기: 권한, 복사 결과, 겹치지 않음, 파일 경로와 저장소 읽기 테스트
-- 모든 계정과 값은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(14);

-- E: 새 기수 회장단 / X: 학생회 밖 사람
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e6600000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.ti.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b6600000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.ti.x@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');

-- 이전 기수(시드 기수)에 불러올 것들을 만든다
update public.departments set is_finance = false where term_id = '00000000-0000-0000-0000-000000000001';
update public.departments set is_finance = true where id = (
  select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' order by sort_order limit 1);
insert into public.positions (term_id, name) values ('00000000-0000-0000-0000-000000000001', '가짜 직책');
insert into public.meeting_templates (term_id, name, created_by)
values ('00000000-0000-0000-0000-000000000001', '가짜 회의 양식', 'e6600000-0000-0000-0000-000000000001');
insert into public.card_templates (term_id, name, background_path, font_path, layouts, created_by)
values ('00000000-0000-0000-0000-000000000001', '가짜 카드 틀',
  '00000000-0000-0000-0000-000000000001/bg.png', null,
  '[{"backgroundPath":"00000000-0000-0000-0000-000000000001/bg2.png"}]',
  'e6600000-0000-0000-0000-000000000001');
insert into public.finance_forms (id, term_id, name, created_by)
values ('f6600000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '가짜 재무 양식', 'e6600000-0000-0000-0000-000000000001');
insert into public.finance_form_versions (form_id, version, file_path, file_name, uploaded_by)
values
  ('f6600000-0000-0000-0000-000000000001', 1, '00000000-0000-0000-0000-000000000001/old.xlsx', 'v1.xlsx', 'e6600000-0000-0000-0000-000000000001'),
  ('f6600000-0000-0000-0000-000000000001', 2, '00000000-0000-0000-0000-000000000001/new.xlsx', 'v2.xlsx', 'e6600000-0000-0000-0000-000000000001');
insert into public.meeting_minutes (id, term_id, kind, title, meeting_at, created_by, author_id, is_council_guide)
values ('c6600000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'PAGE', '가짜 전체 가이드', now(),
  'e6600000-0000-0000-0000-000000000001', 'e6600000-0000-0000-0000-000000000001', true);
insert into public.meeting_crdt_snapshots (meeting_id, state_bytes, state_vector, snapshot_version, last_sequence_no)
values ('c6600000-0000-0000-0000-000000000001', '\x00', '\x00', 1, 0);
-- 저장소 파일: 카드 배경, 재무 양식, 그리고 재무 문서처럼 양식이 아닌 파일
insert into storage.objects (bucket_id, name) values
  ('card-assets', '00000000-0000-0000-0000-000000000001/bg.png'),
  ('finance-files', '00000000-0000-0000-0000-000000000001/new.xlsx'),
  ('finance-files', '00000000-0000-0000-0000-000000000001/doc.xlsx');
-- 처리 중인 건의(넘길 때 담당 국이 비워진다)
insert into public.suggestions (id, term_id, title, content, assigned_department_id)
values ('a6600000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '가짜 건의', '가짜 내용',
  (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' order by sort_order limit 1));

-- 새 기수로 넘긴 상태를 만든다(넘기기 자체는 term_transition_test에서 확인한다)
insert into public.terms (id, name, status, generation) values ('00000000-0000-0000-0000-000000000066', '가짜 새 기수', 'DRAFT', 99);
insert into public.memberships (term_id, user_id, role)
values ('00000000-0000-0000-0000-000000000001', 'e6600000-0000-0000-0000-000000000001', 'EXECUTIVE');
insert into public.term_transition_approvals (term_id, user_id)
select '00000000-0000-0000-0000-000000000066', user_id from public.memberships
where term_id = '00000000-0000-0000-0000-000000000001' and role = 'EXECUTIVE' and is_active;
insert into public.approved_council_accounts (term_id, email, role) values ('00000000-0000-0000-0000-000000000066', 'test.ti.e@hanyang.ac.kr', 'EXECUTIVE');
set local role authenticated;
set local request.jwt.claims = '{"sub":"e6600000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.transition_term('가짜 새 기수');
select is(
  (select previous_department_name is not null and assigned_department_id is null from public.suggestions where id = 'a6600000-0000-0000-0000-000000000001'),
  true, '넘긴 건의는 / 이전 담당 국 이름을 / 남긴다');

set local request.jwt.claims = '{"sub":"b6600000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.import_previous_term(array['org']) $$,
  '42501', '현재 기수 회장단만 불러올 수 있습니다.', '회장단이 아니면 / 불러올 수 / 없다');

set local request.jwt.claims = '{"sub":"e6600000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((public.previous_term_summary() ->> 'name'), '2026 테스트 학생회', '바로 전 기수 / 이름과 개수를 / 본다');
select is(
  (select string_agg(name, ',' order by name) from storage.objects where name in (
    '00000000-0000-0000-0000-000000000001/bg.png', '00000000-0000-0000-0000-000000000001/new.xlsx')),
  '00000000-0000-0000-0000-000000000001/bg.png,00000000-0000-0000-0000-000000000001/new.xlsx', '새 회장단은 / 바로 전 기수의 카드 파일과 재무 양식 파일을 / 읽는다');
select is((select count(*)::int from storage.objects where name = '00000000-0000-0000-0000-000000000001/doc.xlsx'),
  0, '양식이 아닌 / 지난 기수 재무 파일은 / 읽지 못한다');

create temp table result on commit drop as
  select public.import_previous_term(array['org', 'meeting_templates', 'card_templates', 'finance_forms']) as r;
grant select on result to authenticated;
select is(
  (select count(*)::int from public.departments where term_id = '00000000-0000-0000-0000-000000000066'),
  (select (r -> 'counts' ->> 'departments')::int from result),
  '부서를 / 그대로 / 복사한다');
select ok(
  (select (r -> 'counts' ->> 'departments')::int > 0 from result), '이전 기수 부서가 / 새 기수에 / 생긴다');
select is(
  (select count(*)::int from public.departments where term_id = '00000000-0000-0000-0000-000000000066' and is_finance),
  1, '재무 담당 표시도 / 같은 이름 부서로 / 옮긴다');
select ok(
  (select assigned_department_id is not null from public.suggestions where id = 'a6600000-0000-0000-0000-000000000001'),
  '넘긴 건의는 / 불러온 같은 이름 국으로 / 다시 이어진다');
select is(
  (select row(background_path, layouts ->> 0)::text from public.card_templates where term_id = '00000000-0000-0000-0000-000000000066' and name = '가짜 카드 틀'),
  row('00000000-0000-0000-0000-000000000066/bg.png', '{"backgroundPath": "00000000-0000-0000-0000-000000000066/bg2.png"}')::text,
  '카드 틀의 파일 경로는 / 새 기수 폴더로 / 바뀐다');
select is(
  (select row(v.version, v.file_path, v.file_name)::text from public.finance_form_versions v
   join public.finance_forms f on f.id = v.form_id where f.term_id = '00000000-0000-0000-0000-000000000066' and f.name = '가짜 재무 양식'),
  row(1, '00000000-0000-0000-0000-000000000066/new.xlsx', 'v2.xlsx')::text,
  '재무 양식은 / 최신 판만 / 1판으로 복사한다');
select ok(
  (select r -> 'files' @> '[{"bucket":"card-assets","to":"00000000-0000-0000-0000-000000000066/bg2.png"},{"bucket":"finance-files","from":"00000000-0000-0000-0000-000000000001/new.xlsx"}]' from result),
  '앱이 복사할 파일 목록에 / 카드 파일 둘과 재무 양식 하나가 / 있다');
select is(
  public.import_previous_term(array['org', 'meeting_templates', 'card_templates', 'finance_forms']) -> 'counts',
  '{"positions": 0, "departments": 0, "card_templates": 0, "finance_forms": 0, "meeting_templates": 0}'::jsonb,
  '다시 불러와도 / 같은 이름은 건너뛰어 / 겹치지 않는다');
select is((select title from public.previous_term_guides() where title = '가짜 전체 가이드'), '가짜 전체 가이드', '가이드라인 원본을 / 본문 상태와 함께 / 돌려준다');

select * from finish();
rollback;
