import { Icon } from "@/components/ui/icon";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PillLink, pageNumber } from "@/components/ui/pagination";
import { TextField } from "@/components/ui/form-field";
import { Button } from "@/components/ui/button";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { parsePhotoTags, photoTagHref } from "@/lib/photos/content";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { getActiveMembership, requireUser } from "@/lib/auth/session";
import { PHOTO_MANAGER_ROLES } from "@/lib/photos/content";
import { getPhotoList } from "@/lib/photos/queries";
import { PhotoListPages } from "./photo-list-pages";
import PhotosLoading from "./photos-loading";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = { title: "갤러리" };

export default function PhotosPage({ searchParams }: PageProps<"/photos">) {
  return (
    <PageSuspense fallback={<PhotosLoading />}>
      <PhotosContent searchParams={searchParams} />
    </PageSuspense>
  );
}

async function PhotosContent({
  searchParams,
}: {
  searchParams: PageProps<"/photos">["searchParams"];
}) {
  await requireUser("/photos");
  const params = await searchParams;
  const requestedPage = pageNumber(params.page);
  const rawTag = params.tag;
  const rawQuery = params.q;
  if (Array.isArray(rawQuery) || (rawQuery?.length ?? 0) > 100) notFound();
  const search = (rawQuery ?? "").trim();
  const parsed = parsePhotoTags(typeof rawTag === "string" ? rawTag : "");
  if (Array.isArray(rawTag) || parsed.error || parsed.tags.length > 1)
    notFound();
  const tag = parsed.tags[0];
  const [membership, result] = await Promise.all([
    getActiveMembership(),
    getPhotoList(tag, search)
      .then((posts) => ({ posts, error: false }))
      .catch(() => ({ posts: [], error: true })),
  ]);
  const canManage =
    membership && PHOTO_MANAGER_ROLES.some((role) => role === membership.role);
  return (
    <div className="space-y-6">
      <PageHeader
        icon="image"
        title="갤러리"
        description="정보시스템의 활동을 만나보세요."
        actions={
          canManage ? (
            <LinkButton href="/photos/new">사진 업로드</LinkButton>
          ) : undefined
        }
      />
      <form
        key={`${tag ?? ""}:${search}`}
        action="/photos"
        method="get"
        role="search"
        aria-label="갤러리 검색"
        className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 rounded-2xl border border-border-input/50 bg-surface p-4 sm:gap-2 sm:p-4"
      >
        {tag && <input type="hidden" name="tag" value={tag} />}
        <div className="min-w-0 flex-1">
          <TextField
            name="q"
            type="search"
            label="갤러리 검색"
            defaultValue={search}
            maxLength={100}
            placeholder="제목, 설명, 해시태그로 검색"
          />
        </div>
        <div className="flex justify-center gap-2">
          <Button
            type="submit"
            aria-label="검색"
            data-tip="검색"
            className="size-12 shrink-0 px-0!"
          >
            <Icon name="search" />
          </Button>
          {search && (
            <SecondaryLinkButton
              href={tag ? photoTagHref(tag) : "/photos"}
              aria-label="검색 초기화"
              data-tip="검색 초기화"
              className="size-12 shrink-0 px-0!"
            >
              <Icon name="reset" />
            </SecondaryLinkButton>
          )}
        </div>
      </form>
      {tag && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="break-all text-base font-semibold">#{tag} 사진</p>
          <PillLink href="/photos" current={false}>
            전체 보기
          </PillLink>
        </div>
      )}
      {result.error ? (
        <Alert>갤러리를 불러오지 못했습니다. 새로고침해 주세요.</Alert>
      ) : (
        <PhotoListPages
          posts={result.posts}
          requestedPage={requestedPage}
          tag={tag}
          search={search}
        />
      )}
    </div>
  );
}
