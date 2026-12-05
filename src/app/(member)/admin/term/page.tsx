import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { TextField } from "@/components/ui/form-field";
import { PageHeader } from "@/components/ui/page-header";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  addNextExecutive,
  cancelNextTerm,
  importPreviousTerm,
  prepareNextTerm,
  removeNextExecutive,
  setApproval,
  transitionTerm,
} from "./actions";

export const metadata: Metadata = { title: "기수 관리" };
const ROUTE = ADMIN_ROUTES.term;

// term_transition_preview()가 돌려주는 모양
type Preview = {
  active: { id: string; name: string; generation: number | null };
  next: { id: string; name: string; generation: number | null } | null;
  next_executives: {
    id: string;
    email: string;
    joined: boolean;
    name: string | null;
  }[];
  approvals: { user_id: string; name: string; approved: boolean }[];
  open_suggestions: number;
  open_tasks: number;
  upcoming_schedules: number;
  members: number;
};

// previous_term_summary()가 돌려주는 모양(바로 전 기수가 없으면 null)
type Summary = Record<
  | "departments"
  | "positions"
  | "meeting_templates"
  | "card_templates"
  | "finance_forms"
  | "guides",
  number
> & { name: string };

const IMPORT_CHOICES = [
  {
    value: "org",
    label: "부서·직책",
    count: (s: Summary) =>
      `부서 ${s.departments}개, 직책 ${s.positions}개 · 재무 담당 표시 포함`,
  },
  {
    value: "meeting_templates",
    label: "회의록 양식",
    count: (s: Summary) => `${s.meeting_templates}개`,
  },
  {
    value: "card_templates",
    label: "카드뉴스 틀",
    count: (s: Summary) => `${s.card_templates}개 · 배경·글꼴 파일 포함`,
  },
  {
    value: "finance_forms",
    label: "재무 양식",
    count: (s: Summary) => `${s.finance_forms}개 · 최신 판만`,
  },
  {
    value: "guides",
    label: "가이드라인",
    count: (s: Summary) =>
      `${s.guides}개 · 국별 가이드는 같은 이름 국이 있어야 합니다`,
  },
];

const box =
  "space-y-3 rounded-lg border border-zinc-300 p-4 dark:border-zinc-700";
const generationLabel = (n: number | null) => (n ? `제 ${n}대` : "번호 없음");

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader
        icon="org"
        title="기수 관리"
        description="다음 기수로 넘기고, 지난 기수의 부서·양식을 불러옵니다."
      />
      <Suspense fallback={<p role="status">불러오는 중…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const membership = await requireMember(ROUTE.href, ROUTE.roles);
  // 차기 회장단은 인수인계 중 회장단 권한을 쓰지만, 기수 넘기기는 지금 회장단만 한다(DB도 막는다)
  if (membership.successor)
    return (
      <Alert tone="info">
        차기 회장단으로 인수인계 중입니다. 다음 기수 준비와 넘기기는 지금
        회장단이 진행합니다.
      </Alert>
    );
  const supabase = await createClient();
  const [{ data, error }, userId, { data: summary }] = await Promise.all([
    supabase.rpc("term_transition_preview"),
    getCurrentUserId(),
    supabase.rpc("previous_term_summary"),
  ]);
  if (error || !data)
    return <Alert>기수 정보를 불러오지 못했습니다. 다시 시도해 주세요.</Alert>;
  const p = data as unknown as Preview;

  return (
    <div className="space-y-6">
      <section className={box}>
        <h2 className="font-semibold">지금 기수</h2>
        <p>
          {p.active.name} · {generationLabel(p.active.generation)} · 활동 중{" "}
          {p.members}명
        </p>
      </section>

      {summary ? <ImportSection s={summary as unknown as Summary} /> : null}

      {!p.next ? (
        <section className={box}>
          <h2 className="font-semibold">다음 기수 준비</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            준비해도 넘기기 전까지 지금 기수는 그대로입니다.
          </p>
          <ActionForm action={prepareNextTerm} submitLabel="다음 기수 만들기">
            <TextField
              label="다음 기수 이름"
              name="name"
              required
              maxLength={50}
            />
            {/* 번호는 DB가 지금 기수 + 1로 정한다 */}
            <p className="text-sm">
              기수 번호:{" "}
              <strong>
                {generationLabel(
                  p.active.generation ? p.active.generation + 1 : null,
                )}
              </strong>{" "}
              (지금 기수 다음 번호로 정해집니다)
            </p>
          </ActionForm>
        </section>
      ) : (
        <NextTerm p={{ ...p, next: p.next }} userId={userId} />
      )}
    </div>
  );
}

