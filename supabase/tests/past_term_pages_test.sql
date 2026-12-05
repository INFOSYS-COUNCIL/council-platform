-- 지난 기수 페이지는 지금 기수 국장·회장단만 읽고, 고치지는 못한다. 가짜 계정만 쓰고 rollback한다.
begin;
select plan(5);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('d9930000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.pp.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('c9930000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.pp.m@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role, department_id)
values
  ('00000000-0000-0000-0000-000000000001', 'd9930000-0000-0000-0000-000000000001', 'DIRECTOR',
    (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '사무국')),
  ('00000000-0000-0000-0000-000000000001', 'c9930000-0000-0000-0000-000000000001', 'MEMBER',
    (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '사무국'));
-- 끝난 기수(seed의 2025 기수)의 페이지 하나와 가이드라인 하나
insert into public.meeting_minutes (id, term_id, kind, title, meeting_at, created_by, author_id, is_council_guide)
values
  ('a9930000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'PAGE', '가짜 지난 페이지', now(),
    'c9930000-0000-0000-0000-000000000001', 'c9930000-0000-0000-0000-000000000001', false),
  ('a9930000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'PAGE', '가짜 지난 가이드', now(),
    'c9930000-0000-0000-0000-000000000001', 'c9930000-0000-0000-0000-000000000001', true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"d9930000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.meeting_minutes where id = 'a9930000-0000-0000-0000-000000000001'), 1,
  '지금 기수 국장은 / 지난 기수 페이지를 / 읽는다');
select is((select count(*)::int from public.meeting_minutes where id = 'a9930000-0000-0000-0000-000000000002'), 0,
  '지난 기수 가이드라인은 / 넓히지 / 않는다');
select ok(not private.can_edit_meeting('a9930000-0000-0000-0000-000000000001'),
  '지난 기수 페이지는 / 고칠 수 / 없다');

set local request.jwt.claims = '{"sub":"c9930000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.meeting_minutes where id = 'a9930000-0000-0000-0000-000000000001'), 0,
  '국원은 / 지난 기수 페이지를 / 못 본다(자기가 만든 것이어도)');

reset role;
select ok((select status = 'CLOSED' from public.terms where id = '00000000-0000-0000-0000-000000000002'),
  '테스트 전제: / 2025 기수는 / 끝난 기수');

select * from finish();
rollback;
