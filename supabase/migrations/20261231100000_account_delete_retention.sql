-- 개인정보 정리: 계정 삭제, 지원서 5년 보관 뒤 파기, 전화번호 선택 입력

-- ── 1. 계정 삭제 ─────────────────────────────
-- 업무·회의록 등은 작성자 자리가 필요하므로, 로그인 계정은 지우고 profiles에는 이름 없는 줄만 남긴다.
-- 그러려면 profiles가 로그인 계정 없이도 남을 수 있어야 한다.
alter table public.profiles drop constraint profiles_id_fkey;

-- 지원서와 딸린 평가·면접·결과를 모두 지운다
create function private.delete_applications(p_ids uuid[])
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.recruitment_interview_notes where application_id = any (p_ids);
  delete from public.recruitment_interview_questions where application_id = any (p_ids);
  delete from public.recruitment_interviews where application_id = any (p_ids);
  delete from public.recruitment_results where application_id = any (p_ids);
  delete from public.recruitment_reviews where application_id = any (p_ids);
  delete from public.recruitment_answers where application_id = any (p_ids);
  delete from public.recruitment_choices where application_id = any (p_ids);
  delete from public.recruitment_applications where id = any (p_ids);
$$;
revoke execute on function private.delete_applications(uuid[]) from public, anon, authenticated;

