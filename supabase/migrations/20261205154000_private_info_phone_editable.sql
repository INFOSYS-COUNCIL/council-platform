-- 내 정보 잠금 조정(사용 피드백): 처음 입력한 뒤 이름·학번은 본인이 못 바꾸고, 전화번호만 본인이 고친다.

create or replace function public.save_my_private_info(
  p_full_name text,
  p_student_no text,
  p_phone text,
  p_consent_version text
)
returns public.profile_private
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_name text := trim(coalesce(p_full_name, ''));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_row public.profile_private%rowtype;
begin
  if v_user is null or not exists (select 1 from public.profiles where id = v_user) then
    raise exception '로그인한 뒤 입력해 주세요.' using errcode = '42501';
  end if;
  if coalesce(trim(p_consent_version), '') = '' then
    raise exception '개인정보 수집·이용에 동의해 주세요.' using errcode = '22023';
  end if;
  if length(v_name) not between 1 and 30 then
    raise exception '이름은 1~30자로 입력해 주세요.' using errcode = '22023';
  end if;
  if coalesce(trim(p_student_no), '') !~ '^[0-9]{10}$' then
    raise exception '학번은 숫자 10자리로 입력해 주세요.' using errcode = '22023';
  end if;
  if v_phone !~ '^010[0-9]{8}$' then
    raise exception '전화번호는 010으로 시작하는 11자리로 입력해 주세요.' using errcode = '22023';
  end if;
  v_phone := substr(v_phone, 1, 3) || '-' || substr(v_phone, 4, 4) || '-' || substr(v_phone, 8, 4);
  -- 처음 넣은 이름·학번은 본인이 바꿀 수 없다(회장단에 요청). 전화번호는 본인이 고친다
  if exists (
    select 1 from public.profile_private pp
    join public.profiles p on p.id = pp.user_id
    where pp.user_id = v_user and (pp.student_no <> trim(p_student_no) or coalesce(p.display_name, '') <> v_name)
  ) then
    raise exception '이름·학번은 처음 입력한 뒤에는 바꿀 수 없습니다. 회장단에 요청해 주세요.' using errcode = '42501';
  end if;

  update public.profiles set display_name = v_name where id = v_user;
  insert into public.profile_private (user_id, student_no, phone, consent_version)
  values (v_user, trim(p_student_no), v_phone, trim(p_consent_version))
  on conflict (user_id) do update
    set student_no = excluded.student_no,
        phone = excluded.phone,
        consent_version = excluded.consent_version,
        consented_at = case
          when public.profile_private.consent_version = excluded.consent_version then public.profile_private.consented_at
          else now()
        end
  returning * into v_row;
  return v_row;
end;
$$;
