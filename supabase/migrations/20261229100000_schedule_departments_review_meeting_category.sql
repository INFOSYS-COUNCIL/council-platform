-- 사용 피드백(2026-12-29): 일정 분류에서 부서 여러 개 고르기, 부서별 색, 업무 검토 요청 알림, 회의록 구분, 회의록을 페이지로 옮기기.
-- 새 인자는 모두 기본값이 있어, 화면이 배포되기 전의 예전 코드도 그대로 동작한다.

-- ── 부서 색 ─────────────────────────────────────────────────────────
-- 일정 색과 같은 여덟 가지. 새 부서는 그 기수에서 가장 적게 쓴 색을 자동으로 받는다.
alter table public.departments add column color text;
alter table public.departments add constraint departments_color_check check (color in ('coral', 'amber', 'green', 'teal', 'blue', 'violet', 'pink', 'orange'));

create function private.set_department_color()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 다음 기수로 이어지는 부서는 색도 이어받는다
  if new.color is null then
    select d.color into new.color from public.departments d
    where d.lineage_id = new.lineage_id order by d.created_at desc limit 1;
  end if;
  if new.color is null then
    select c into new.color
    from unnest(array['blue', 'green', 'violet', 'amber', 'teal', 'pink', 'orange', 'coral']) with ordinality p(c, n)
    order by (select count(*) from public.departments d where d.term_id = new.term_id and d.color = c), n
    limit 1;
  end if;
  return new;
end;
$$;
revoke all on function private.set_department_color() from public, anon, authenticated;

update public.departments d set color = p.color
from (
  select id, (array['blue', 'green', 'violet', 'amber', 'teal', 'pink', 'orange', 'coral'])[
    (row_number() over (partition by term_id order by sort_order, created_at, id) - 1) % 8 + 1] as color
  from public.departments
) p
where p.id = d.id;
alter table public.departments alter column color set not null;
create trigger departments_set_color before insert on public.departments
  for each row execute function private.set_department_color();

drop function public.update_department(uuid, text, integer);
create function public.update_department(p_department_id uuid, p_name text, p_sort_order integer, p_color text default null)
returns public.departments
language plpgsql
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

  update public.departments
    set name = trim(p_name),
        sort_order = coalesce(p_sort_order, sort_order),
        color = coalesce(p_color, color)
  where id = p_department_id
  returning * into v_row;

  return v_row;
end;
$$;
revoke execute on function public.update_department(uuid, text, integer, text) from public, anon;
grant execute on function public.update_department(uuid, text, integer, text) to authenticated, service_role;

-- ── 일정: 부서 여러 개 ──────────────────────────────────────────────
-- department_id는 첫 번째 부서로 남겨 둔다(예전 화면과 부서 삭제 막기).
alter table public.schedules add column department_ids uuid[] not null default '{}';
update public.schedules set department_ids = array[department_id] where department_id is not null;
alter table public.schedules add constraint schedules_department_ids
  check (department_id is not distinct from department_ids[1]);

create function private.can_view_schedule(p_term_id uuid, p_event_id uuid, p_audience text, p_department_ids uuid[])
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
         or (p_audience = 'DEPARTMENT' and cm.department_id = any (p_department_ids))
    )
  end
$$;
revoke all on function private.can_view_schedule(uuid, uuid, text, uuid[]) from public, anon, authenticated;
grant execute on function private.can_view_schedule(uuid, uuid, text, uuid[]) to authenticated, service_role;

alter policy "schedules: audience or event viewers" on public.schedules
  using (private.can_view_schedule(term_id, event_id, audience, department_ids));