-- 본인 또는 지금 기수 회장단이 계정을 지운다. 활동 중인 구성원은 업무 인계가 필요하므로 소속 종료가 먼저다.
create function public.delete_account(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_blank text := 'deleted-' || p_user_id || '@' || private.school_email_domain();
begin
  if (select auth.uid()) is null
    or ((select auth.uid()) is distinct from p_user_id
        and not private.is_executive(private.active_term_id())) then
    raise exception '본인이나 지금 기수 회장단만 계정을 삭제할 수 있습니다.' using errcode = '42501';
  end if;
  select p.email into v_email
  from public.profiles p join auth.users u on u.id = p.id
  where p.id = p_user_id
  for update of p;
  if not found then
    raise exception '계정을 찾을 수 없습니다.' using errcode = '22023';
  end if;
  if exists (select 1 from public.memberships where user_id = p_user_id and is_active) then
    raise exception '학생회 활동 중인 계정은 삭제할 수 없습니다. 회장단이 소속을 종료한 뒤 삭제해 주세요.' using errcode = '55000';
  end if;

  perform private.delete_applications(array(
    select id from public.recruitment_applications where user_id = p_user_id or email = v_email));
  delete from public.profile_private where user_id = p_user_id;
  delete from public.notifications where user_id = p_user_id;
  delete from public.member_notes
  where membership_id in (select id from public.memberships where user_id = p_user_id);
  delete from public.council_contacts where lower(trim(email)) = v_email;
  update public.approved_council_accounts
  set email = v_blank, student_no = null, is_active = false
  where email = v_email or activated_user_id = p_user_id;
  update public.profiles set email = v_blank, display_name = '탈퇴한 사용자' where id = p_user_id;
  delete from auth.users where id = p_user_id;
end;
$$;
revoke execute on function public.delete_account(uuid) from public, anon;
grant execute on function public.delete_account(uuid) to authenticated;

-- ── 2. 지원서 파기 ───────────────────────────
-- 결과 발표(발표하지 않았으면 접수 마감) 5년 뒤 매일 새벽 4시(한국)에 지운다
create function private.purge_expired_applications()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  select private.delete_applications(array(
    select a.id from public.recruitment_applications a
    join public.recruitments r on r.id = a.recruitment_id
    where coalesce(r.results_published_at, r.ends_at) < now() - interval '5 years'));
$$;
revoke execute on function private.purge_expired_applications() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('purge-expired-applications', '0 19 * * *', 'select private.purge_expired_applications()');

-- ── 3. 전화번호는 선택 ────────────────────────
-- 비워 둘 수 있다. 모집에 지원할 때만 필요하다.
alter table public.profile_private alter column phone drop not null;

CREATE OR REPLACE FUNCTION public.save_my_private_info(p_full_name text, p_student_no text, p_phone text, p_consent_version text)
 RETURNS profile_private
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := (select auth.uid());
  v_name text := trim(coalesce(p_full_name, ''));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_row public.profile_private%rowtype;
begin
  if v_user is null or not exists (select 1 from auth.users where id = v_user) then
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
  if v_phone <> '' and v_phone !~ '^010[0-9]{8}$' then
    raise exception '전화번호는 010으로 시작하는 11자리로 입력해 주세요.' using errcode = '22023';
  end if;
  v_phone := nullif(substr(v_phone, 1, 3) || '-' || substr(v_phone, 4, 4) || '-' || substr(v_phone, 8, 4), '--');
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
$function$
;

CREATE OR REPLACE FUNCTION public.set_member_private_info(p_user_id uuid, p_student_no text, p_phone text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if v_phone <> '' and v_phone !~ '^010[0-9]{8}$' then
    raise exception '전화번호는 010으로 시작하는 11자리로 입력해 주세요.' using errcode = '22023';
  end if;
  v_phone := nullif(substr(v_phone, 1, 3) || '-' || substr(v_phone, 4, 4) || '-' || substr(v_phone, 8, 4), '--');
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
$function$
;

CREATE OR REPLACE FUNCTION public.submit_recruitment_application(p_recruitment_id uuid, p_choices uuid[], p_answers jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := (select auth.uid());
  v_name text;
  v_student text;
  v_phone text;
  v_app uuid;
  v_q record;
  v_answer text;
begin
  if not exists (
    select 1 from public.recruitments
    where id = p_recruitment_id and status = 'PUBLISHED' and now() >= starts_at and now() < ends_at
  ) then
    raise exception '접수 중인 모집이 아닙니다.' using errcode = '55000';
  end if;
  select coalesce(nullif(trim(p.display_name), ''), split_part(p.email, '@', 1)), pp.student_no, pp.phone
    into v_name, v_student, v_phone
  from public.profiles p join public.profile_private pp on pp.user_id = p.id
  where p.id = v_user;
  if v_student is null then
    raise exception '먼저 내 정보(이름·학번)를 입력해 주세요.' using errcode = '55000';
  end if;
  if v_phone is null then
    raise exception '지원하려면 내 계정에서 전화번호를 먼저 입력해 주세요.' using errcode = '55000';
  end if;
  if coalesce(cardinality(p_choices), 0) not between 1 and 2
    or (cardinality(p_choices) = 2 and p_choices[1] = p_choices[2])
    or exists (
      select 1 from unnest(p_choices) c(id)
      where not exists (select 1 from public.recruitment_departments d where d.id = c.id and d.recruitment_id = p_recruitment_id)
    ) then
    raise exception '1지망을 고르고, 2지망은 1지망과 다른 국으로 골라 주세요.' using errcode = '22023';
  end if;
  for v_q in select * from public.recruitment_questions where recruitment_id = p_recruitment_id loop
    v_answer := trim(coalesce(p_answers ->> v_q.id::text, ''));
    if v_q.required and v_answer = '' then
      raise exception '"%"에 답해 주세요.', v_q.label using errcode = '22023';
    end if;
    if v_q.kind = 'SINGLE' and v_answer <> '' and not (v_answer = any (v_q.options)) then
      raise exception '"%"의 선택지에서 골라 주세요.', v_q.label using errcode = '22023';
    end if;
    if v_q.kind = 'MULTI' and v_answer <> '' and exists (
      select 1 from unnest(string_to_array(v_answer, chr(10))) a where not (a = any (v_q.options))
    ) then
      raise exception '"%"의 선택지에서 골라 주세요.', v_q.label using errcode = '22023';
    end if;
    if v_q.kind not in ('SINGLE', 'MULTI') and length(v_answer) > v_q.max_length then
      raise exception '"%"은(는) %자까지 쓸 수 있습니다.', v_q.label, v_q.max_length using errcode = '22023';
    end if;
    if v_q.kind = 'LINK' and v_answer <> '' and v_answer !~ '^https?://' then
      raise exception '"%"에는 http:// 또는 https://로 시작하는 주소를 넣어 주세요.', v_q.label using errcode = '22023';
    end if;
  end loop;

  insert into public.recruitment_applications (recruitment_id, user_id, name, student_no, phone)
  values (p_recruitment_id, v_user, v_name, v_student, v_phone)
  on conflict (recruitment_id, user_id) do update
    set status = 'SUBMITTED', name = excluded.name, student_no = excluded.student_no, phone = excluded.phone
  returning id into v_app;

  delete from public.recruitment_choices where application_id = v_app;
  insert into public.recruitment_choices (application_id, recruitment_id, priority, department_id)
  select v_app, p_recruitment_id, o.n, o.id from unnest(p_choices) with ordinality o(id, n);

  delete from public.recruitment_answers where application_id = v_app;
  insert into public.recruitment_answers (application_id, recruitment_id, question_id, question_label, answer)
  select v_app, p_recruitment_id, q.id, q.label, trim(coalesce(p_answers ->> q.id::text, ''))
  from public.recruitment_questions q where q.recruitment_id = p_recruitment_id;
  return v_app;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.sync_added_applications(p_user_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  update public.recruitment_applications a
  set name = coalesce(nullif(trim(p.display_name), ''), a.name),
      student_no = pp.student_no,
      phone = coalesce(pp.phone, a.phone),
      updated_at = now()
  from public.profile_private pp
  join public.profiles p on p.id = pp.user_id
  where pp.user_id = p_user_id and a.user_id = p_user_id and a.follows_login_info
    and (a.name, a.student_no, a.phone) is distinct from (coalesce(nullif(trim(p.display_name), ''), a.name), pp.student_no, coalesce(pp.phone, a.phone));
$function$
;
