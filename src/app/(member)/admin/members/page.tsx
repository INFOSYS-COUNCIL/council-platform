import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/form-field";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { getActiveMembership, requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { readOrganisation } from "../approved-accounts/queries";
import {
  ContactRow,
  matchesContact,
  NameListButtons,
  readContacts,
  type Contact,
} from "./contacts-section";
import { DialogButton } from "@/components/ui/dialog-button";
import {
  APPROVED_ACCOUNTS_INTRO,
  ApprovedAccountsContent,
} from "../approved-accounts/content";
import { termYear } from "@/lib/dates";
import { MemberActions } from "./member-actions";
import { readMembers } from "./queries";
import { sortMembers } from "./sort";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = {
  title: "학생회 명단",
};

const ROUTE = ADMIN_ROUTES.members;

// 현재 기수 활성 구성원 목록(기획서 부록 C.3). 회장단은 역할·부서·직책 변경과 종료,
// 국장은 자기 국만 보고 자기 국 국원만 종료한다. 실제 권한은 RPC가 다시 검사한다.
export default function MembersPage(props: PageProps<"/admin/members">) {
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        icon="user"
        title="학생회 명단"
        actions={
          // 회장단은 기수 줄의 "추가" 메뉴에 있다. 국장은 여기서 등록한다
          <Suspense fallback={null}>
            <DirectorRegister />
          </Suspense>
        }
      />
      <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
        <MembersContent searchParams={props.searchParams} />
      </PageSuspense>
    </div>
  );
}

const ACCOUNT_FORM = (
  <div className="space-y-6">
    <p className="text-sm text-muted">{APPROVED_ACCOUNTS_INTRO}</p>
    <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
      <ApprovedAccountsContent />
    </PageSuspense>
  </div>
);

async function DirectorRegister() {
  const membership = await getActiveMembership();
  if (!membership || membership.role === "EXECUTIVE") return null;
  return (
    <DialogButton
      label="학생회 계정 등록"
      title="학생회 계정 등록"
      icon="plus"
      variant="secondary"
      kind="wide"
    >
      {ACCOUNT_FORM}
    </DialogButton>
  );
}

