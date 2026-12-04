-- 기수 넘기기(사용 피드백): 기간 없이, 현재 회장단 전원이 동의하면 버튼으로 다음 기수로 넘어간다.
--   1. 회장단이 다음 기수(DRAFT)를 준비하고 차기 회장단 이메일을 등록한다(한 명 이상이어야 넘길 수 있다)
--   2. 현재 기수의 활동 중인 회장단 전원이 동의한다. 차기 회장단 명단이 바뀌면 받은 동의는 모두 지운다
--   3. 회장단 누구나 넘긴다: 이전 기수 CLOSED·새 기수 ACTIVE, 처리 안 된 건의를 새 기수로 옮기고,
--      이미 가입한 차기 회장단은 바로 소속을 만들고, "제 N대" 번호를 새 기수 번호로 바꾸고, 이력을 남긴다
-- 닫힌 기수의 기록은 지우지 않는다(지금 규칙상 닫힌 기수는 아무도 고치지 못한다).

alter table public.terms
  add column generation integer,
  add constraint terms_generation_range check (generation between 1 and 999);
create unique index terms_generation_key on public.terms (generation) where generation is not null;

-- 지금 진행 중인 기수에 사이트 설정의 "제 N대" 번호를 붙인다
update public.terms
  set generation = (select council_generation from public.site_settings where id)
where status = 'ACTIVE';

-- 동의: 다음 기수(DRAFT)에 대해 현재 회장단 한 사람당 한 줄
create table public.term_transition_approvals (
  term_id uuid not null references public.terms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  approved_at timestamptz not null default now(),
  primary key (term_id, user_id)
);

