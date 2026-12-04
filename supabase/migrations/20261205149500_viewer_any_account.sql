-- 열람자(면접관)는 학생회 구성원이 아니어도 된다(외부 면접관·지난 기수 선배 등).
-- 사이트에 한 번 로그인한 학교 계정이면 지정할 수 있고, 그 공고 지원서만 RLS로 본다.
create or replace function public.add_recruitment_viewer(p_recruitment_id uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  perform private.lock_open_recruitment(p_recruitment_id);
  select p.id into v_user from public.profiles p where lower(p.email) = lower(trim(p_email));
  if v_user is null then
    raise exception '이 학교 이메일로 로그인한 계정이 없습니다. 사이트에 한 번 로그인한 뒤 지정해 주세요.' using errcode = '22023';
  end if;
  insert into public.recruitment_viewers (recruitment_id, user_id, granted_by)
  values (p_recruitment_id, v_user, (select auth.uid()))
  on conflict do nothing;
end;
$$;
