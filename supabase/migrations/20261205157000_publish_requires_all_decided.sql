-- 면접 완료(결과 공개)는 제출한 지원자 모두의 합격·불합격을 정한 뒤에만 한다
create or replace function public.publish_recruitment_results(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.recruitments%rowtype := private.lock_open_recruitment(p_id);
  v_undecided integer;
begin
  if v.status <> 'PUBLISHED' or v.ends_at > now() then
    raise exception '마감한 공고만 결과를 공개할 수 있습니다.' using errcode = '55000';
  end if;
  select count(*) into v_undecided
  from public.recruitment_applications a
  where a.recruitment_id = p_id and a.status = 'SUBMITTED'
    and not exists (select 1 from public.recruitment_results r where r.application_id = a.id);
  if v_undecided > 0 then
    raise exception '결과를 정하지 않은 지원자가 %명 있습니다. 모두 합격·불합격을 정한 뒤 면접을 끝낼 수 있습니다.', v_undecided
      using errcode = '55000';
  end if;
  update public.recruitments set results_published_at = coalesce(results_published_at, now()) where id = p_id;
end;
$$;
