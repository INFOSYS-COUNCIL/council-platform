-- 재무국 업무(양식·문서) 권한
-- 실행: npx supabase test db
-- 모든 계정은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(43);

insert into public.departments (term_id, name) values
  ('00000000-0000-0000-0000-000000000001', '재무시험국'),
  ('00000000-0000-0000-0000-000000000001', '다른시험국');

-- E: 회장단 / D: 재무국장 / A·B: 재무국원 / X: 다른 국원
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e6100000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.fn.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d6100000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.fn.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('a6100000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.fn.a@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('a6100000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'test.fn.b@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('a6100000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'test.fn.x@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role)
values ('00000000-0000-0000-0000-000000000001', 'e6100000-0000-0000-0000-000000000001', 'EXECUTIVE');
insert into public.memberships (term_id, user_id, role, department_id)
select '00000000-0000-0000-0000-000000000001', u.user_id, u.role::public.member_role, d.id
from (values
  ('d6100000-0000-0000-0000-000000000001'::uuid, 'DIRECTOR', '재무시험국'),
  ('a6100000-0000-0000-0000-000000000001'::uuid, 'MEMBER', '재무시험국'),
  ('a6100000-0000-0000-0000-000000000002'::uuid, 'MEMBER', '재무시험국'),
  ('a6100000-0000-0000-0000-000000000003'::uuid, 'MEMBER', '다른시험국')
) as u (user_id, role, dept)
join public.departments d on d.term_id = '00000000-0000-0000-0000-000000000001' and d.name = u.dept;

create temp table ids (name text primary key, id uuid not null);
grant select, insert on ids to authenticated;
set local role authenticated;

set local request.jwt.claims = '{"sub":"d6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.set_finance_department((select id from public.departments where name = '재무시험국')) $$,
  '42501', null, '국장은 / 재무 담당 부서를 / 정할 수 없다'
);

set local request.jwt.claims = '{"sub":"e6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok(
  $$ select public.set_finance_department((select id from public.departments where name = '재무시험국')) $$,
  '회장단은 / 재무 담당 부서를 / 정한다'
);

set local request.jwt.claims = '{"sub":"a6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.save_finance_form(null, '00000000-0000-0000-0000-000000000001', '회계장부', false,
       '00000000-0000-0000-0000-000000000001/11111111-1111-1111-1111-111111111111.xlsx', '회계장부.xlsx') $$,
  '42501', null, '재무국원은 / 양식을 / 등록할 수 없다'
);

set local request.jwt.claims = '{"sub":"d6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.save_finance_form(null, '00000000-0000-0000-0000-000000000001', '회계장부', false,
       '00000000-0000-0000-0000-000000000001/../x.xlsx', '회계장부.xlsx') $$,
  '22023', null, '형식이 다른 파일 경로는 / 받지 / 않는다'
);
insert into ids select 'form', public.save_finance_form(null, '00000000-0000-0000-0000-000000000001', '회계장부', false,
  '00000000-0000-0000-0000-000000000001/11111111-1111-1111-1111-111111111111.xlsx', '회계장부.xlsx');
insert into ids select 'secret', public.save_finance_form(null, '00000000-0000-0000-0000-000000000001', '학생회비 납부자 명단', true,
  '00000000-0000-0000-0000-000000000001/22222222-2222-2222-2222-222222222222.xlsx', '명단.xlsx');

-- 국원 A가 만들면 담당자를 넣어도 미배정
set local request.jwt.claims = '{"sub":"a6100000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids select 'docA', public.create_finance_doc_with_event((select id from ids where name = 'form'), '11월 회계장부', '2026-2', null,
  'a6100000-0000-0000-0000-000000000001', 'c6100000-0000-0000-0000-000000000001', '미터');
