import type { Metadata } from "next";
import { Skeleton } from "@/components/ui/detail";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { PHOTO_MANAGER_ROLES } from "@/lib/photos/content";
import { PhotoForm } from "../photo-form";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = { title: "사진 올리기" };

export default function NewPhotoPage() {
  return (
    <PageSuspense fallback={<Skeleton />}>
      <NewPhotoContent />
    </PageSuspense>
  );
}

async function NewPhotoContent() {
  await requireMember("/photos/new", PHOTO_MANAGER_ROLES);
  const userId = (await getCurrentUserId())!;
  const postId = crypto.randomUUID();
  return (
    <div className="space-y-6">
      <SecondaryLinkButton href="/photos">갤러리로</SecondaryLinkButton>
      <PageHeader
        icon="image"
        title="사진 올리기"
        description="함께한 순간과 짧은 이야기를 남겨주세요."
      />
      <PhotoForm key={postId} postId={postId} userId={userId} />
    </div>
  );
}
