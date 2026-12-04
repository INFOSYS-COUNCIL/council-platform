-- 학번·전화번호 잠금(사용 피드백): 처음 입력한 뒤에는 본인이 고칠 수 없고, 지금 기수 회장단만 고친다.
--   회장단이 고치면 지금 기수 가입 승인 명단의 학번도 같이 고친다(구성원 화면의 학번이 거기서 나온다).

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
  -- 처음 넣은 학번·전화번호는 본인이 바꿀 수 없다(이름·동의만 다시 저장된다)
  if exists (
    select 1 from public.profile_private
    where user_id = v_user and (student_no <> trim(p_student_no) or phone <> v_phone)
  ) then
    raise exception '학번·전화번호는 처음 입력한 뒤에는 바꿀 수 없습니다. 회장단에 요청해 주세요.' using errcode = '42501';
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

create function public.set_member_private_info(p_user_id uuid, p_student_no text, p_phone text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_student text := trim(coalesce(p_student_no, ''));
begin
  if not private.is_executive(private.active_term_id()) then
    raise exception '지금 기수 회장단만 학번·전화번호를 고칠 수 있습니다.' using errcode = '42501';
  end if;
  if v_student !~ '^[0-9]{10}$' then
    raise exception '학번은 숫자 10자리로 입력해 주세요.' using errcode = '22023';
  end if;
  if v_phone !~ '^010[0-9]{8}$' then
    raise exception '전화번호는 010으로 시작하는 11자리로 입력해 주세요.' using errcode = '22023';
  end if;
  v_phone := substr(v_phone, 1, 3) || '-' || substr(v_phone, 4, 4) || '-' || substr(v_phone, 8, 4);
  update public.profile_private set student_no = v_student, phone = v_phone where user_id = p_user_id;
  if not found then
    raise exception '아직 정보를 입력하지 않은 사람입니다.' using errcode = '22023';
  end if;
  begin
    update public.approved_council_accounts set student_no = v_student
    where term_id = private.active_term_id() and activated_user_id = p_user_id;
  exception when unique_violation then
    raise exception '같은 학번이 이번 기수 명단에 이미 있습니다.' using errcode = '23505';
  end;
end;
$$;

revoke execute on function public.set_member_private_info(uuid, text, text) from public, anon;
grant execute on function public.set_member_private_info(uuid, text, text) to authenticated;