select is((select event_category from public.finance_docs where id = (select id from ids where name = 'docA')), '미터', '생성 시 행사 분류를 기록한다');
select is(
  (select t.assignee_id from public.tasks t join public.finance_docs d on d.task_id = t.id where d.id = (select id from ids where name = 'docA')),
  null::uuid, '국원이 만든 업무는 / 담당자가 / 비어 있다'
);
select is(
  public.create_finance_doc((select id from ids where name = 'form'), '11월 회계장부', '2026-2', null, null, 'c6100000-0000-0000-0000-000000000001'),
  (select id from ids where name = 'docA'), '같은 요청 번호로 다시 만들면 / 처음 문서를 / 돌려준다'
);
select throws_ok(
  $$ select public.assign_finance_doc((select id from ids where name = 'docA'), 'a6100000-0000-0000-0000-000000000001') $$,
  '42501', null, '국원은 / 담당자를 / 지정할 수 없다'
);
select throws_ok(
  $$ select public.add_finance_doc_version((select id from ids where name = 'docA'),
       '00000000-0000-0000-0000-000000000001/33333333-3333-3333-3333-333333333333.xlsx', 'v.xlsx', '') $$,
  '42501', null, '담당자가 아니면 / 새 버전을 / 올릴 수 없다'
);

set local request.jwt.claims = '{"sub":"d6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.assign_finance_doc((select id from ids where name = 'docA'), 'a6100000-0000-0000-0000-000000000003') $$,
  '22023', null, '다른 국 사람은 / 담당자가 / 될 수 없다'
);
select lives_ok(
  $$ select public.assign_finance_doc((select id from ids where name = 'docA'), 'a6100000-0000-0000-0000-000000000001') $$,
  '재무국장은 / 국원을 / 담당자로 지정한다'
);
-- 민감 업무는 국원이 새로 배정받을 수 없다. 기존 배정 데이터도 읽을 수 없어야 한다.
insert into ids select 'docS', public.create_finance_doc((select id from ids where name = 'secret'), '2학기 납부자 명단', '2026-2', null, null, null);
select throws_ok(
  $$ select public.assign_finance_doc((select id from ids where name = 'docS'), 'a6100000-0000-0000-0000-000000000001') $$,
  '22023', null, '민감 업무의 국원 배정을 막는다'
);
insert into ids select 'refS', public.import_finance_doc(
  '00000000-0000-0000-0000-000000000001', '민감 참고 자료', '2026-2', null, true,
  '00000000-0000-0000-0000-000000000001/66666666-6666-6666-6666-666666666666.xlsx', '참고.xlsx');
select is((select count(*)::int from public.finance_docs where id = (select id from ids where name = 'refS')), 1,
  '재무국장은 민감 참고 자료를 볼 수 있다');
insert into ids select 'taskS', task_id from public.finance_docs where id = (select id from ids where name = 'docS');
reset role;
update public.tasks set assignee_id = 'a6100000-0000-0000-0000-000000000001' where id = (select id from ids where name='taskS');
update public.finance_docs set created_by = 'a6100000-0000-0000-0000-000000000001' where id = (select id from ids where name='refS');
insert into storage.objects (bucket_id,name,owner_id) values (
  'finance-files', '00000000-0000-0000-0000-000000000001/66666666-6666-6666-6666-666666666666.xlsx',
  'a6100000-0000-0000-0000-000000000001');
set local role authenticated;

set local request.jwt.claims = '{"sub":"a6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  public.add_finance_doc_version((select id from ids where name = 'docA'),
    '00000000-0000-0000-0000-000000000001/33333333-3333-3333-3333-333333333333.xlsx', '11월.xlsx', '1차 작성'),
  1, '담당자는 / 새 버전을 / 올린다'
);

set local request.jwt.claims = '{"sub":"a6100000-0000-0000-0000-000000000002","role":"authenticated"}';
select results_eq(
  $$ select title from public.finance_docs order by title $$,
  $$ values ('11월 회계장부') $$,
  '담당이 아닌 재무국원은 / 일반 문서만 보고 / 민감 문서는 못 본다'
);

