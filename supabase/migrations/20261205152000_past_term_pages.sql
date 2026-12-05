-- 지난 기수(끝난 기수)의 페이지는 지금 기수 국장·회장단이 읽는다(인수인계). 회의록·가이드라인은 그대로 그 기수 안에서만.
-- 읽기만 넓힌다. 쓰기(편집자·작성자 확인)는 그 기수의 활동 중 소속이 있어야 하므로 지난 기수 페이지는 고칠 수 없다.
create function private.can_view_past_page(p_meeting_id uuid, p_term_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.meeting_minutes m
    join public.terms t on t.id = m.term_id
    where m.id = p_meeting_id
      and m.term_id = p_term_id
      and m.kind = 'PAGE'
      and m.guide_department_id is null
      and not m.is_council_guide
      and t.status = 'CLOSED'
  )
  and exists (
    select 1 from private.current_membership(private.active_term_id()) cm
    where cm.role in ('DIRECTOR', 'EXECUTIVE')
  )
$$;
revoke all on function private.can_view_past_page(uuid, uuid) from public, anon;
grant execute on function private.can_view_past_page(uuid, uuid) to authenticated;

create or replace function private.can_view_meeting_values(p_meeting_id uuid, p_term_id uuid, p_event_id uuid, p_created_by uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.current_membership(p_term_id) cm
    where (
        cm.role = 'EXECUTIVE'
        or p_created_by = (select auth.uid())
        or private.is_meeting_editor(p_meeting_id)
        or exists (
          select 1 from public.meeting_access_rules r
          where r.meeting_id = p_meeting_id
            and (
              (r.subject_type = 'DEPARTMENT' and r.department_id = cm.department_id)
              or (r.subject_type = 'USER' and r.user_id = (select auth.uid()))
              or (r.subject_type = 'ROLE_GROUP' and (
                r.role_group = 'ALL_COUNCIL'
                or (r.role_group = 'DIRECTORS' and cm.role in ('DIRECTOR', 'EXECUTIVE'))
                or (r.role_group = 'EXECUTIVES' and cm.role = 'EXECUTIVE')
              ))
            )
        )
        or exists (
          select 1 from public.tasks t
          where t.page_id = p_meeting_id and private.can_view_task(t.id)
        )
      )
      and (p_event_id is null or private.can_view_event(p_event_id))
  )
  or private.can_view_past_page(p_meeting_id, p_term_id)
$$;
