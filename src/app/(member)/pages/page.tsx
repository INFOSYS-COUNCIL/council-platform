import { Suspense } from "react";
import { TabBar } from "@/components/ui/tab-bar";
import type { Metadata } from "next";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ViewSelect } from "@/components/ui/select-menu";
import { Skeleton } from "@/components/ui/detail";
import { EmptyState } from "@/components/ui/empty-state";
import {
  FOCUS_RING,
  LinkButton,
  SecondaryLinkButton,
} from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { PillLink } from "@/components/ui/pagination";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { formatDateTime, termYear, todayInSeoul } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { DialogButton } from "@/components/ui/dialog-button";
import { TextField } from "@/components/ui/form-field";
import { PalettePicker } from "@/components/ui/palette-picker";
import { allFolders, isInFolder, subfolders } from "@/lib/pages/labels";
import { createFolder, deleteFolder } from "./actions";
import { FolderBoard } from "./folder-board";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = {
  title: "페이지",
};

// 기록 > 페이지 목록: 태그가 곧 폴더다("업무/축제"는 업무 안의 축제). 폴더를 열면 그 아래 폴더와 페이지를 보인다. 제목 검색, 날짜 정렬, 추가·삭제.
// 볼 수 있는 페이지만 RLS가 돌려준다. shortcut: 쪽 나누기 없이 최근 1000개. 넘으면 쪽 나누기를 붙인다
export default function PagesPage(props: PageProps<"/pages">) {
  return (
    <div className="space-y-6">
      <PageHeader
        icon="book"
        title="페이지"
        actions={
          <Suspense
            fallback={<LinkButton href="/pages/new">페이지 만들기</LinkButton>}
          >
            <CreateButtons searchParams={props.searchParams} />
          </Suspense>
        }
      />
      <PageSuspense fallback={<Skeleton />}>
        <PagesContent searchParams={props.searchParams} />
      </PageSuspense>
    </div>
  );
}

// 폴더 안에서 만들면 페이지도 폴더도 그 안에 들어간다
async function CreateButtons({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tag, term } = await searchParams;
  const folder = typeof tag === "string" && !term ? tag : "";
  return (
    <>
      <DialogButton label="폴더 만들기" icon="folder">
        <ActionForm action={createFolder} submitLabel="폴더 만들기" closeOnSuccess>
          <input type="hidden" name="parent" value={folder} />
          <TextField
            label="폴더 이름"
            name="name"
            required
            maxLength={50}
            hint={folder ? `'${folder}' 폴더 안에 만듭니다.` : undefined}
          />
          <PalettePicker legend="폴더 색" none="기본색" defaultValue="" />
        </ActionForm>
      </DialogButton>
      <LinkButton
        href={
          folder
            ? `/pages/new?${new URLSearchParams({ tag: folder })}`
            : "/pages/new"
        }
      >
        페이지 만들기
      </LinkButton>
    </>
  );
}