set local request.jwt.claims = '{"sub":"a6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.finance_docs where id = (select id from ids where name = 'docS')), 0,
  '기존에 배정된 국원도 민감 문서는 볼 수 없다');
select is((select count(*)::int from public.tasks where id = (select id from ids where name = 'taskS')), 0,
  '일반 업무 경로에서도 연결된 민감 업무를 볼 수 없다');
select is((select count(*)::int from public.finance_forms where id = (select id from ids where name = 'secret')), 0,
  '국원은 민감 양식도 볼 수 없다');
select is((select count(*)::int from public.finance_docs where id = (select id from ids where name = 'refS')), 0,
  '기존 등록자도 국원이면 민감 참고 자료를 볼 수 없다');
select is((select count(*)::int from storage.objects where bucket_id = 'finance-files'
  and name = '00000000-0000-0000-0000-000000000001/66666666-6666-6666-6666-666666666666.xlsx'), 0,
  '파일 업로더였던 국원도 민감 파일에 직접 접근할 수 없다');
select throws_ok(
  $$ select public.create_finance_doc((select id from ids where name = 'secret'), '민감 업무', '2026-2', null, null, null) $$,
  '42501', null, '국원은 민감 양식 ID를 알아도 업무를 만들 수 없다'
);

set local request.jwt.claims = '{"sub":"a6100000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.finance_docs), 0, '다른 국 사람은 / 재무 문서를 / 보지 못한다');
select throws_ok(
  $$ select public.assign_finance_doc((select id from ids where name = 'docA'), 'a6100000-0000-0000-0000-000000000002') $$,
  '42501', null, '다른 국 사람은 담당자를 바꿀 수 없다'
);

set local request.jwt.claims = '{"sub":"a6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.save_finance_web_version((select id from ids where name = 'docA'),
       '00000000-0000-0000-0000-000000000001/33333333-3333-3333-3333-333333333333.xlsx', '11월.xlsx', 0) $$,
  '42501', null, '웹 편집 저장 RPC는 일반 웹 세션에서 실행할 수 없다'
);
set local request.jwt.claims = '{"sub":"d6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok(
  $$ select public.assign_finance_doc((select id from ids where name = 'docA'), 'a6100000-0000-0000-0000-000000000002') $$,
  '담당자를 다시 지정한다'
);
select is((select first_assignee_id from public.finance_docs where id = (select id from ids where name = 'docA')),
  'a6100000-0000-0000-0000-000000000001'::uuid, '재배정해도 작성자는 첫 담당자다');
select is((select is_reference from public.finance_docs where id = (select id from ids where name = 'docA')),
  false, '양식에서 시작한 문서는 업무 파일이다');

-- Request review while v2 is latest, then upload v3 after returning the task.
insert into ids select 'v2', gen_random_uuid();
reset role;
update public.finance_doc_versions set created_at = now() - interval '3 days'
where doc_id = (select id from ids where name = 'docA');
insert into public.finance_doc_versions (id, doc_id, version, file_path, file_name, uploaded_by, created_at)
select (select id from ids where name = 'v2'), id, 2,
  '00000000-0000-0000-0000-000000000001/44444444-4444-4444-4444-444444444444.xlsx', 'v2.xlsx',
  created_by, now() - interval '2 days' from public.finance_docs where id = (select id from ids where name = 'docA');
insert into ids select 'taskA', task_id from public.finance_docs where id = (select id from ids where name = 'docA');
set local role authenticated;
set local request.jwt.claims = '{"sub":"d6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ select public.set_finance_reviewer((select id from ids where name = 'docA'),
  'a6100000-0000-0000-0000-000000000001') $$, '국장이 추가 검토자를 지정한다');
select lives_ok($$ select public.change_task_status((select id from ids where name = 'taskA'), 'REVIEW') $$,
  'v2를 검토 요청한다');
select throws_ok($$ select public.change_task_status((select id from ids where name = 'taskA'), 'DONE') $$,
  '55000', null, '검토자가 지정됐으면 1차 검토 전에 승인할 수 없다');
