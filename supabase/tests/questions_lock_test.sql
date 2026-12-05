-- 지원서 질문은 공고가 작성 중일 때만 고친다. 가짜 계정만 쓰고 rollback한다.
begin;
select plan(5);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values ('e1180000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.ql.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role)
values ('00000000-0000-0000-0000-000000000001', 'e1180000-0000-0000-0000-000000000001', 'EXECUTIVE');

create temp table ids (k text primary key, id uuid) on commit drop;
grant all on ids to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"e1180000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids values ('r', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 잠금 모집', '', now() - interval '1 day', now() + interval '1 day'));
select public.save_recruitment_department((select id from ids where k = 'r'), null, '가짜국', '', 1);
insert into ids select 'q', public.save_recruitment_question((select id from ids where k = 'r'), null, '가짜 질문', '', 'LONG', true, 100, null);

select lives_ok($$ select public.save_recruitment_question((select id from ids where k = 'r'), (select id from ids where k = 'q'),
  '가짜 질문 고침', '첫 줄' || chr(10) || '둘째 줄', 'LONG', true, 100, null) $$,
  '작성 중에는 / 질문을 / 고친다');

select public.set_recruitment_status((select id from ids where k = 'r'), 'publish');

select throws_ok($$ select public.save_recruitment_question((select id from ids where k = 'r'), (select id from ids where k = 'q'),
  '게시 뒤 고침', '', 'LONG', true, 100, null) $$,
  '55000', '게시한 공고의 지원서 질문은 고칠 수 없습니다.', '게시한 뒤에는 / 질문을 / 고칠 수 없다');
select throws_ok($$ select public.save_recruitment_question((select id from ids where k = 'r'), null,
  '게시 뒤 추가', '', 'LONG', true, 100, null) $$,
  '55000', null, '게시한 뒤에는 / 질문을 / 더할 수 없다');
select throws_ok($$ select public.delete_recruitment_question((select id from ids where k = 'q')) $$,
  '55000', null, '게시한 뒤에는 / 질문을 / 지울 수 없다');
select is(
  (select label from public.recruitment_questions where id = (select id from ids where k = 'q')),
  '가짜 질문 고침', '게시 전에 고친 내용이 / 그대로 / 남는다');

select * from finish();
rollback;