-- 넘긴 이력
create table public.term_transitions (
  id uuid primary key default gen_random_uuid(),
  from_term_id uuid not null references public.terms (id) on delete restrict,
  to_term_id uuid not null references public.terms (id) on delete restrict,
  from_generation integer,
  to_generation integer,
  moved_suggestions integer not null,
  transitioned_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.term_transition_approvals enable row level security;
alter table public.term_transitions enable row level security;
grant select on public.term_transition_approvals, public.term_transitions to authenticated;
grant all on public.term_transition_approvals, public.term_transitions to service_role;

create policy "term transition approvals: current executives"
  on public.term_transition_approvals for select
  to authenticated
  using (private.is_executive(private.active_term_id()));

create policy "term transitions: current executives"
  on public.term_transitions for select
  to authenticated
  using (private.is_executive(private.active_term_id()));

-- 현재 회장단인지 확인하고, 준비 중인 다음 기수(없으면 null)를 돌려준다
create function private.require_current_executive()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_executive(private.active_term_id()) then
    raise exception '현재 기수 회장단만 할 수 있습니다.' using errcode = '42501';
  end if;
end;
$$;

create function private.next_term_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.terms where status = 'DRAFT' order by created_at desc limit 1
$$;

revoke all on function private.require_current_executive(), private.next_term_id() from public;

-- 1. 다음 기수 준비. 이미 준비 중이면 그 기수를 돌려준다
create function public.prepare_next_term(p_name text, p_generation integer default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid := private.next_term_id();
  v_generation integer;
begin
  perform private.require_current_executive();
  if v_id is not null then
    return v_id;
  end if;
  select coalesce(p_generation, t.generation + 1) into v_generation
  from public.terms t where t.id = private.active_term_id();
  begin
    insert into public.terms (name, status, generation)
    values (trim(p_name), 'DRAFT', v_generation)
    returning id into v_id;
  exception
    when unique_violation then
      raise exception '같은 이름이나 기수 번호의 기수가 이미 있습니다.' using errcode = '23505';
    when check_violation then
      raise exception '기수 이름과 번호(1~999)를 확인해 주세요.' using errcode = '23514';
  end;
  return v_id;
end;
$$;

-- 준비를 그만둔다. 불러온 부서·양식 등이 있으면 지우지 않고 막는다
create function public.cancel_next_term()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid := private.next_term_id();
begin
  perform private.require_current_executive();
  if v_id is null then
    raise exception '준비 중인 다음 기수가 없습니다.' using errcode = '55000';
  end if;
  delete from public.term_transition_approvals where term_id = v_id;
  delete from public.memberships where term_id = v_id;
  delete from public.approved_council_accounts where term_id = v_id;
  begin
    delete from public.terms where id = v_id;
  exception when foreign_key_violation then
    raise exception '다음 기수에 이미 불러온 기록이 있어 취소할 수 없습니다.' using errcode = '55000';
  end;
end;
$$;

-- 2. 차기 회장단 등록·빼기. 명단이 바뀌면 받은 동의를 모두 지운다
create function public.add_next_executive(p_email text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_term uuid := private.next_term_id();
  v_email text := lower(trim(p_email));
  v_id uuid;
begin
  perform private.require_current_executive();
  if v_term is null then
    raise exception '먼저 다음 기수를 준비해 주세요.' using errcode = '55000';
  end if;
  if not private.is_school_email(v_email) then
    raise exception '학교 이메일(@hanyang.ac.kr)을 입력해 주세요.' using errcode = '22023';
  end if;
  if exists (select 1 from public.approved_council_accounts where term_id = v_term and email = v_email) then
    raise exception '이미 등록한 이메일입니다.' using errcode = '23505';
  end if;
  insert into public.approved_council_accounts (term_id, email, role, registered_by)
  values (v_term, v_email, 'EXECUTIVE', (select auth.uid()))
  returning id into v_id;
  delete from public.term_transition_approvals where term_id = v_term;
  return v_id;
end;
$$;

create function public.remove_next_executive(p_account_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_term uuid := private.next_term_id();
begin
  perform private.require_current_executive();
  if v_term is null or not exists (
    select 1 from public.approved_council_accounts where id = p_account_id and term_id = v_term
  ) then
    raise exception '차기 회장단 명단에 없습니다.' using errcode = '42501';
  end if;
  delete from public.memberships where term_id = v_term and approved_account_id = p_account_id;
  delete from public.approved_council_accounts where id = p_account_id;
  delete from public.term_transition_approvals where term_id = v_term;
end;
$$;

-- 3. 동의·동의 취소(현재 회장단 본인)
create function public.set_term_transition_approval(p_approve boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_term uuid := private.next_term_id();
begin
  perform private.require_current_executive();
  if v_term is null then
    raise exception '준비 중인 다음 기수가 없습니다.' using errcode = '55000';
  end if;
  if p_approve then
    if not exists (select 1 from public.approved_council_accounts where term_id = v_term and role = 'EXECUTIVE' and is_active) then
      raise exception '차기 회장단을 한 명 이상 등록한 뒤 동의할 수 있습니다.' using errcode = '55000';
    end if;
    insert into public.term_transition_approvals (term_id, user_id)
    values (v_term, (select auth.uid()))
    on conflict do nothing;
  else
    delete from public.term_transition_approvals where term_id = v_term and user_id = (select auth.uid());
  end if;
end;
$$;

-- 미리보기: 현재·다음 기수, 차기 회장단, 동의 현황, 넘기면 옮겨지거나 닫히는 것
create function public.term_transition_preview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_active public.terms%rowtype;
  v_next public.terms%rowtype;
begin
  perform private.require_current_executive();
  select * into v_active from public.terms where id = private.active_term_id();
  select * into v_next from public.terms where id = private.next_term_id();
  return jsonb_build_object(
    'active', jsonb_build_object('id', v_active.id, 'name', v_active.name, 'generation', v_active.generation, 'starts_on', v_active.starts_on),
    'next', case when v_next.id is null then null else jsonb_build_object('id', v_next.id, 'name', v_next.name, 'generation', v_next.generation) end,
    'next_executives', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'email', a.email, 'joined', a.activated_user_id is not null or p.id is not null,
        'name', p.display_name) order by a.created_at)
      from public.approved_council_accounts a
      left join public.profiles p on p.email = a.email
      where a.term_id = v_next.id and a.role = 'EXECUTIVE' and a.is_active), '[]'::jsonb),
    'approvals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'name', coalesce(p.display_name, p.email),
        'approved', ap.user_id is not null) order by p.display_name)
      from public.memberships m
      join public.profiles p on p.id = m.user_id
      left join public.term_transition_approvals ap on ap.term_id = v_next.id and ap.user_id = m.user_id
      where m.term_id = v_active.id and m.role = 'EXECUTIVE' and m.is_active), '[]'::jsonb),
    'open_suggestions', (select count(*) from public.suggestions where term_id = v_active.id and status in ('RECEIVED', 'IN_REVIEW')),
    'open_tasks', (select count(*) from public.tasks where term_id = v_active.id and status <> 'DONE' and archived_at is null),
    'upcoming_schedules', (
      select count(*) from public.schedules
      where term_id = v_active.id
        and coalesce(end_date, (ends_at at time zone 'Asia/Seoul')::date) >= (now() at time zone 'Asia/Seoul')::date),
    'members', (select count(*) from public.memberships where term_id = v_active.id and is_active)
  );
end;
$$;