-- 국장은 자기 국이 들어 있으면 다른 국도 함께 고를 수 있다. 다른 국만의 일정은 만들 수 없다.
create function private.require_schedule_audience(p_term_id uuid, p_audience text, p_department_ids uuid[])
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
    if cardinality(p_department_ids) = 0 then
      raise exception '부서를 하나 이상 선택해 주세요.' using errcode = '22023';
    end if;
    if v_role <> 'EXECUTIVE' and (v_department is null or not v_department = any (p_department_ids)) then
      raise exception '다른 국만의 일정은 만들 수 없습니다. 내 국도 함께 선택해 주세요.' using errcode = '42501';
    end if;
    if exists (
      select 1 from unnest(p_department_ids) i
      where not exists (select 1 from public.departments d where d.id = i and d.term_id = p_term_id and d.is_active)
    ) then
      raise exception '사용 중인 부서가 아닙니다.' using errcode = '22023';
    end if;
  end if;
end;
$$;
revoke all on function private.require_schedule_audience(uuid, text, uuid[]) from public, anon, authenticated;

drop function public.create_schedule(uuid, uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text, text, uuid);
create function public.create_schedule(p_term_id uuid, p_event_id uuid, p_title text, p_is_all_day boolean, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone, p_start_date date, p_end_date date, p_location text DEFAULT ''::text, p_description text DEFAULT ''::text, p_color text DEFAULT 'coral'::text, p_audience text DEFAULT NULL::text, p_department_id uuid DEFAULT NULL::uuid, p_department_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS schedules
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_audience text := coalesce(p_audience, 'COUNCIL');
  v_event public.events%rowtype;
  v_row public.schedules%rowtype;
  v_ids uuid[] := array(
    select d from unnest(coalesce(p_department_ids, array_remove(array[p_department_id], null))) with ordinality t(d, n)
    group by d order by min(n));
begin
  if p_event_id is null then
    perform private.require_schedule_audience(p_term_id, v_audience, v_ids);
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
      starts_at, ends_at, start_date, end_date, created_by, color, audience, department_id, department_ids)
    values (
      p_term_id, p_event_id, trim(p_title), coalesce(p_description, ''), coalesce(trim(p_location), ''),
      coalesce(p_is_all_day, false),
      case when not coalesce(p_is_all_day, false) then p_starts_at end,
      case when not coalesce(p_is_all_day, false) then p_ends_at end,
      case when coalesce(p_is_all_day, false) then p_start_date end,
      case when coalesce(p_is_all_day, false) then p_end_date end,
      (select auth.uid()),
      coalesce(p_color, 'coral'), v_audience, v_ids[1], v_ids)
    returning * into v_row;
  exception when check_violation then
    raise exception '제목(1~100자), 시작·종료(종료는 시작 이후), 색을 확인해 주세요.' using errcode = '23514';
  end;
  return v_row;
end;
$$;

