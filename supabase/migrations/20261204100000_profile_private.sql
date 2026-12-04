-- 로그인 정보(사용 피드백): 처음 로그인할 때 이름·학번·전화번호를 직접 넣고 개인정보 수집에 동의한다.
--   이름은 화면에 보이는 profiles.display_name으로도 쓴다(학생회 구성원끼리 서로 본다).
--   학번·전화번호는 이 표에만 둔다. 볼 수 있는 사람: 본인, 진행 중인 기수의 회장단.
--   쓰기는 본인만 save_my_private_info로 한다. 사람(profiles)이 지워지면 함께 지워진다.

create table public.profile_private (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  student_no text not null,
  phone text not null,
  consent_version text not null,
  consented_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profile_private_student_no check (student_no ~ '^[0-9]{10}$'),
  constraint profile_private_phone check (phone ~ '^010-[0-9]{4}-[0-9]{4}$')
);

create trigger profile_private_set_updated_at
  before update on public.profile_private
  for each row execute function private.set_updated_at();

alter table public.profile_private enable row level security;
grant select on public.profile_private to authenticated;
grant all on public.profile_private to service_role;

create policy "profile private: self or current executives"
  on public.profile_private for select
  to authenticated
  using (user_id = (select auth.uid()) or private.is_executive(private.active_term_id()));

-- 본인 정보 저장. 전화번호는 숫자만 남겨 010-0000-0000으로 맞춘다. 동의하지 않으면 저장하지 않는다
create function public.save_my_private_info(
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

revoke execute on function public.save_my_private_info(text, text, text, text) from public, anon;
grant execute on function public.save_my_private_info(text, text, text, text) to authenticated;