-- 4. 넘기기
create function public.transition_term(p_confirm_name text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_from public.terms%rowtype;
  v_to public.terms%rowtype;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_moved integer;
begin
  perform private.require_current_executive();
  -- 동시에 두 번 누르는 것을 막는다
  select * into v_from from public.terms where id = private.active_term_id() for update;
  select * into v_to from public.terms where id = private.next_term_id() for update;
  if v_to.id is null then
    raise exception '준비 중인 다음 기수가 없습니다.' using errcode = '55000';
  end if;
  if trim(coalesce(p_confirm_name, '')) <> v_to.name then
    raise exception '확인을 위해 다음 기수 이름을 정확히 입력해 주세요.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.approved_council_accounts where term_id = v_to.id and role = 'EXECUTIVE' and is_active) then
    raise exception '차기 회장단을 한 명 이상 등록해야 넘길 수 있습니다.' using errcode = '55000';
  end if;
  if exists (
    select 1 from public.memberships m
    where m.term_id = v_from.id and m.role = 'EXECUTIVE' and m.is_active
      and not exists (select 1 from public.term_transition_approvals ap where ap.term_id = v_to.id and ap.user_id = m.user_id)
  ) then
    raise exception '현재 회장단 전원이 동의해야 넘길 수 있습니다.' using errcode = '55000';
  end if;

  -- 처리 안 된 건의를 새 기수로. 담당 국은 같은 이름의 국으로 다시 잇고(없으면 비움), 담당자는 비운다
  update public.suggestions s
    set term_id = v_to.id,
        assigned_department_id = (
          select nd.id from public.departments od
          join public.departments nd on nd.term_id = v_to.id and nd.name = od.name
          where od.id = s.assigned_department_id),
        assigned_user_id = null
  where s.term_id = v_from.id and s.status in ('RECEIVED', 'IN_REVIEW');
  get diagnostics v_moved = row_count;

  update public.terms set status = 'CLOSED', ends_on = greatest(v_today, coalesce(starts_on, v_today)) where id = v_from.id;
  update public.terms set status = 'ACTIVE', starts_on = v_today where id = v_to.id;

  -- 이미 가입한 사람의 차기 승인은 바로 소속으로 만든다(아직 가입 전이면 처음 로그인할 때 만들어진다)
  with activated as (
    update public.approved_council_accounts a
      set activated_user_id = p.id, activated_at = now()
    from public.profiles p
    where a.term_id = v_to.id and a.is_active and a.activated_user_id is null and p.email = a.email
    returning a.*
  )
  insert into public.memberships (term_id, user_id, role, department_id, position_id, approved_account_id)
  select term_id, activated_user_id, role, department_id, position_id, id from activated
  on conflict do nothing;

  update public.site_settings set council_generation = v_to.generation where id and v_to.generation is not null;
  insert into public.term_transitions (from_term_id, to_term_id, from_generation, to_generation, moved_suggestions, transitioned_by)
  values (v_from.id, v_to.id, v_from.generation, v_to.generation, v_moved, (select auth.uid()));
  delete from public.term_transition_approvals where term_id = v_to.id;
  return v_to.id;
end;
$$;

-- "제 N대" 번호를 고치면 진행 중인 기수 번호도 함께 맞춘다. 나머지는 20261112100000과 같다
create or replace function public.set_council_generation(p_generation integer)
returns public.site_settings
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row public.site_settings%rowtype;
begin
  if not private.is_executive(private.active_term_id()) then
    raise exception '회장단만 학생회 기수를 바꿀 수 있습니다.' using errcode = '42501';
  end if;
  begin
    update public.site_settings
      set council_generation = p_generation
    where id
    returning * into v_row;
    update public.terms set generation = p_generation where id = private.active_term_id();
  exception
    when check_violation then
      raise exception '기수는 1~999 사이의 숫자로 입력해 주세요.' using errcode = '23514';
    when unique_violation then
      raise exception '다른 기수가 이미 쓰는 번호입니다.' using errcode = '23505';
  end;
  return v_row;
end;
$$;

revoke execute on function
  public.prepare_next_term(text, integer),
  public.cancel_next_term(),
  public.add_next_executive(text),
  public.remove_next_executive(uuid),
  public.set_term_transition_approval(boolean),
  public.term_transition_preview(),
  public.transition_term(text)
from public, anon;
grant execute on function
  public.prepare_next_term(text, integer),
  public.cancel_next_term(),
  public.add_next_executive(text),
  public.remove_next_executive(uuid),
  public.set_term_transition_approval(boolean),
  public.term_transition_preview(),
  public.transition_term(text)
to authenticated;
