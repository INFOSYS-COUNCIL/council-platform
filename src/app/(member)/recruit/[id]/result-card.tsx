import { Icon } from "@/components/ui/icon";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { formatDateTime } from "@/lib/dates";

// 학생이 보는 모집 결과. 합격은 학생회 색으로 크게, 불합격·미정은 차분한 카드로 보인다.
export function ResultCard({
  result,
  department,
  title,
  publishedAt,
}: {
  result: "PASSED" | "FAILED" | null;
  department?: { name: string; description: string | null };
  title: string;
  publishedAt: string | null;
}) {
  const published = publishedAt && `${formatDateTime(publishedAt)} 발표`;

  if (result === "PASSED")
    return (
      <section
        aria-labelledby="result-title"
        className="brand-gradient relative isolate overflow-hidden rounded-2xl p-6 text-white shadow-lg sm:p-10"
      >
        {/* 장식: 흐린 원과 작은 반짝이 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
        >
          <span className="absolute -top-16 -right-16 size-56 rounded-full bg-white/10 sm:size-72" />
          <span className="absolute -bottom-20 -left-10 size-48 rounded-full bg-white/10" />
          <span className="absolute top-8 right-1/3 size-2 rounded-full bg-white/70" />
          <span className="absolute top-20 right-12 size-1.5 rounded-full bg-white/60" />
          <span className="absolute bottom-10 right-1/4 size-2.5 rounded-full bg-white/50" />
          <span className="absolute top-1/2 left-1/2 size-1.5 rounded-full bg-white/60" />
        </div>
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-white/85">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1">
            <Icon name="check" />
            최종 합격
          </span>
        </p>
        <h2
          id="result-title"
          className="mt-5 text-3xl leading-tight font-bold tracking-tight sm:text-5xl"
        >
          합격을 축하합니다!
        </h2>
        {department && (
          <div className="mt-6 max-w-xl rounded-xl bg-white/15 p-4 backdrop-blur-sm sm:p-5">
            <p className="text-xs font-medium tracking-wide text-white/75">
              함께할 부서
            </p>
            <p className="mt-1 text-2xl font-semibold sm:text-3xl">
              {department.name}
            </p>
            {department.description && (
              <p className="mt-1 text-sm whitespace-pre-wrap text-white/85">
                {department.description}
              </p>
            )}
          </div>
        )}
        <p className="mt-6 max-w-xl text-sm leading-relaxed text-white/90">
          학생회 등록이 끝나면 이 계정으로 학생회 페이지를 쓸 수 있습니다. 첫
          모임과 활동 안내는 학생회에서 따로 연락드립니다.
        </p>
        {published && <p className="mt-4 text-xs text-white/70">{published}</p>}
      </section>
    );

  return (
    <section
      aria-labelledby="result-title"
      className="rounded-2xl border border-zinc-200 bg-surface p-6 sm:p-8 dark:border-zinc-800"
    >
      <p className="text-sm font-medium text-muted">{title} 결과</p>
      <h2
        id="result-title"
        className="mt-2 text-2xl font-semibold tracking-tight"
      >
        {result === "FAILED"
          ? "이번에는 함께하지 못하게 되었습니다"
          : "결과가 아직 정해지지 않았습니다"}
      </h2>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
        {result === "FAILED"
          ? "지원해 주셔서 진심으로 감사합니다. 다음 모집에서 다시 만날 수 있기를 바랍니다."
          : "학생회에 문의해 주세요."}
      </p>
      {published && <p className="mt-4 text-xs text-muted">{published}</p>}
      {result === "FAILED" && (
        <div className="mt-5">
          <SecondaryLinkButton href="/recruit">
            다른 모집 공고 보기
          </SecondaryLinkButton>
        </div>
      )}
    </section>
  );
}