select is((select review_protected from public.finance_doc_versions
  where doc_id = (select id from ids where name = 'docA') and version = 1), false, '검토 대상이 아닌 v1은 보호되지 않는다');
set local request.jwt.claims = '{"sub":"a6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.notifications where kind = 'FINANCE_REVIEW'
  and task_id = (select id from ids where name = 'taskA')), 1, '지정된 국원에게 검토 알림이 간다');
select lives_ok($$ select public.record_finance_review((select id from ids where name = 'docA'),2,'OK') $$,
  '지정된 국원이 v2 1차 검토를 완료한다');
set local request.jwt.claims = '{"sub":"d6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ select public.change_task_status((select id from ids where name = 'taskA'), 'DONE') $$,
  'v2 1차 검토 후 국장이 최종 승인한다');
select public.change_task_status((select id from ids where name = 'taskA'), 'IN_PROGRESS');
reset role;
insert into public.finance_doc_versions (doc_id, version, file_path, file_name, uploaded_by, created_at)
select id, 3,
  '00000000-0000-0000-0000-000000000001/55555555-5555-5555-5555-555555555555.xlsx', 'v3.xlsx',
  created_by, now() from public.finance_docs where id = (select id from ids where name = 'docA');
insert into storage.objects (bucket_id, name)
select 'finance-files', file_path from public.finance_doc_versions where doc_id = (select id from ids where name = 'docA');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a6100000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.deletable_finance_versions((select id from ids where name = 'docA'))),
  0, '국원은 삭제할 버전을 얻지 못한다');
set local request.jwt.claims = '{"sub":"d6100000-0000-0000-0000-000000000001","role":"authenticated"}';
select results_eq(
  $$ select v.version from public.finance_doc_versions v
     where v.id in (select public.deletable_finance_versions((select id from ids where name = 'docA'))) $$,
  $$ values (1) $$, '최신 버전과 검토에 사용한 버전은 보호한다');
-- Simulate the Storage API's metadata transaction against these synthetic objects.
set local storage.allow_delete_query = 'true';
select lives_ok(
  $$ delete from storage.objects where bucket_id = 'finance-files'
     and name = '00000000-0000-0000-0000-000000000001/33333333-3333-3333-3333-333333333333.xlsx' $$,
  '관리자의 이전 버전 저장소 삭제를 허용한다');
select is(
  (select count(*)::int from public.finance_doc_versions
   where doc_id = (select id from ids where name = 'docA') and version = 1),
  0, '저장소 삭제와 함께 버전 기록도 제거한다');

-- 1차 검토자를 담당자로 바꾸면 검토자 지정이 풀려 승인이 막히지 않는다
select public.assign_finance_doc((select id from ids where name = 'docA'), 'a6100000-0000-0000-0000-000000000001');
select public.set_finance_reviewer((select id from ids where name = 'docA'), 'a6100000-0000-0000-0000-000000000002');
select lives_ok($$ select public.assign_finance_doc((select id from ids where name = 'docA'), 'a6100000-0000-0000-0000-000000000002') $$,
  '검토자를 담당자로 바꾼다');
select is((select reviewer_id from public.finance_docs where id = (select id from ids where name = 'docA')), null,
  '담당자가 된 검토자는 검토자 지정에서 빠진다');
-- 파일을 올리지 않은 업무도 검토자가 없으면 검토 요청할 수 있다
select lives_ok($$ select public.change_task_status((select id from ids where name = 'taskS'), 'REVIEW') $$,
  '파일 없는 재무 업무도 검토 요청할 수 있다');

select lives_ok($$ select public.remove_finance_item((select id from ids where name = 'docA'),false) $$,
  '국장이 재무 문서와 연결 업무를 삭제한다');
select is((select count(*)::int from public.tasks where id = (select id from ids where name = 'taskA')),0,
  '일반 업무에서도 사라진다');

select * from finish();
rollback;
