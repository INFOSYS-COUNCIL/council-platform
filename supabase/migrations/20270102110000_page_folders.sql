-- 페이지 폴더: 태그가 곧 폴더이고 "업무/축제"처럼 /로 이어 적으면 폴더 안의 폴더다.
-- 이 표에는 직접 만든 폴더만 둔다(페이지가 없는 빈 폴더도 보이게). 지워도 페이지와 태그는 그대로다.
create table public.page_folders (
  term_id uuid not null references public.terms (id) on delete cascade,
  path text not null check (length(path) <= 100 and path ~ '^[^/,]+(/[^/,]+)*$'),
  created_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now(),
  primary key (term_id, path)
);

alter table public.page_folders enable row level security;
revoke all on public.page_folders from anon, authenticated;
grant select, delete on public.page_folders to authenticated;
grant insert (term_id, path) on public.page_folders to authenticated;

create policy "page folders: members read" on public.page_folders
  for select to authenticated using (private.is_member(term_id));
create policy "page folders: members add" on public.page_folders
  for insert to authenticated
  with check (private.is_member(term_id) and created_by = (select auth.uid()));
create policy "page folders: creator or executive removes" on public.page_folders
  for delete to authenticated
  using (private.is_member(term_id)
    and (created_by = (select auth.uid()) or private.is_executive(term_id)));

-- 폴더 경로가 들어가도록 태그 길이를 20자에서 100자로 늘린다. 나머지는 20261112150000_pages.sql과 같다.
create or replace function private.clean_tags(p_tags text[])
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(distinct t order by t), '{}')
  from (select trim(x) as t from unnest(coalesce(p_tags, '{}')) as x) s
  where t <> '' and length(t) <= 100
$$;
