-- 화면에서 '건의'를 '문의'로 바꾸면서 DB 함수의 안내 문구도 맞춘다. 표·함수 이름과 권한은 그대로다.
do $$
declare
  f oid;
begin
  for f in
    select p.oid from pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.prokind = 'f' and p.prosrc like '%건의%'
  loop
    execute replace(pg_get_functiondef(f), '건의', '문의');
  end loop;
end;
$$;
