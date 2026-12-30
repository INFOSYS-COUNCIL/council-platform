-- 모집 종료: 결과 공개 뒤 회장단이 모집을 완전히 마감한다. 종료하면 고칠 수 없고, 되돌리면 결과 공개로 돌아간다.
alter table public.recruitments add column ended_at timestamptz;
grant select (ended_at) on public.recruitments to anon, authenticated;

-- 공고를 고치는 모든 함수가 이 잠금을 거치므로 여기서 한 번만 막는다
create or replace function private.lock_open_recruitment(p_id uuid)
returns public.recruitments
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.recruitments%rowtype;
begin
  perform private.require_recruitment_manager();
  select * into v from public.recruitments where id = p_id for update;
  if not found then
    raise exception '모집 공고를 찾지 못했습니다.' using errcode = '22023';
  end if;
  if v.status = 'CANCELED' then
    raise exception '취소된 공고는 고칠 수 없습니다.' using errcode = '55000';
  end if;
  if v.ended_at is not null then
    raise exception '종료한 모집은 고칠 수 없습니다. 먼저 종료를 되돌려 주세요.' using errcode = '55000';
  end if;
  return v;
end;
$$;

create function public.set_recruitment_ended(p_id uuid, p_ended boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.require_recruitment_manager();
  update public.recruitments
  set ended_at = case when p_ended then now() end
  where id = p_id and status = 'PUBLISHED' and results_published_at <= now()
    and (ended_at is null) = p_ended;
  if not found then
    raise exception '결과를 공개한 모집만 종료하거나 되돌릴 수 있습니다. 새로고침해 주세요.' using errcode = '55000';
  end if;
end;
$$;
revoke execute on function public.set_recruitment_ended(uuid, boolean) from public, anon;
grant execute on function public.set_recruitment_ended(uuid, boolean) to authenticated;

-- 지원서 메모는 위 잠금을 거치지 않으므로 따로 막는다
create or replace function public.add_recruitment_review(p_application_id uuid, p_body text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not private.can_view_application(p_application_id) then
    raise exception '이 지원서에 메모를 남길 권한이 없습니다.' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.recruitment_applications a
    join public.recruitments r on r.id = a.recruitment_id
    where a.id = p_application_id and r.ended_at is not null
  ) then
    raise exception '종료한 모집에는 메모를 남길 수 없습니다.' using errcode = '55000';
  end if;
  begin
    insert into public.recruitment_reviews (application_id, author_id, body)
    values (p_application_id, (select auth.uid()), trim(p_body))
    returning id into v_id;
  exception when check_violation then
    raise exception '메모는 1~2000자로 입력해 주세요.' using errcode = '23514';
  end;
  return v_id;
end;
$$;