drop function public.update_schedule(uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text, text, uuid);
create function public.update_schedule(p_schedule_id uuid, p_title text, p_is_all_day boolean, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone, p_start_date date, p_end_date date, p_location text DEFAULT ''::text, p_color text DEFAULT 'coral'::text, p_description text DEFAULT ''::text, p_audience text DEFAULT NULL::text, p_department_id uuid DEFAULT NULL::uuid, p_department_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS schedules
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_row public.schedules%rowtype;
  v_ids uuid[] := array(
    select d from unnest(coalesce(p_department_ids, array_remove(array[p_department_id], null))) with ordinality t(d, n)
    group by d order by min(n));
begin
  select * into v_row from public.schedules where id = p_schedule_id for update;
  if not found or not private.can_view_schedule(v_row.term_id, v_row.event_id, v_row.audience, v_row.department_ids) then
    raise exception '일정을 찾을 수 없습니다.' using errcode = '42501';
  end if;
  if not private.can_change_schedule(v_row) then
    raise exception '만든 사람이나 관리 권한이 있는 사람만 고칠 수 있습니다.' using errcode = '42501';
  end if;
  if p_audience is not null
     and (p_audience is distinct from v_row.audience or v_ids is distinct from v_row.department_ids) then
    if v_row.event_id is not null then
      raise exception '행사 일정의 분류는 바꿀 수 없습니다.' using errcode = '22023';
    end if;
    perform private.require_schedule_audience(v_row.term_id, p_audience, v_ids);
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
        department_id = case when p_audience is null then department_id else v_ids[1] end,
        department_ids = case when p_audience is null then department_ids else v_ids end
    where id = p_schedule_id
    returning * into v_row;
  exception when check_violation then
    raise exception '제목(1~100자), 메모(2000자 이하), 시작·종료(종료는 시작 이후), 색을 확인해 주세요.' using errcode = '23514';
  end;
  return v_row;
end;
$$;

revoke execute on function
  public.create_schedule(uuid, uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text, text, uuid, uuid[]),
  public.update_schedule(uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text, text, uuid, uuid[])
from public, anon;
grant execute on function
  public.create_schedule(uuid, uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text, text, uuid, uuid[]),
  public.update_schedule(uuid, text, boolean, timestamptz, timestamptz, date, date, text, text, text, text, uuid, uuid[])
to authenticated, service_role;

create or replace function public.delete_schedule(p_schedule_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.schedules%rowtype;
begin
  select * into v_row from public.schedules where id = p_schedule_id for update;
  if not found or not private.can_view_schedule(v_row.term_id, v_row.event_id, v_row.audience, v_row.department_ids) then
    raise exception '일정을 찾을 수 없습니다.' using errcode = '42501';
  end if;
  if not private.can_change_schedule(v_row) then
    raise exception '만든 사람이나 관리 권한이 있는 사람만 지울 수 있습니다.' using errcode = '42501';
  end if;
  delete from public.schedules where id = p_schedule_id;
end;
$$;

drop function private.can_view_schedule(uuid, uuid, text, uuid);
drop function private.require_schedule_audience(uuid, text, uuid);

-- 두 번째 이후 부서는 외래 키가 막아 주지 못하므로 직접 확인한다.
create or replace function public.delete_department(p_department_id uuid)
returns void
language plpgsql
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
    if exists (select 1 from public.schedules s where s.term_id = v_row.term_id and p_department_id = any (s.department_ids)) then
      raise foreign_key_violation;
    end if;
    delete from public.departments where id = p_department_id;
  exception when foreign_key_violation then
    raise exception '이 부서를 쓰는 구성원·업무·행사·건의·가이드라인·일정 기록이 있어 삭제할 수 없습니다. 대신 사용 중지해 주세요.'
      using errcode = '55000';
  end;
end;
$$;

-- ── 업무 검토 요청 알림 ─────────────────────────────────────────────
alter table public.notifications drop constraint notifications_kind;
alter table public.notifications add constraint notifications_kind
  check (kind in ('TASK_CREATED','TASK_ASSIGNED','TASK_REVIEW','SUGGESTION_SUBMITTED','SUGGESTION_ASSIGNED','SUGGESTION_STATUS','FINANCE_REVIEW'));

-- 승인할 수 있는 사람(관리 책임자, 기본 공개 업무면 담당 국 국장)에게 알린다. 그런 사람이 없으면 회장단에게.
-- 요청한 본인과, 같은 요청으로 재무 1차 검토 알림을 이미 받은 사람은 뺀다.
create function private.notify_task_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  select array_agg(m.user_id) into v_ids
  from public.memberships m
  where m.term_id = new.term_id and m.is_active
    and m.user_id is distinct from (select auth.uid())
    and (m.user_id = new.manager_id
      or (m.role = 'DIRECTOR' and new.visibility_mode = 'DEFAULT' and m.department_id = new.department_id));
  if v_ids is null then
    select array_agg(m.user_id) into v_ids
    from public.memberships m
    where m.term_id = new.term_id and m.is_active and m.role = 'EXECUTIVE'
      and m.user_id is distinct from (select auth.uid());
  end if;
  insert into public.notifications (user_id, kind, task_id)
  select distinct u, 'TASK_REVIEW', new.id
  from unnest(v_ids) u
  where not exists (
    select 1 from public.notifications n
    where n.task_id = new.id and n.user_id = u and n.kind = 'FINANCE_REVIEW' and n.created_at = now());
  return null;
end;
$$;
revoke all on function private.notify_task_review() from public, anon, authenticated;

create trigger tasks_notify_review
  after update of status on public.tasks
  for each row when (new.status = 'REVIEW' and old.status is distinct from 'REVIEW')
  execute function private.notify_task_review();

-- ── 회의록 구분 ─────────────────────────────────────────────────────
-- UNION: 공운위 / COUNCIL: 학생회 / OTHER: 이외
alter table public.meeting_minutes add column category text not null default 'COUNCIL'
  constraint meeting_minutes_category check (category in ('UNION', 'COUNCIL', 'OTHER'));
-- 지금 있는 회의록은 제목에 공운위가 있으면 공운위, 나머지는 학생회로 시작한다(화면에서 바꿀 수 있다)
alter table public.meeting_minutes disable trigger meeting_minutes_set_updated_at;
update public.meeting_minutes set category = 'UNION' where kind = 'MEETING' and title ~ '공운위|공동운영위|공동 운영위';
alter table public.meeting_minutes enable trigger meeting_minutes_set_updated_at;

create function public.set_meeting_category(p_meeting_id uuid, p_category text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.meeting_minutes%rowtype := private.lock_visible_meeting(p_meeting_id);
begin
  perform private.require_manage_meeting(v_old);
  if v_old.kind <> 'MEETING' or v_old.status = 'ARCHIVED' then
    raise exception '편집 중인 회의록만 구분을 바꿀 수 있습니다.' using errcode = '55000';
  end if;
  if p_category is null or p_category not in ('UNION', 'COUNCIL', 'OTHER') then
    raise exception '회의록 구분을 선택해 주세요.' using errcode = '22023';
  end if;
  if p_category = v_old.category then return; end if;
  update public.meeting_minutes set category = p_category where id = p_meeting_id;
  perform private.log_activity(v_old.term_id, 'MEETING', p_meeting_id, 'UPDATE',
    jsonb_build_object('category', v_old.category), jsonb_build_object('category', p_category));
end;
$$;

-- 회의록으로 잘못 만든 글(인수인계 등)을 본문 그대로 페이지로 옮긴다. 페이지는 볼 수 있는 사람이 모두 고친다.
create function public.move_meeting_to_page(p_meeting_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.meeting_minutes%rowtype := private.lock_visible_meeting(p_meeting_id);
begin
  perform private.require_manage_meeting(v_old);
  if v_old.kind <> 'MEETING' or v_old.status <> 'DRAFT' then
    raise exception '편집 중인 회의록만 페이지로 옮길 수 있습니다.' using errcode = '55000';
  end if;
  -- 페이지에는 "국장 이상"·"회장단만" 범위가 없다
  if exists (
    select 1 from public.meeting_access_rules r
    where r.meeting_id = p_meeting_id and r.role_group in ('DIRECTORS', 'EXECUTIVES')
  ) then
    raise exception '페이지에는 국장 이상·회장단만 보는 범위가 없습니다. 열람 범위를 먼저 바꿔 주세요.' using errcode = '55000';
  end if;
  update public.meeting_minutes set kind = 'PAGE' where id = p_meeting_id;
  perform private.log_activity(v_old.term_id, 'MEETING', p_meeting_id, 'UPDATE',
    jsonb_build_object('kind', 'MEETING'), jsonb_build_object('kind', 'PAGE'));
end;
$$;

revoke execute on function public.set_meeting_category(uuid, text), public.move_meeting_to_page(uuid) from public, anon;
grant execute on function public.set_meeting_category(uuid, text), public.move_meeting_to_page(uuid) to authenticated, service_role;
