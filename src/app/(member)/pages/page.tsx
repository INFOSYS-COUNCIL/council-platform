import { Suspense, ViewTransition } from "react";
import { TabBar } from "@/components/ui/tab-bar";
import { Icon } from "@/components/ui/icon";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ViewSelect } from "@/components/ui/select-menu";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/detail";
import { EmptyState } from "@/components/ui/empty-state";
import {
  FOCUS_RING,
  LinkButton,
  SecondaryLinkButton,
} from "@/components/ui/link-button";
import { ManageMenu } from "@/components/ui/manage-menu";
import { PageHeader } from "@/components/ui/page-header";
import { PillLink } from "@/components/ui/pagination";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { formatDateTime, termYear, todayInSeoul } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { deletePage } from "./actions";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = {
  title: "페이지",
};

// 기록 > 페이지 목록: 태그가 곧 폴더다. 처음에는 폴더를, 폴더를 열면 그 태그의 페이지를 보인다. 제목 검색, 날짜 정렬, 추가·삭제.
// 볼 수 있는 페이지만 RLS가 돌려준다. shortcut: 쪽 나누기 없이 최근 200개. 넘으면 쪽 나누기를 붙인다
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
            <NewPageLink searchParams={props.searchParams} />
          </Suspense>
        }
      />
      <PageSuspense fallback={<Skeleton />}>
        <PagesContent searchParams={props.searchParams} />
      </PageSuspense>
    </div>
  );
}

// 폴더 안에서 만들면 그 폴더(태그)에 들어간다
async function NewPageLink({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tag, term } = await searchParams;
  return (
    <LinkButton
      href={
        typeof tag === "string" && tag && !term
          ? `/pages/new?${new URLSearchParams({ tag })}`
          : "/pages/new"
      }
    >
      페이지 만들기
    </LinkButton>
  );
}

type Row = {
  id: string;
  title: string;
  tags: string[];
  meeting_at: string;
  created_by: string;
};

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

  let query = supabase
    .from("meeting_minutes")
    .select("id, title, tags, meeting_at, created_by")
    .eq("term_id", termId)
    .eq("kind", "PAGE")
    .is("guide_department_id", null)
    .eq("is_council_guide", false);
  // 검색어의 %·_는 글자 그대로 찾는다
  if (q)
    query = query.ilike("title", `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  if (tag) query = query.contains("tags", [tag]);
  const { data, error } = await query
    .order("meeting_at", { ascending: sort === "asc" })
    .limit(200);

  if (error) return <Alert>불러오지 못했습니다. 새로고침해 주세요.</Alert>;
  const today = todayInSeoul();
  const isExecutive = membership.role === "EXECUTIVE";
  const allTags = [...new Set(data.flatMap((p) => p.tags))].sort((a, b) =>
    a.localeCompare(b, "ko"),
  );
  const atRoot = !tag && !q; // 검색 결과는 폴더로 나누지 않고 바로 보인다
  const loose = data.filter((p) => p.tags.length === 0);

  const list = (rows: Row[]) => (
    <ul className="workspace-list">
      {rows.map((p) => (
        <ViewTransition key={p.id} default="none" update="move">
        <li className="flex items-center gap-2 pr-2">
          <Link
            href={`/pages/${p.id}`}
            className={`flex min-w-0 flex-1 flex-col gap-2 p-4 hover:bg-coral-50 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
          >
            <span className="truncate font-semibold">{p.title}</span>
            <span className="flex flex-wrap items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
              {formatDateTime(p.meeting_at, today)}
              {p.tags.map((t) => (
                <Badge key={t} tone="muted">
                  #{t}
                </Badge>
              ))}
            </span>
          </Link>
          {!past && (isExecutive || p.created_by === me) && (
            <ManageMenu
              title="페이지 관리"
              subtitle={p.title}
              items={[
                {
                  key: "delete",
                  label: "삭제",
                  danger: true,
                  content: (
                    <ActionForm action={deletePage} undo submitLabel="삭제">
                      <input type="hidden" name="page_id" value={p.id} />
                      <p className="text-sm">
                        이 페이지를 삭제합니다. 삭제 직후 뜨는 안내에서만 되돌릴 수 있습니다.
                      </p>
                    </ActionForm>
                  ),
                },
              ]}
            />
          )}
        </li>
        </ViewTransition>
      ))}
    </ul>
  );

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

      {tag && (
        <nav
          aria-label="폴더 위치"
          className="flex min-w-0 items-center gap-2 text-sm"
        >
          <Link
            href={past ? `/pages?term=${termId}` : "/pages"}
            className={`shrink-0 text-muted hover:underline ${FOCUS_RING}`}
          >
            모든 폴더
          </Link>
          <Icon name="chevron-right" />
          <span aria-current="page" className="truncate font-semibold">
            {tag}
          </span>
        </nav>
      )}

      {data.length === 0 ? (
        <EmptyState
          title={
            q || tag ? "찾는 페이지가 없습니다." : "아직 페이지가 없습니다."
          }
          action={
            past ? undefined : (
              <LinkButton href="/pages/new">+ 페이지 만들기</LinkButton>
            )
          }
        />
      ) : atRoot ? (
        <div className="space-y-6">
          {allTags.length > 0 && (
            <ul
              aria-label="폴더"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
            >
              {allTags.map((t) => (
                <li key={t}>
                  <Link
                    href={href({ tag: t })}
                    className={`flex items-center gap-4 rounded-xl border border-zinc-200 bg-surface p-4 hover:bg-coral-50 dark:border-zinc-800 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
                  >
                    <span className="text-accent *:size-6">
                      <Icon name="folder" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{t}</span>
                      <span className="block text-sm text-muted">
                        페이지 {data.filter((p) => p.tags.includes(t)).length}개
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {loose.length > 0 && (
            <section className="space-y-2">
              {allTags.length > 0 && (
                <h2 className="font-semibold">폴더에 없는 페이지</h2>
              )}
              {list(loose)}
            </section>
          )}
        </div>
      ) : (
        list(data)
      )}
    </div>
  );
}
