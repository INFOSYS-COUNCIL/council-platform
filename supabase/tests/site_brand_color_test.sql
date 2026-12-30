begin;
select no_plan();
insert into auth.users (id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values
 ('eb870000-0000-0000-0000-000000000001','authenticated','authenticated','test.brand.exec@hanyang.ac.kr',now(),'{"provider":"google"}','{}'),
 ('db870000-0000-0000-0000-000000000001','authenticated','authenticated','test.brand.director@hanyang.ac.kr',now(),'{"provider":"google"}','{}'),
 ('ab870000-0000-0000-0000-000000000001','authenticated','authenticated','test.brand.member@hanyang.ac.kr',now(),'{"provider":"google"}','{}'),
 ('bb870000-0000-0000-0000-000000000001','authenticated','authenticated','test.brand.student@hanyang.ac.kr',now(),'{"provider":"google"}','{}');
insert into public.memberships(term_id,user_id,role,department_id)
select '00000000-0000-0000-0000-000000000001',u.id,u.role::public.member_role,d.id from (values
 ('eb870000-0000-0000-0000-000000000001'::uuid,'EXECUTIVE',null),
 ('db870000-0000-0000-0000-000000000001'::uuid,'DIRECTOR','재무국'),
 ('ab870000-0000-0000-0000-000000000001'::uuid,'MEMBER','재무국')
) u(id,role,dept) left join public.departments d on d.term_id='00000000-0000-0000-0000-000000000001' and d.name=u.dept;
set local role anon;
select ok((select brand_color ~ '^#[0-9a-f]{6}$' from public.site_settings),'비로그인 사용자도 공개 색상을 읽는다');
select throws_ok($$select public.set_site_brand_color('#123456')$$,'42501',null,'비로그인 사용자는 색상을 변경하지 못한다');
reset role;
set local role authenticated;
set local request.jwt.claims='{"sub":"db870000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.set_site_brand_color('#123456')$$,'42501',null,'국장은 색상을 변경하지 못한다');
set local request.jwt.claims='{"sub":"ab870000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.set_site_brand_color('#123456')$$,'42501',null,'국원은 색상을 변경하지 못한다');
set local request.jwt.claims='{"sub":"bb870000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.set_site_brand_color('#123456')$$,'42501',null,'학생은 색상을 변경하지 못한다');
set local request.jwt.claims='{"sub":"eb870000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((public.set_site_brand_color(' #ABCDEF ')).brand_color,'#abcdef','회장단은 정규화한 HEX를 저장한다');
select throws_ok($$select public.set_site_brand_color('red')$$,'22023',null,'색상 이름은 거부한다');
select throws_ok($$select public.set_site_brand_color('#fff')$$,'22023',null,'짧은 HEX는 거부한다');
select throws_ok($$select public.set_site_brand_color(null)$$,'22023',null,'빈 색상은 거부한다');
select throws_ok($$select public.set_site_brand_color('#123456; background:red')$$,'22023',null,'CSS 삽입은 거부한다');
select is((select (s.background_color,s.sidebar_color)::text from public.set_site_brand_color('#abcdef',' #FFEEDD ','#ddeeff') s),'(#ffeedd,#ddeeff)','회장단은 본문·메뉴 배경색을 저장한다');
select throws_ok($$select public.set_site_brand_color('#abcdef','red')$$,'22023',null,'잘못된 배경색은 거부한다');
select throws_ok($$select public.set_site_brand_color('#abcdef',null,'#fff')$$,'22023',null,'잘못된 메뉴 배경색은 거부한다');
select is((select coalesce(s.background_color,s.sidebar_color) from public.set_site_brand_color('#abcdef') s),null,'배경색을 비우면 기본 배경으로 돌아간다');
select throws_ok($$update public.site_settings set brand_color='#000000'$$,'42501',null,'회장단도 테이블에 직접 쓰지 못한다');
reset role;
set local role anon;
select is((select brand_color from public.site_settings),'#abcdef','다른 사용자에게도 저장된 색상이 공개된다');
select * from finish();
rollback;
