import { ViewTransition } from "react";
import { TabBar } from "@/components/ui/tab-bar";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/detail";
import { EmptyState } from "@/components/ui/empty-state";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/form-field";
import { FOCUS_RING, LinkButton, SecondaryLinkButton } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { ViewSelect } from "@/components/ui/select-menu";
import { pageNumber, Pagination, PillLink } from "@/components/ui/pagination";
import { ManageMenu, type ManageItem } from "@/components/ui/manage-menu";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { formatDateTime, isoToSeoulLocal, todayInSeoul } from "@/lib/dates";
import {
  isMeetingCategory,
  MEETING_CATEGORY_LABELS,
  MEETING_CATEGORY_OPTIONS,
  MEETING_CREATE_ROLES,
  type MeetingCategory,
  MEETING_STATUS_LABELS,
  MEETING_STATUS_ORDER,
  type MeetingStatus,
} from "@/lib/meetings/labels";
import { createClient } from "@/lib/supabase/server";
import { changeMeetingStatus, deleteMeeting, moveMeetingToPage, updateMeeting } from "./actions";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = {
  title: "회의록",
};

const PER_PAGE = 20;

export default function MeetingsPage(props: PageProps<"/meetings">) {
  return (
    <PageSuspense fallback={<Skeleton />}>
      <MeetingsContent searchParams={props.searchParams} />
    </PageSuspense>
  );
}

async function MeetingsContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const membership = await requireMember("/meetings");
  const me = await getCurrentUserId();
  const raw = await searchParams;
  // 보관한 회의록은 "보관" 탭에서만 보인다(기획서 6.8절)
  const status: MeetingStatus =
    MEETING_STATUS_ORDER.find((s) => s === raw.status) ?? "DRAFT";
  // 구분: 공운위·학생회·이외. 고르지 않으면 모두
  const category = isMeetingCategory(raw.category) ? raw.category : null;
  const page = pageNumber(raw.page);
  // 정렬: 회의 날짜 최신순(기본) / 오래된순
  const sort: "desc" | "asc" = raw.sort === "asc" ? "asc" : "desc";
  // 제목 검색(QA 3차). 본문은 공동 편집 기록이라 검색하지 않는다
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, 50) : "";
  const href = (s: MeetingStatus, p = 1, o = sort, c: MeetingCategory | null = category) =>
    `/meetings?status=${s}${c ? `&category=${c}` : ""}${o === "asc" ? "&sort=asc" : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}${p > 1 ? `&page=${p}` : ""}`;

  // 볼 수 있는 회의록만 RLS가 돌려준다
  const supabase = await createClient();
  const from = (page - 1) * PER_PAGE;
  let query = supabase
    .from("meeting_minutes")
    .select("id, title, category, meeting_at, updated_at, created_by, author_id", {
      count: "exact",
    })
    .eq("term_id", membership.termId)
    .eq("kind", "MEETING")
    .eq("status", status);
  if (category) query = query.eq("category", category);
  // 검색어의 %·_는 글자 그대로 찾는다
  if (q)
    query = query.ilike("title", `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  const {
    data: meetings,
    count,
    error,
  } = await query
    .order("meeting_at", { ascending: sort === "asc" })
    .order("updated_at", { ascending: false })
    .range(from, from + PER_PAGE - 1);

  const canCreate = MEETING_CREATE_ROLES.includes(membership.role);
  const newHref = category ? `/meetings/new?category=${category}` : "/meetings/new";
  const today = todayInSeoul();

  return (
    <div className="space-y-6">
      <PageHeader
        icon="doc"
        title="회의록"
        actions={
          <>
            {membership.role === "EXECUTIVE" && (
              <SecondaryLinkButton href="/admin/templates" icon="doc">
                회의록 양식
              </SecondaryLinkButton>
            )}
            {canCreate && <LinkButton href={newHref}>회의록 만들기</LinkButton>}
          </>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TabBar label="회의록 구분" className="flex flex-wrap gap-6">
          {([null, ...Object.keys(MEETING_CATEGORY_LABELS)] as (MeetingCategory | null)[]).map((c) => (
            <PillLink key={c ?? "all"} href={href(status, 1, sort, c)} current={c === category}>
              {c ? MEETING_CATEGORY_LABELS[c] : "전체"}
            </PillLink>
          ))}
        </TabBar>
        <div className="flex flex-wrap items-center gap-2">
          {/* GET 폼이라 JavaScript 없이도 검색된다 */}
          <form
            action="/meetings"
            role="search"
            className="flex items-center gap-2"
          >
            <input type="hidden" name="status" value={status} />
            {category && <input type="hidden" name="category" value={category} />}
            {sort === "asc" && <input type="hidden" name="sort" value="asc" />}
            <label htmlFor="meetings-q" className="sr-only">
              회의록 제목 검색
            </label>
            <input
              id="meetings-q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="회의록 제목 검색"
              className={`h-12 w-44 rounded-lg border border-transparent bg-zinc-100 px-4 text-sm focus:bg-surface dark:bg-zinc-800 ${FOCUS_RING}`}
            />
            <Button type="submit" variant="secondary" icon="search">
              검색
            </Button>
          </form>
          <ViewSelect
            label="회의록 상태"
            value={status}
            options={MEETING_STATUS_ORDER.map((s) => ({ value: s, label: MEETING_STATUS_LABELS[s], href: href(s) }))}
          />
          <ViewSelect
            label="날짜 정렬"
            value={sort}
            options={[
              { value: "desc", label: "최신순", href: href(status, 1, "desc") },
              { value: "asc", label: "오래된순", href: href(status, 1, "asc") },
            ]}
          />
        </div>
      </div>

      {error ? (
        <Alert>
          불러오지 못했습니다.{" "}
          <Link href={href(status, page)} className="underline">
            다시 시도
          </Link>
        </Alert>
      ) : meetings.length === 0 ? (
        <EmptyState
          title={q ? `"${q}"에 맞는 회의록이 없습니다.` : "회의록이 없습니다."}
          action={
            canCreate && status === "DRAFT" ? (
              <LinkButton href={newHref}>회의록 만들기</LinkButton>
            ) : undefined
          }
        />
      ) : (
        <ul className="workspace-list">
          {meetings.map((m) => (
            <ViewTransition key={m.id} default="none" update="move">
            <li className="flex items-center gap-2 pr-2">
              <Link
                href={`/meetings/${m.id}`}
                className={`flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 p-4 hover:bg-coral-50 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{m.title}</span>
                  <span className="block text-sm text-zinc-600 dark:text-zinc-400">
                    {!category && `${MEETING_CATEGORY_LABELS[m.category as MeetingCategory]} · `}회의 {formatDateTime(m.meeting_at, today)}
                  </span>
                </span>
                <span className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                  수정 {formatDateTime(m.updated_at, today)}
                </span>
              </Link>
              <ManageMenu
                title="회의록 관리"
                subtitle={m.title}
                items={meetingItems(m, status, membership.role, me)}
              />
            </li>
            </ViewTransition>
          ))}
        </ul>
      )}

      <Pagination
        page={page}
        totalPages={Math.ceil((count ?? 0) / PER_PAGE)}
        hrefFor={(p) => href(status, p)}
      />
    </div>
  );
}