function NextTerm({
  p,
  userId,
}: {
  p: Preview & { next: NonNullable<Preview["next"]> };
  userId: string | null;
}) {
  const approved = p.approvals.filter((a) => a.approved).length;
  const mine = p.approvals.find((a) => a.user_id === userId);
  const ready = p.next_executives.length > 0 && approved === p.approvals.length;
  return (
    <>
      <section className={box}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">
            다음 기수: {p.next.name} · {generationLabel(p.next.generation)}
          </h2>
          <ActionForm
            action={cancelNextTerm}
            submitLabel="준비 취소"
            variant="secondary"
            className=""
            confirmMessage="다음 기수 준비를 취소할까요? 등록한 차기 회장단과 동의도 함께 지워집니다."
          />
        </div>
        <h3 className="text-sm font-semibold">차기 회장단</h3>
        {p.next_executives.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            아직 없습니다. 차기 회장을 한 명 이상 등록해야 넘길 수 있습니다.
          </p>
        ) : (
          <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {p.next_executives.map((e) => (
              <li
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
              >
                <span className="min-w-0 break-all">
                  {e.name ?? e.email}{" "}
                  <Badge tone={e.joined ? "success" : "neutral"}>
                    {e.joined ? "가입함" : "가입 전"}
                  </Badge>
                </span>
                <ActionForm
                  action={removeNextExecutive}
                  submitLabel="빼기"
                  variant="secondary"
                  className=""
                  confirmMessage="차기 회장단에서 뺄까요? 받은 동의는 다시 받아야 합니다."
                >
                  <input type="hidden" name="id" value={e.id} />
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addNextExecutive} submitLabel="차기 회장단 등록">
          <TextField
            label="학교 이메일"
            name="email"
            type="email"
            required
            hint="명단이 바뀌면 받은 동의는 모두 지워집니다."
          />
        </ActionForm>
      </section>

      <section className={box}>
        <h2 className="font-semibold">
          현재 회장단 동의 ({approved}/{p.approvals.length})
        </h2>
        <ul className="space-y-1">
          {p.approvals.map((a) => (
            <li key={a.user_id} className="flex items-center gap-2">
              {a.name}{" "}
              <Badge tone={a.approved ? "success" : "warning"}>
                {a.approved ? "동의" : "대기"}
              </Badge>
            </li>
          ))}
        </ul>
        {mine && (
          <ActionForm
            action={setApproval}
            submitLabel={mine.approved ? "동의 취소" : "넘기기에 동의"}
            variant={mine.approved ? "secondary" : "primary"}
          >
            <input
              type="hidden"
              name="approve"
              value={mine.approved ? "false" : "true"}
            />
          </ActionForm>
        )}
      </section>

      <section className={box}>
        <h2 className="font-semibold">넘기면 바뀌는 것</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>
            {p.active.name}은(는) 닫혀 읽기 전용이 되고, {p.next.name}이(가)
            진행 중인 기수가 됩니다.
          </li>
          <li>
            처리 중인 건의 {p.open_suggestions}건이 새 기수로 옮겨집니다. 담당
            국은 같은 이름의 국으로 다시 잇고(없으면 비움), 담당자는 비웁니다.
          </li>
          <li>
            끝나지 않은 업무 {p.open_tasks}건과 남은 일정 {p.upcoming_schedules}
            건은 이전 기수 기록으로 남습니다.
          </li>
          <li>
            지금 구성원은 새 기수 소속이 아닙니다. 국장·국원은 새 회장단이
            학생회 등록 명단에 다시 등록합니다.
          </li>
          <li>
            차기 회장단 중 이미 가입한 사람은 바로, 가입 전인 사람은 처음
            로그인할 때 새 기수 회장단이 됩니다.
          </li>
          <li>
            화면의 기수 번호가 {generationLabel(p.next.generation)}로 바뀝니다.
            되돌릴 수 없습니다.
          </li>
        </ul>
        {ready ? (
          <ActionForm
            action={transitionTerm}
            submitLabel="기수 넘기기"
            confirmMessage={`${p.next.name}(으)로 넘길까요? 되돌릴 수 없습니다.`}
          >
            <TextField
              label={`확인을 위해 "${p.next.name}"을(를) 그대로 입력해 주세요`}
              name="confirmName"
              required
              autoComplete="off"
            />
          </ActionForm>
        ) : (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            차기 회장단을 등록하고 현재 회장단 전원이 동의하면 넘길 수 있습니다.
          </p>
        )}
      </section>
    </>
  );
}

function ImportSection({ s }: { s: Summary }) {
  return (
    <section className={box}>
      <h2 className="font-semibold">지난 기수에서 불러오기: {s.name}</h2>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        고른 것을 지금 기수로 복사합니다. 원본은 그대로 남고, 지금 기수에 같은
        이름이 있으면 건너뜁니다.
      </p>
      <ActionForm
        action={importPreviousTerm}
        submitLabel="불러오기"
        pendingLabel="불러오는 중…"
      >
        <fieldset className="space-y-2">
          <legend className="sr-only">불러올 것</legend>
          {IMPORT_CHOICES.map((c) => (
            <label key={c.value} className="flex items-start gap-2">
              <input
                type="checkbox"
                name="parts"
                value={c.value}
                defaultChecked
                className="mt-1 size-4"
              />
              <span>
                {c.label}{" "}
                <span className="text-sm text-zinc-600 dark:text-zinc-400">
                  · {c.count(s)}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      </ActionForm>
    </section>
  );
}