// 회장단은 위쪽 연도(기수) 배지로 기수를 고른다(최신이 왼쪽. 최근 5개, 나머지는 오른쪽 …로 펼친다). 지금 기수는 가입한 구성원을 관리하고,
// 다른 기수는 그 기수 가입자를 읽기만 한다. 어느 기수든 계정 없이 직접 적은 사람이 같은 표에 섞여 나온다.
const RECENT_TERMS = 5;
async function MembersContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const membership = await requireMember(ROUTE.href, ROUTE.roles);
  const params = await searchParams;
  if (membership.role !== "EXECUTIVE")
    return <CurrentMembers membership={membership} params={params} />;
  const supabase = await createClient();
  const { data: terms } = await supabase
    .from("terms")
    .select("id, name, status, generation, starts_on")
    .order("starts_on", { ascending: false, nullsFirst: false })
    .order("generation", { ascending: false, nullsFirst: false });
  const termId = terms?.some((t) => t.id === params.term)
    ? String(params.term)
    : membership.termId;
  const activeGeneration =
    terms?.find((t) => t.status === "ACTIVE")?.generation ?? null;
  // 배지 글자: 기수 연도(없으면 기수 이름). 같은 연도가 둘이면 이름으로 구분한다
  const years = (terms ?? []).map(termYear);
  const badge = (t: NonNullable<typeof terms>[number], i: number) =>
    (years[i] && years.indexOf(years[i]) === years.lastIndexOf(years[i])
      ? years[i]
      : t.name) +
    (t.status === "ACTIVE"
      ? " (지금)"
      : t.status === "DRAFT"
        ? " (준비 중)"
        : "");
  const showAll = params.all === "1";
  const all = (terms ?? []).map((t, i) => ({ t, i }));
  const shown = showAll
    ? all
    : all.filter(({ t }, k) => k < RECENT_TERMS || t.id === termId);
  const hrefOf = (id: string, extra = "") => {
    const q = new URLSearchParams(extra);
    if (id !== membership.termId) q.set("term", id);
    return q.size ? `${ROUTE.href}?${q}` : ROUTE.href;
  };
  const contacts = await readContacts(termId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="기수" className="flex flex-wrap gap-2">
          {shown.map(({ t, i }) => (
            <Link
              key={t.id}
              href={hrefOf(t.id, showAll ? "all=1" : "")}
              aria-current={t.id === termId ? "page" : undefined}
              title={t.generation ? `제${t.generation}대 · ${t.name}` : t.name}
              className={`rounded-full border px-4 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                t.id === termId
                  ? "border-foreground bg-foreground font-semibold text-background"
                  : "border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              {badge(t, i)}
            </Link>
          ))}
          {shown.length < all.length && (
            <Link
              href={hrefOf(termId, "all=1")}
              title="이전 기수 모두 보기"
              aria-label={`이전 기수 ${all.length - shown.length}개 더 보기`}
              className="rounded-full border border-zinc-300 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              …
            </Link>
          )}
        </nav>
        <NameListButtons
          termId={termId}
          terms={(terms ?? []).map((t) => ({
            value: t.id,
            label: t.generation ? `제${t.generation}대 · ${t.name}` : t.name,
          }))}
          activeGeneration={activeGeneration}
          accountForm={ACCOUNT_FORM}
        />
      </div>
      {!contacts ? (
        <Alert>명단을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</Alert>
      ) : termId === membership.termId ? (
        <CurrentMembers
          membership={membership}
          params={params}
          contacts={contacts}
        />
      ) : (
        <TermMembers termId={termId} contacts={contacts} />
      )}
    </div>
  );
}

const EXEC_COLUMNS = [
  "이름",
  "학번",
  "전화번호",
  "이메일",
  "부서",
  "역할",
  "직책",
  "메모",
  "관리",
];

// 다른 기수 가입자(읽기 전용)와 직접 적은 사람. 가입자는 기수 RLS를 넓히지 않고 지금 회장단 전용 함수로만 읽는다
async function TermMembers({
  termId,
  contacts,
}: {
  termId: string;
  contacts: Contact[];
}) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_term_members", {
    p_term_id: termId,
  });
  if (error) return <Alert>이 기수 명단을 불러오지 못했습니다.</Alert>;
  if (data.length === 0 && contacts.length === 0)
    return (
      <EmptyState
        title="이 기수 명단이 비어 있습니다"
        description="연락처 추가 버튼으로 이 기수 사람을 적어 둘 수 있습니다."
      />
    );
  const cell = "hidden whitespace-nowrap px-4 py-2 md:table-cell";
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        가입 {data.length}명
        {contacts.length > 0 && ` · 직접 추가 ${contacts.length}명`}
      </p>
      <NameTable>
        {data.map((m) => (
          <tr
            key={m.email}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-zinc-200 p-4 last:border-b-0 md:table-row md:p-0 dark:border-zinc-800"
          >
            <th
              scope="row"
              className="min-w-0 text-left font-medium md:px-4 md:py-4"
            >
              {m.name}
              {!m.is_active && (
                <span className="ml-2 text-xs font-normal text-muted">
                  (활동 종료)
                </span>
              )}
              <span className="mt-2 block text-xs font-normal text-muted md:hidden">
                {[m.department, ROLE_LABELS[m.role], m.position, m.student_no]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </th>
            <td className={`${cell} tabular-nums`}>{m.student_no || "—"}</td>
            <td className={cell}>—</td>
            <td className={cell}>{m.email}</td>
            <td className={cell}>{m.department || "—"}</td>
            <td className={cell}>{ROLE_LABELS[m.role]}</td>
            <td className={cell}>{m.position || "—"}</td>
            <td className={cell}>—</td>
            <td className="hidden md:table-cell" />
          </tr>
        ))}
        {contacts.map((c) => (
          <ContactRow key={c.id} c={c} />
        ))}
      </NameTable>
    </div>
  );
}

// 명단 표 틀. 좁은 화면에서는 표 머리를 숨기고 줄마다 카드처럼 보인다
function NameTable({
  columns = EXEC_COLUMNS,
  children,
}: {
  columns?: string[];
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label="학생회 명단 표"
      tabIndex={0}
      className="max-w-full overflow-x-auto rounded-xl border border-zinc-200 bg-surface focus-visible:outline-2 focus-visible:outline-accent dark:border-zinc-800"
    >
      <table className="block w-full text-left text-sm md:table">
        <thead className="hidden md:table-header-group">
          <tr>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className="whitespace-nowrap border-b border-zinc-200 px-4 py-2 dark:border-zinc-800"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block md:table-row-group">{children}</tbody>
      </table>
    </div>
  );
}

// 지금 기수에 가입한 구성원(관리 가능)
async function CurrentMembers({
  membership,
  params,
  contacts = [],
}: {
  membership: Awaited<ReturnType<typeof requireMember>>;
  params: Record<string, string | string[] | undefined>;
  contacts?: Contact[];
}) {
  const search =
    typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const supabase = await createClient();
  const isExecutive = membership.role === "EXECUTIVE";
  const director = isExecutive
    ? null
    : { departmentId: membership.departmentId };
  const [members, organisation, studentNos, privateInfo, notes] =
    await Promise.all([
      readMembers(supabase, membership.termId, director),
      readOrganisation(supabase, membership.termId),
      // 회장단은 구성원 모두의 학번·연락처(이메일)를 본다. 학번은 승인 명단에 있고 RLS가 회장단에게만 기수 전체를 돌려준다
      isExecutive
        ? supabase
            .from("approved_council_accounts")
            .select("activated_user_id, student_no")
            .eq("term_id", membership.termId)
            .not("activated_user_id", "is", null)
        : null,
      // 전화번호는 본인이 입력한 profile_private에 있다. RLS가 진행 중인 기수 회장단에게만 돌려준다
      isExecutive
        ? supabase.from("profile_private").select("user_id, student_no, phone")
        : null,
      // 구성원 메모. RLS가 그 기수 회장단에게만 돌려준다
      isExecutive
        ? supabase.from("member_notes").select("membership_id, memo")
        : null,
    ]);
  const memoOf = new Map(
    (notes?.data ?? []).map((n) => [n.membership_id, n.memo]),
  );
  const phoneOf = new Map(
    (privateInfo?.data ?? []).map((p) => [p.user_id, p.phone]),
  );
  const privateOf = new Map(
    (privateInfo?.data ?? []).map((p) => [p.user_id, p]),
  );
  const studentNoOf = new Map(
    (studentNos?.data ?? []).map((a) => [a.activated_user_id, a.student_no]),
  );
  const columns = isExecutive
    ? EXEC_COLUMNS
    : ["이름", "부서", "역할", "직책", "관리"];

  if (members.error || !organisation) {
    return (
      <Alert>구성원을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</Alert>
    );
  }

  const { departments, positions } = organisation;
  const departmentById = new Map(departments.map((d) => [d.id, d]));
  const positionById = new Map(positions.map((p) => [p.id, p]));
  const allRows = sortMembers(
    members.data.map((m) => ({
      ...m,
      name: m.profile?.display_name || m.profile?.email || "(알 수 없음)",
      email: m.profile?.email ?? "",
      memo: memoOf.get(m.id) ?? "",
    })),
    new Map(departments.map((d) => [d.id, d.sort_order])),
  );

  const rows = allRows.filter((member) =>
    `${member.name} ${studentNoOf.get(member.user_id) ?? ""} ${departmentById.get(member.department_id ?? "")?.name ?? ""} ${member.profile?.email ?? ""}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );

  const shownContacts = contacts.filter((c) => matchesContact(c, search));

  if (allRows.length === 0 && contacts.length === 0) {
    return (
      <EmptyState
        title="학생회 명단이 비어 있습니다"
        description={
          isExecutive
            ? "합격자를 학생회에 등록하거나 연락처 추가 버튼으로 직접 적어 주세요."
            : "승인 명단에 등록된 사람이 로그인하면 여기에 나타납니다."
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <form className="flex items-end gap-2" action="/admin/members">
        <div className="min-w-0 flex-1">
          <TextField
            label="구성원 검색"
            name="q"
            type="search"
            defaultValue={search}
            placeholder="이름·학번·부서 검색"
          />
        </div>
        <Button type="submit" variant="secondary">
          검색
        </Button>
      </form>
      <p className="text-sm text-muted">
        활동 중 {allRows.length}명
        {contacts.length > 0 && ` · 직접 추가 ${contacts.length}명`}
        {search && ` · 검색 결과 ${rows.length + shownContacts.length}명`}
      </p>
      {rows.length + shownContacts.length === 0 && (
        <EmptyState
          title="검색 결과가 없습니다"
          description="이름이나 부서를 다시 확인해 주세요."
        />
      )}
      <NameTable columns={columns}>
        {rows.map((m) => {
          const departmentName =
            departmentById.get(m.department_id ?? "")?.name ?? null;
          const isMe = m.id === membership.id;
          return (
            <tr
              key={m.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-4 md:table-row md:p-0 border-b border-zinc-200 last:border-b-0 dark:border-zinc-800"
            >
              <th
                scope="row"
                className="min-w-0 text-left font-medium md:px-4 md:py-4"
              >
                {m.name}
                {isMe && (
                  <span className="ml-2 text-xs font-normal text-zinc-600 dark:text-zinc-400">
                    (나)
                  </span>
                )}
                <span className="ml-2 inline-block md:hidden">
                  <Badge tone={m.role === "DIRECTOR" ? "info" : "neutral"}>
                    {ROLE_LABELS[m.role]}
                  </Badge>
                </span>
                <span className="mt-2 block text-xs font-normal text-muted md:hidden">
                  {[departmentName, positionById.get(m.position_id ?? "")?.name]
                    .filter(Boolean)
                    .join(" · ") || "소속 부서 없음"}
                  {isExecutive &&
                    ` · ${studentNoOf.get(m.user_id) ?? "학번 미등록"}`}
                </span>
                {isExecutive && phoneOf.get(m.user_id) && (
                  <a
                    href={`tel:${phoneOf.get(m.user_id)}`}
                    className="mt-2 block text-xs font-normal text-muted tabular-nums md:hidden"
                  >
                    {phoneOf.get(m.user_id)}
                  </a>
                )}
                {isExecutive && m.profile?.email && (
                  <a
                    href={`mailto:${m.profile.email}`}
                    className="mt-2 block break-all text-xs font-normal text-muted md:hidden"
                  >
                    {m.profile.email}
                  </a>
                )}
              </th>
              {isExecutive && (
                <>
                  <td className="hidden whitespace-nowrap px-4 py-2 md:table-cell tabular-nums">
                    {studentNoOf.get(m.user_id) ?? "—"}
                  </td>
                  <td className="hidden whitespace-nowrap px-4 py-2 md:table-cell tabular-nums">
                    {phoneOf.get(m.user_id) ? (
                      <a
                        href={`tel:${phoneOf.get(m.user_id)}`}
                        className="underline"
                      >
                        {phoneOf.get(m.user_id)}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="hidden whitespace-nowrap px-4 py-2 md:table-cell">
                    {m.profile?.email ? (
                      <a
                        href={`mailto:${m.profile.email}`}
                        className="underline"
                      >
                        {m.profile.email}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                </>
              )}
              <td className="hidden whitespace-nowrap px-4 py-2 md:table-cell">
                {departmentName ?? "—"}
              </td>
              <td className="hidden whitespace-nowrap px-4 py-2 md:table-cell">
                {ROLE_LABELS[m.role]}
              </td>
              <td className="hidden whitespace-nowrap px-4 py-2 md:table-cell">
                {positionById.get(m.position_id ?? "")?.name ?? "—"}
              </td>
              {isExecutive && (
                <td className="hidden max-w-60 truncate px-4 py-2 md:table-cell">
                  {m.memo || <span className="text-muted">—</span>}
                </td>
              )}
              <td className="col-start-2 row-start-1 md:px-4 md:py-2">
                <MemberActions
                  member={m}
                  departmentName={departmentName}
                  canChangeRole={isExecutive}
                  privateInfo={
                    isExecutive ? privateOf.get(m.user_id) : undefined
                  }
                  canEnd={isExecutive || (m.role === "MEMBER" && !isMe)}
                  departments={departments
                    .filter(
                      ({ is_active, id }) =>
                        is_active || id === m.department_id,
                    )
                    .map(({ id, name }) => ({ value: id, label: name }))}
                  positions={positions
                    .filter(
                      ({ is_active, id }) => is_active || id === m.position_id,
                    )
                    .map(({ id, name }) => ({ value: id, label: name }))}
                />
              </td>
            </tr>
          );
        })}
        {shownContacts.map((c) => (
          <ContactRow key={c.id} c={c} />
        ))}
      </NameTable>
    </div>
  );
}
