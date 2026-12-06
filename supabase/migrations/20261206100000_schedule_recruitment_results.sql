-- 면접 완료 때 결과 공개 시각을 정한다(비우거나 지난 시각이면 바로 공개).
-- 면접 기록·결과는 면접 완료 때부터 잠기고(results_published_at이 있으면), 지원자는 그 시각이 되어야 자기 결과를 본다.
create or replace function private.is_own_published_result(p_application_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recruitment_applications a
    join public.recruitments r on r.id = a.recruitment_id
    where a.id = p_application_id and a.user_id = (select auth.uid()) and r.results_published_at <= now()
  )
$$;

drop function public.publish_recruitment_results(uuid);
create function public.publish_recruitment_results(p_id uuid, p_at timestamptz default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.recruitments%rowtype := private.lock_open_recruitment(p_id);
  v_undecided integer;
begin
  if v.status <> 'PUBLISHED' or v.ends_at > now() then
    raise exception '마감한 공고만 결과를 공개할 수 있습니다.' using errcode = '55000';
  end if;
  -- 공개 예정 시각은 그 시각 전까지 바꿀 수 있다
  if v.results_published_at <= now() then
    raise exception '이미 결과를 공개했습니다.' using errcode = '55000';
  end if;
  select count(*) into v_undecided
  from public.recruitment_applications a
  where a.recruitment_id = p_id and a.status = 'SUBMITTED'
    and not exists (select 1 from public.recruitment_results r where r.application_id = a.id);
  if v_undecided > 0 then
    raise exception '결과를 정하지 않은 지원자가 %명 있습니다. 모두 합격·불합격을 정한 뒤 면접을 끝낼 수 있습니다.', v_undecided
      using errcode = '55000';
  end if;
  update public.recruitments set results_published_at = greatest(coalesce(p_at, now()), now()) where id = p_id;
end;
$$;

revoke all on function public.publish_recruitment_results(uuid, timestamptz) from public, anon;
grant execute on function public.publish_recruitment_results(uuid, timestamptz) to authenticated;