async function PagesContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const membership = await requireMember("/pages");
  const me = await getCurrentUserId();
  const raw = await searchParams;
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, 50) : "";
  const tag = typeof raw.tag === "string" ? raw.tag : "";
  const sort: "desc" | "asc" = raw.sort === "asc" ? "asc" : "desc";
  // 국장·회장단은 기수 배지로 지난 기수 페이지를 읽는다(DB가 끝난 기수 페이지만 읽기로 연다)
  const canBrowse =
    membership.role === "DIRECTOR" || membership.role === "EXECUTIVE";
  const supabase = await createClient();
  const { data: terms } = canBrowse
    ? await supabase
        .from("terms")
        .select("id, name, status, starts_on")
        .in("status", ["ACTIVE", "CLOSED"])
        .order("starts_on", { ascending: false, nullsFirst: false })
        .order("generation", { ascending: false, nullsFirst: false })
    : { data: null };
  const termId =
    typeof raw.term === "string" &&
    terms?.some((t) => t.id === raw.term && t.status === "CLOSED")
      ? raw.term
      : membership.termId;
  const past = termId !== membership.termId;
  const href = (
    change: Partial<{
      tag: string;
      sort: string;
      term: string;
    }>,
  ) => {
    const next = {
      tag,
      sort,
      term: past ? termId : "",
      ...change,
    };
    const p = new URLSearchParams();
    if (next.term && next.term !== membership.termId) p.set("term", next.term);
    if (q) p.set("q", q);
    if (next.tag) p.set("tag", next.tag);
    if (next.sort === "asc") p.set("sort", "asc");
    return p.size ? `/pages?${p}` : "/pages";
  };

  const query = supabase
    .from("meeting_minutes")
    .select("id, title, tags, meeting_at, created_by")
    .eq("term_id", termId)
    .eq("kind", "PAGE")
    .is("guide_department_id", null)
    .eq("is_council_guide", false);
  const [{ data: all, error }, { data: folders, error: folderError }] =
    await Promise.all([
      query.order("meeting_at", { ascending: sort === "asc" }).limit(1000),
      supabase
        .from("page_folders")
        .select("path, created_by, color")
        .eq("term_id", termId),
    ]);

  if (error || folderError) return <Alert>불러오지 못했습니다. 새로고침해 주세요.</Alert>;
  const today = todayInSeoul();
  const isExecutive = membership.role === "EXECUTIVE";
  const paths = [...all.flatMap((p) => p.tags), ...folders.map((f) => f.path)];
  const data = q
    ? all.filter((p) => p.title.toLowerCase().includes(q.toLowerCase()))
    : all;
  const pagesIn = (folder: string) =>
    data.filter((p) => !folder || p.tags.some((t) => isInFolder(t, folder)));
  // 검색 결과는 폴더로 나누지 않고 아래 폴더의 것까지 바로 보인다
  const children = q ? [] : subfolders(paths, tag);
  const pages = q
    ? pagesIn(tag)
    : data.filter((p) => (tag ? p.tags.includes(tag) : p.tags.length === 0));
  const made = folders.find((f) => f.path === tag);
  const canDeleteFolder =
    made && !past && (isExecutive || made.created_by === me);

  // 화면에 버튼을 보일지만 정한다. 못 보는 페이지까지 살피는 진짜 검사는 DB 함수가 한다
  const boardFolders = children.map((path) => {
    const inside = pagesIn(path);
    const rows = folders.filter((f) => isInFolder(f.path, path));
    const own = rows.find((f) => f.path === path);
    const canManage =
      !past &&
      (isExecutive || [...inside, ...rows].every((x) => x.created_by === me));
    const ownerOrExecutive = !past && (isExecutive || own?.created_by === me);
    return {
      path,
      count: inside.length,
      color: own?.color ?? null,
      canManage,
      canColor: canManage || ownerOrExecutive,
      canDelete:
        !!own && ownerOrExecutive && inside.length === 0 && rows.length === 1,
    };
  });
  const base = new URLSearchParams();
  if (past) base.set("term", termId);
  if (sort === "asc") base.set("sort", "asc");

  return (
    <div className="space-y-4">
      {terms && terms.length > 1 && (
        <TabBar label="기수" className="flex flex-wrap gap-6 text-sm">
          {terms.map((t) => (
            <PillLink
              key={t.id}
              href={href({ term: t.id, tag: "" })}
              current={t.id === termId}
            >
              {(termYear(t) || t.name) +
                (t.status === "ACTIVE" ? " (지금)" : "")}
            </PillLink>
          ))}
        </TabBar>
      )}
      {past && (
        <p className="text-sm text-muted">
          지난 기수 페이지입니다. 읽기만 할 수 있습니다.
        </p>
      )}
      <div className="workspace-toolbar justify-between">
        {/* GET 폼이라 JavaScript 없이도 검색된다 */}
        <form action="/pages" role="search" className="flex items-center gap-2">
          {past && <input type="hidden" name="term" value={termId} />}
          {tag && <input type="hidden" name="tag" value={tag} />}
          {sort === "asc" && <input type="hidden" name="sort" value="asc" />}
          <label htmlFor="pages-q" className="sr-only">
            제목 검색
          </label>
          <input
            id="pages-q"
            name="q"
            defaultValue={q}
            placeholder="제목 검색"
            className={`h-12 w-full min-w-0 rounded-lg border border-border-input bg-surface px-4 text-sm sm:w-56 ${FOCUS_RING}`}
          />
          <Button type="submit" variant="secondary" icon="search">
            검색
          </Button>
        </form>
        <nav
          aria-label="정렬과 보기"
          className="flex flex-wrap items-end gap-2 text-sm"
        >
          <ViewSelect
            label="정렬"
            value={sort}
            options={[
              { value: "desc", label: "최신순", href: href({ sort: "desc" }) },
              { value: "asc", label: "오래된순", href: href({ sort: "asc" }) },
            ]}
          />
          {(q || sort === "asc") && (
            <SecondaryLinkButton
              href={tag ? `/pages?${new URLSearchParams({ ...(past && { term: termId }), tag })}` : past ? `/pages?term=${termId}` : "/pages"}
              icon="reset"
            >
              초기화
            </SecondaryLinkButton>
          )}
        </nav>
      </div>

      <FolderBoard
        key={`${termId} ${tag} ${q}`}
        tag={tag}
        searching={q !== ""}
        baseQuery={base.toString()}
        allPaths={allFolders(paths)}
        folders={boardFolders}
        pages={pages.map((p) => ({
          id: p.id,
          title: p.title,
          tags: p.tags,
          when: formatDateTime(p.meeting_at, today),
          canManage: !past && (isExecutive || p.created_by === me),
        }))}
      />
      {pages.length === 0 && children.length === 0 && (
        <EmptyState
          title={
            q
              ? "찾는 페이지가 없습니다."
              : tag
                ? "빈 폴더입니다."
                : "아직 페이지가 없습니다."
          }
          action={
            canDeleteFolder && !q ? (
              <ActionForm
                action={deleteFolder}
                submitLabel="폴더 삭제"
                variant="secondary"
                confirmMessage="이 빈 폴더를 삭제합니다."
              >
                <input type="hidden" name="path" value={tag} />
              </ActionForm>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