// 목록 ⋯ 관리: 상세 화면과 같은 권한 기준(DB 함수가 다시 검사한다). 수정·삭제는 국장과 회장단만.
// 관리(정보 수정·보관): 회장단 또는 만든 국장 / 보관 풀기: 회장단 또는 대표 작성자 국장
// 삭제: 상태와 관계없이 회장단 또는 만든 사람·대표 작성자인 국장
function meetingItems(
  m: {
    id: string;
    title: string;
    category: string;
    meeting_at: string;
    created_by: string;
    author_id: string;
  },
  status: MeetingStatus,
  role: string,
  me: string | null,
): ManageItem[] {
  const isExecutive = role === "EXECUTIVE";
  const isDirector = role === "DIRECTOR";
  const canManage = isExecutive || (isDirector && m.created_by === me);
  const canHandleArchived = isExecutive || (isDirector && m.author_id === me);
  const canDelete =
    isExecutive || (isDirector && (m.created_by === me || m.author_id === me));
  const hidden = <input type="hidden" name="meeting_id" value={m.id} />;
  const items: ManageItem[] = [];

  if (status !== "ARCHIVED" && canManage) {
    items.push(
      {
        key: "edit",
        label: "수정",
        content: (
          <ActionForm action={updateMeeting} submitLabel="저장" closeOnSuccess>
            {hidden}
            <TextField
              label="제목"
              name="title"
              required
              maxLength={100}
              defaultValue={m.title}
            />
            <SelectField
              label="구분"
              name="category"
              options={MEETING_CATEGORY_OPTIONS}
              defaultValue={m.category}
            />
            <DateTimePicker
              label="회의 일시"
              name="meeting_at"
              required
              defaultValue={isoToSeoulLocal(m.meeting_at)}
              hint="한국 시간"
            />
          </ActionForm>
        ),
      },
      {
        key: "to-page",
        label: "페이지로 옮기기",
        content: (
          <ActionForm action={moveMeetingToPage} submitLabel="페이지로 옮기기">
            {hidden}
            <p className="text-sm">
              본문은 그대로 두고 회의록 목록에서 페이지 목록으로 옮깁니다. 페이지는 볼 수 있는 사람이 모두 고칠 수 있고, 다시 회의록으로 되돌릴 수 없습니다.
            </p>
          </ActionForm>
        ),
      },
      {
        key: "archive",
        label: "보관하기",
        content: (
          <ActionForm action={changeMeetingStatus} submitLabel="보관하기">
            {hidden}
            <input type="hidden" name="status" value="ARCHIVED" />
            <p className="text-sm">
              보관하면 목록의 &quot;보관됨&quot;으로 옮겨지고 본문이 잠겨 읽기만
              할 수 있습니다.
            </p>
          </ActionForm>
        ),
      },
    );
  }
  if (status === "ARCHIVED" && canHandleArchived) {
    items.push({
      key: "reopen",
      label: "보관 풀고 다시 편집하기",
      content: (
        <ActionForm action={changeMeetingStatus} submitLabel="다시 편집하기">
          {hidden}
          <input type="hidden" name="status" value="DRAFT" />
          <p className="text-sm">
            &quot;편집 중&quot;으로 돌아가 다시 고칠 수 있게 됩니다.
          </p>
        </ActionForm>
      ),
    });
  }
  if (canDelete) {
    items.push({
      key: "delete",
      label: "삭제",
      danger: true,
      content: (
        <ActionForm action={deleteMeeting} undo submitLabel="삭제">
          {hidden}
          <input type="hidden" name="status_tab" value={status} />
          <p className="text-sm">
            이 회의록을 본문까지 완전히 삭제합니다. 삭제 직후 뜨는 안내에서만 되돌릴 수 있습니다.
          </p>
        </ActionForm>
      ),
    });
  }
  return items;
}
