-- 일정 분류(사용 피드백): 학생회 전체·회장단·국장단·국별. 화면에서 분류별로 골라 보고, 볼 권한이 있는 것만 보인다.
--   COUNCIL: 그 기수 구성원 모두(지금까지의 일정은 모두 이것). 만들기는 국장 이상
--   EXECUTIVE: 회장단만. 만들기도 회장단만
--   DIRECTOR: 국장들과 회장단(국장단). 만들기도 같다
--   DEPARTMENT: 그 국 구성원과 회장단. 만들기는 그 국 국장과 회장단
-- 행사 일정(event_id)은 지금처럼 행사 열람 범위를 따르고 분류는 COUNCIL로 둔다.

alter table public.schedules
  add column audience text not null default 'COUNCIL',
  add column department_id uuid,
  add constraint schedules_audience_check check (audience in ('COUNCIL', 'EXECUTIVE', 'DIRECTOR', 'DEPARTMENT')),
  add constraint schedules_audience_department check ((audience = 'DEPARTMENT') = (department_id is not null)),
  add constraint schedules_event_audience check (event_id is null or audience = 'COUNCIL'),
  -- 국을 지울 때 일정이 함께 사라지지 않게 막는다(다른 기록과 같다)
  add constraint schedules_department foreign key (term_id, department_id)
    references public.departments (term_id, id) on delete restrict;

create index schedules_department_id on public.schedules (term_id, department_id) where department_id is not null;

