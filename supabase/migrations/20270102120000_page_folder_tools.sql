-- 페이지 폴더 편의 기능: 색, 이름 바꾸기·옮기기, 페이지 여러 개 옮기기.
-- 폴더는 태그 경로이므로 이름을 바꾸거나 옮기면 안에 든 모든 페이지의 태그를 한 번에 고친다.

-- 색은 일정 색(schedules_color_check)과 같은 여덟 가지. null이면 기본색
alter table public.page_folders add column color text
  check (color in ('coral', 'amber', 'green', 'teal', 'blue', 'violet', 'pink', 'orange'));
grant insert (color) on public.page_folders to authenticated;

create function private.in_folder(p_path text, p_folder text)
returns boolean
language sql
immutable
set search_path = ''
as $$ select p_path = p_folder or starts_with(p_path, p_folder || '/') $$;

-- 이 기수의 폴더 경로 전부(직접 만든 폴더 + 페이지 태그)와 그것을 만든 사람
create function private.folder_paths(p_term_id uuid)
returns table (path text, owner_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select f.path, f.created_by from public.page_folders f where f.term_id = p_term_id
  union all
  select t, m.created_by from public.meeting_minutes m, unnest(m.tags) t
  where m.term_id = p_term_id and m.kind = 'PAGE'
    and m.guide_department_id is null and not m.is_council_guide
$$;

-- 회장단, 또는 안에 든 페이지와 폴더를 모두 자기가 만든 사람
create function private.can_manage_folder(p_term_id uuid, p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_executive(p_term_id) or (
    private.is_member(p_term_id) and not exists (
      select 1 from private.folder_paths(p_term_id) f
      where private.in_folder(f.path, p_path) and f.owner_id is distinct from (select auth.uid())
    )
  )
$$;

-- 마지막 페이지가 나가도 원래 폴더가 사라지지 않게 남겨 둔다
create function private.keep_folder(p_term_id uuid, p_path text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.page_folders (term_id, path, created_by)
  select p_term_id, p_path, (select auth.uid())
  where length(p_path) <= 100 and p_path ~ '^[^/,]+(/[^/,]+)*$'
  on conflict do nothing
$$;

create function public.move_page_folder(p_term_id uuid, p_from text, p_to text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_parent text := regexp_replace(p_from, '/?[^/]+$', '');
begin
  if not private.is_member(p_term_id) then
    raise exception '학생회 구성원만 폴더를 바꿀 수 있습니다.' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to !~ '^[^/,]+(/[^/,]+)*$' then
    raise exception '폴더 이름을 쉼표와 / 없이 적어 주세요.' using errcode = '22023';
  end if;
  if private.in_folder(p_to, p_from) then
    raise exception '폴더를 같은 자리나 자기 안으로 옮길 수 없습니다.' using errcode = '22023';
  end if;
  if not exists (select 1 from private.folder_paths(p_term_id) f where private.in_folder(f.path, p_from)) then
    raise exception '폴더를 찾을 수 없습니다. 새로고침해 주세요.' using errcode = '22023';
  end if;
  if not private.can_manage_folder(p_term_id, p_from) then
    raise exception '다른 사람이 만든 페이지나 폴더가 들어 있어 회장단만 바꿀 수 있습니다.' using errcode = '42501';
  end if;
  if exists (select 1 from private.folder_paths(p_term_id) f where private.in_folder(f.path, p_to)) then
    raise exception '그 자리에 같은 이름의 폴더가 이미 있습니다.' using errcode = '23505';
  end if;
  -- clean_tags는 100자가 넘는 태그를 버리므로 미리 막는다
  if (select max(length(f.path)) from private.folder_paths(p_term_id) f where private.in_folder(f.path, p_from))
      - length(p_from) + length(p_to) > 100 then
    raise exception '위 폴더까지 합쳐 100자를 넘을 수 없습니다.' using errcode = '22023';
  end if;

  update public.page_folders
  set path = p_to || substr(path, length(p_from) + 1)
  where term_id = p_term_id and private.in_folder(path, p_from);

  update public.meeting_minutes m
  set tags = private.clean_tags(array(
    select case when private.in_folder(t, p_from) then p_to || substr(t, length(p_from) + 1) else t end
    from unnest(m.tags) t))
  where m.term_id = p_term_id and m.kind = 'PAGE'
    and m.guide_department_id is null and not m.is_council_guide
    and exists (select 1 from unnest(m.tags) t where private.in_folder(t, p_from));

  if v_parent <> regexp_replace(p_to, '/?[^/]+$', '') then
    perform private.keep_folder(p_term_id, v_parent);
  end if;
  perform private.log_activity(p_term_id, 'MEETING', p_term_id, 'FOLDER_MOVE',
    jsonb_build_object('path', p_from), jsonb_build_object('path', p_to));
end;
$$;

-- p_from 폴더에서 빼서 p_to 폴더에 넣는다. 빈 글자는 맨 위(폴더 없음). 하나라도 안 되면 모두 그대로 둔다
create function public.move_pages(p_page_ids uuid[], p_from text, p_to text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_page public.meeting_minutes%rowtype;
begin
  if p_from is null or p_to is null or p_from = p_to
    or (p_to <> '' and (length(p_to) > 100 or p_to !~ '^[^/,]+(/[^/,]+)*$')) then
    raise exception '옮길 폴더를 확인해 주세요.' using errcode = '22023';
  end if;
  for v_id in select distinct x from unnest(p_page_ids) x order by x loop
    v_page := private.lock_visible_meeting(v_id);
    if v_page.kind <> 'PAGE' or v_page.guide_department_id is not null or v_page.is_council_guide then
      raise exception '페이지가 아닙니다.' using errcode = '22023';
    end if;
    perform private.require_manage_meeting(v_page);
    if p_from <> '' and not p_from = any (v_page.tags) then
      raise exception '페이지가 이미 다른 폴더로 옮겨졌습니다. 새로고침해 주세요.' using errcode = '22023';
    end if;
    update public.meeting_minutes
    set tags = private.clean_tags(array_append(array_remove(tags, p_from), p_to))
    where id = v_id;
    perform private.keep_folder(v_page.term_id, p_from);
    perform private.log_activity(v_page.term_id, 'MEETING', v_id, 'PAGE_UPDATE',
      jsonb_build_object('title', v_page.title, 'folder', p_from),
      jsonb_build_object('title', v_page.title, 'folder', p_to));
  end loop;
end;
$$;

-- 태그로만 생긴 폴더도 색을 넣으면 표에 줄이 생긴다
create function public.set_page_folder_color(p_term_id uuid, p_path text, p_color text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.can_manage_folder(p_term_id, p_path) and not (
    private.is_member(p_term_id) and exists (
      select 1 from public.page_folders f
      where f.term_id = p_term_id and f.path = p_path and f.created_by = (select auth.uid()))
  ) then
    raise exception '폴더를 만든 사람과 회장단만 색을 바꿀 수 있습니다.' using errcode = '42501';
  end if;
  insert into public.page_folders (term_id, path, created_by, color)
  values (p_term_id, p_path, (select auth.uid()), p_color)
  on conflict (term_id, path) do update set color = excluded.color;
end;
$$;

revoke all on function
  private.in_folder(text, text),
  private.folder_paths(uuid),
  private.can_manage_folder(uuid, text),
  private.keep_folder(uuid, text),
  public.move_page_folder(uuid, text, text),
  public.move_pages(uuid[], text, text),
  public.set_page_folder_color(uuid, text, text)
from public, anon;
grant execute on function
  public.move_page_folder(uuid, text, text),
  public.move_pages(uuid[], text, text),
  public.set_page_folder_color(uuid, text, text)
to authenticated;
