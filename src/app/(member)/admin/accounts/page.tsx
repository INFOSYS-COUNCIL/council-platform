import { TabBar } from "@/components/ui/tab-bar";
import type { Metadata } from "next";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogButton } from "@/components/ui/dialog-button";
import { EmptyState } from "@/components/ui/empty-state";
import { FOCUS_RING } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { pageNumber, Pagination, PillLink } from "@/components/ui/pagination";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { requireMember } from "@/lib/auth/session";
import { ROLE_LABELS, type MemberRole } from "@/lib/auth/roles";
import { formatDateTime } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { PageSuspense } from "@/components/ui/page-suspense";
import { deleteAccount } from "./actions";

export const metadata: Metadata = { title: "전체 계정" };
const ROUTE = ADMIN_ROUTES.accounts;
const PER_PAGE = 20;

// list_site_accounts()가 돌려주는 한 줄
type Account = {
  id: string;
  name: string | null;
  email: string;
  student_no: string | null;
  phone: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  role: MemberRole | null;
  department: string | null;
  position: string | null;
  applications: number;
};

const FILTERS = [
  { key: "ALL", label: "전체" },
  { key: "COUNCIL", label: "학생회" },
  { key: "GENERAL", label: "일반 계정" },
] as const;
type Filter = (typeof FILTERS)[number]["key"];

export default function Page(props: PageProps<"/admin/accounts">) {
  return (
    <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
      <Content searchParams={props.searchParams} />
    </PageSuspense>
  );
}

async function Content({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireMember(ROUTE.href, ROUTE.roles);
  const raw = await searchParams;
  const filter: Filter =
    FILTERS.find((f) => f.key === raw.filter)?.key ?? "ALL";
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, 50) : "";
  const page = pageNumber(raw.page);
  const href = (f: Filter, p = 1) =>
    `${ROUTE.href}?filter=${f}${q ? `&q=${encodeURIComponent(q)}` : ""}${p > 1 ? `&page=${p}` : ""}`;

  // 회장단 확인과 학생회가 아닌 계정까지 읽는 일은 DB 함수가 한다
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_site_accounts", {
    p_query: q,
    p_filter: filter,
    p_page: page,
  });
  const result = data as { total: number; rows: Account[] } | null;
  const rows = result?.rows ?? [];
  const total = result?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        icon="user"
        title="전체 계정"
        description="학생회 여부와 상관없이 한 번이라도 로그인한 계정입니다. 회장단만 봅니다."
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <TabBar label="계정 종류" className="flex flex-wrap gap-6">
          {FILTERS.map((f) => (
            <PillLink key={f.key} href={href(f.key)} current={f.key === filter}>
              {f.label}
            </PillLink>
          ))}
        </TabBar>
        {/* GET 폼이라 JavaScript 없이도 검색된다 */}
        <form
          action={ROUTE.href}
          role="search"
          className="flex items-center gap-2"
        >
          <input type="hidden" name="filter" value={filter} />
          <label htmlFor="accounts-q" className="sr-only">
            이름·학번·이메일 검색
          </label>
          <input
            id="accounts-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="이름·학번·이메일"
            className={`h-12 w-44 rounded-lg border border-transparent bg-zinc-100 px-4 text-sm focus:bg-surface dark:bg-zinc-800 ${FOCUS_RING}`}
          />
          <Button type="submit" variant="secondary" icon="search">
            검색
          </Button>
        </form>
      </div>

      {error ? (
        <Alert>
          계정 목록을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.
        </Alert>
      ) : rows.length === 0 ? (
        <EmptyState
          title={q ? "찾는 계정이 없습니다" : "계정이 없습니다"}
          description={q ? "다른 검색어로 찾아보세요." : undefined}
        />
      ) : (
        <>
          <p className="text-sm text-muted">
            <strong className="text-foreground">{total}명</strong>
          </p>
          {/* 폰: 카드 목록 */}
          <ul className="space-y-2 sm:hidden">
            {rows.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-surface p-4 dark:border-zinc-800"
              >
                <span className="min-w-0">
                  <span className="block font-medium">{a.name ?? "-"}</span>
                  <span className="block truncate text-xs text-muted">
                    {a.student_no ?? "학번 없음"} · {a.email}
                  </span>
                  {a.role && (
                    <span className="mt-2 block">
                      <CouncilBadge a={a} />
                    </span>
                  )}
                </span>
                <Detail a={a} />
              </li>
            ))}
          </ul>
          <div
            role="region"
            aria-label={`계정 ${rows.length}개`}
            tabIndex={0}
            className="hidden max-w-full overflow-x-auto rounded-xl border border-zinc-200 sm:block dark:border-zinc-800"
          >
            <table className="w-full text-center text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  {[
                    "이름",
                    "학번",
                    "이메일",
                    "학생회",
                    "가입일",
                    "마지막 로그인",
                    "자세히",
                  ].map((h) => (
                    <th
                      key={h}
                      scope="col"
                      className="whitespace-nowrap border-b border-zinc-200 px-4 py-4 font-medium dark:border-zinc-800"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr
                    key={a.id}
                    className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60"
                  >
                    <th
                      scope="row"
                      className="whitespace-nowrap px-4 py-4 font-medium"
                    >
                      {a.name ?? "-"}
                    </th>
                    <td className="whitespace-nowrap px-4 py-4 tabular-nums">
                      {a.student_no ?? "-"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">{a.email}</td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <CouncilBadge a={a} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 tabular-nums">
                      {formatDateTime(a.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 tabular-nums">
                      {formatDateTime(a.last_sign_in_at) || "-"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2">
                      <Detail a={a} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Pagination
        page={page}
        totalPages={Math.ceil(total / PER_PAGE)}
        hrefFor={(p) => href(filter, p)}
      />
    </div>
  );
}

function CouncilBadge({ a }: { a: Account }) {
  if (!a.role) return <span className="text-muted">-</span>;
  const title = a.position ?? ROLE_LABELS[a.role];
  return (
    <Badge tone="info">{[a.department, title].filter(Boolean).join(" ")}</Badge>
  );
}

// 전화번호는 목록에 늘어놓지 않고, 한 사람을 열었을 때만 보인다
function Detail({ a }: { a: Account }) {
  const items: [string, string][] = [
    ["이름", a.name ?? "-"],
    ["이메일", a.email],
    ["학번", a.student_no ?? "입력 전"],
    ["전화번호", a.phone ?? "입력 전"],
    ["모집 지원", `${a.applications}번`],
    ["가입", formatDateTime(a.created_at)],
    ["마지막 로그인", formatDateTime(a.last_sign_in_at) || "-"],
  ];
  return (
    <DialogButton label="보기" title={a.name ?? a.email}>
      <dl className="grid grid-cols-[6rem_1fr] gap-x-2 gap-y-2 text-sm">
        {items.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="break-all">{v}</dd>
          </div>
        ))}
      </dl>
      {/* 활동 중인 구성원은 소속을 먼저 종료해야 한다(DB도 막는다) */}
      {!a.role && (
        <ActionForm
          action={deleteAccount}
          submitLabel="계정 삭제"
          pendingLabel="삭제 중…"
          variant="secondary"
          confirmMessage={`${a.name ?? a.email}의 이메일·이름·학번·전화번호와 지원서를 지웁니다. 본인이 요청한 경우에만 삭제해 주세요. 되돌릴 수 없습니다.`}
        >
          <input type="hidden" name="userId" value={a.id} />
        </ActionForm>
      )}
    </DialogButton>
  );
}