create function private.can_view_schedule(p_term_id uuid, p_event_id uuid, p_audience text, p_department_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_event_id is not null then private.can_view_event(p_event_id)
    else exists (
      select 1 from private.current_membership(p_term_id) cm
      where p_audience = 'COUNCIL'
         or cm.role = 'EXECUTIVE'
         or (p_audience = 'DIRECTOR' and cm.role = 'DIRECTOR')
         or (p_audience = 'DEPARTMENT' and cm.department_id = p_department_id)
    )
  end
$$;

-- 이 분류로 일정을 만들거나 옮길 수 있는지(행사 일정 제외)
create function private.require_schedule_audience(p_term_id uuid, p_audience text, p_department_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role public.member_role;
  v_department uuid;
begin
  select cm.role, cm.department_id into v_role, v_department from private.current_membership(p_term_id) cm;
  if v_role is null or v_role = 'MEMBER' then
    raise exception '국장과 회장단만 기수 일정을 만들 수 있습니다.' using errcode = '42501';
  end if;
  if p_audience = 'EXECUTIVE' and v_role <> 'EXECUTIVE' then
    raise exception '회장단 일정은 회장단만 만들 수 있습니다.' using errcode = '42501';
  end if;
  if p_audience = 'DEPARTMENT' then
    if v_role <> 'EXECUTIVE' and v_department is distinct from p_department_id then
      raise exception '다른 국의 일정은 만들 수 없습니다.' using errcode = '42501';
    end if;
    if not exists (
      select 1 from public.departments d where d.id = p_department_id and d.term_id = p_term_id and d.is_active
    ) then
      raise exception '사용 중인 부서가 아닙니다.' using errcode = '22023';
    end if;
  end if;
end;
$$;

revoke all on function
  private.can_view_schedule(uuid, uuid, text, uuid),
  private.require_schedule_audience(uuid, text, uuid)
from public;
grant execute on function private.can_view_schedule(uuid, uuid, text, uuid) to authenticated, service_role;

drop policy "schedules: term members or event viewers" on public.schedules;
create policy "schedules: audience or event viewers"
  on public.schedules for select
  to authenticated
  using (private.can_view_schedule(term_id, event_id, audience, department_id));

-- 만들기: 분류 인자를 더한다(없으면 학생회 전체). 나머지는 20261110100000과 같다
drop function public.create_schedule(uuid, uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text);

create function public.create_schedule(
  p_term_id uuid,
  p_event_id uuid,
  p_title text,
  p_is_all_day boolean,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_start_date date,
  p_end_date date,
  p_location text default '',
  p_description text default '',
  p_color text default 'coral',
  p_audience text default null,
  p_department_id uuid default null
)
returns public.schedules
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_audience text := coalesce(p_audience, 'COUNCIL');
  v_event public.events%rowtype;
  v_row public.schedules%rowtype;
begin
  if p_event_id is null then
    perform private.require_schedule_audience(p_term_id, v_audience, p_department_id);
  else
    v_event := private.lock_visible_event(p_event_id);
    if v_event.term_id is distinct from p_term_id then
      raise exception '행사를 찾을 수 없습니다.' using errcode = '42501';
    end if;
    perform private.require_manage_event(v_event);
  end if;

  begin
    insert into public.schedules (
      term_id, event_id, title, description, location, is_all_day,
      starts_at, ends_at, start_date, end_date, created_by, color, audience, department_id)
    values (
      p_term_id, p_event_id, trim(p_title), coalesce(p_description, ''), coalesce(trim(p_location), ''),
      coalesce(p_is_all_day, false),
      case when not coalesce(p_is_all_day, false) then p_starts_at end,
      case when not coalesce(p_is_all_day, false) then p_ends_at end,
      case when coalesce(p_is_all_day, false) then p_start_date end,
      case when coalesce(p_is_all_day, false) then p_end_date end,
      (select auth.uid()),
      coalesce(p_color, 'coral'), v_audience, p_department_id)
    returning * into v_row;
  exception when check_violation then
    raise exception '제목(1~100자), 시작·종료(종료는 시작 이후), 색을 확인해 주세요.' using errcode = '23514';
  end;
  return v_row;
end;
$$;

-- 고치기: p_audience가 없으면 분류를 그대로 둔다. 나머지는 20261111150000과 같다
drop function public.update_schedule(uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text);

create function public.update_schedule(
  p_schedule_id uuid,
  p_title text,
  p_is_all_day boolean,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_start_date date,
  p_end_date date,
  p_location text default '',
  p_color text default 'coral',
  p_description text default '',
  p_audience text default null,
  p_department_id uuid default null
)
returns public.schedules
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row public.schedules%rowtype;
begin
  select * into v_row from public.schedules where id = p_schedule_id for update;
  if not found or not private.can_view_schedule(v_row.term_id, v_row.event_id, v_row.audience, v_row.department_id) then
    raise exception '일정을 찾을 수 없습니다.' using errcode = '42501';
  end if;
  if not private.can_change_schedule(v_row) then
    raise exception '만든 사람이나 관리 권한이 있는 사람만 고칠 수 있습니다.' using errcode = '42501';
  end if;
  if p_audience is not null
     and (p_audience is distinct from v_row.audience or p_department_id is distinct from v_row.department_id) then
    if v_row.event_id is not null then
      raise exception '행사 일정의 분류는 바꿀 수 없습니다.' using errcode = '22023';
    end if;
    perform private.require_schedule_audience(v_row.term_id, p_audience, p_department_id);
  end if;

  begin
    update public.schedules
    set title = trim(p_title),
        location = coalesce(trim(p_location), ''),
        description = coalesce(trim(p_description), ''),
        is_all_day = coalesce(p_is_all_day, false),
        starts_at = case when not coalesce(p_is_all_day, false) then p_starts_at end,
        ends_at = case when not coalesce(p_is_all_day, false) then p_ends_at end,
        start_date = case when coalesce(p_is_all_day, false) then p_start_date end,
        end_date = case when coalesce(p_is_all_day, false) then p_end_date end,
        color = coalesce(p_color, 'coral'),
        audience = coalesce(p_audience, audience),
        department_id = case when p_audience is null then department_id else p_department_id end
    where id = p_schedule_id
    returning * into v_row;
  exception when check_violation then
    raise exception '제목(1~100자), 메모(2000자 이하), 시작·종료(종료는 시작 이후), 색을 확인해 주세요.' using errcode = '23514';
  end;
  return v_row;
end;
$$;

-- 지우기: 볼 수 있는지 검사만 바뀐다. 나머지는 20261111140000과 같다
create or replace function public.delete_schedule(p_schedule_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row public.schedules%rowtype;
begin
  select * into v_row from public.schedules where id = p_schedule_id for update;
  if not found or not private.can_view_schedule(v_row.term_id, v_row.event_id, v_row.audience, v_row.department_id) then
    raise exception '일정을 찾을 수 없습니다.' using errcode = '42501';
  end if;
  if not private.can_change_schedule(v_row) then
    raise exception '만든 사람이나 관리 권한이 있는 사람만 지울 수 있습니다.' using errcode = '42501';
  end if;
  delete from public.schedules where id = p_schedule_id;
end;
$$;

drop function private.can_view_schedule_values(uuid, uuid);

revoke execute on function
  public.create_schedule(uuid, uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text, text, uuid),
  public.update_schedule(uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text, text, uuid)
from public, anon;
grant execute on function
  public.create_schedule(uuid, uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text, text, uuid),
  public.update_schedule(uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text, text, uuid)
to authenticated;

-- 국 삭제 안내 문구에 일정을 더한다. 나머지는 20261116110000과 같다
create or replace function public.delete_department(p_department_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_row public.departments%rowtype;
begin
  select * into v_row from public.departments where id = p_department_id for update;
  if not found then
    raise exception '부서를 찾을 수 없습니다.' using errcode = '42501';
  end if;
  perform private.require_executive(v_row.term_id);
  begin
    delete from public.departments where id = p_department_id;
  exception when foreign_key_violation then
    raise exception '이 부서를 쓰는 구성원·업무·행사·건의·가이드라인·일정 기록이 있어 삭제할 수 없습니다. 대신 사용 중지해 주세요.'
      using errcode = '55000';
  end;
end;
$$;
