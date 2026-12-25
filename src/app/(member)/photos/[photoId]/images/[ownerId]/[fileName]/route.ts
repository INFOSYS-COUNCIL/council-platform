import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { PHOTO_BUCKET, UUID_PATTERN } from "@/lib/photos/content";
import { createClient } from "@/lib/supabase/server";

// 이미지 파일을 여는 진입점. 실제 열람 권한은 비공개 버킷 RLS가 검사한다.
export async function GET(_request: Request, { params }: {
  params: Promise<{ photoId: string; ownerId: string; fileName: string }>;
}) {
  const { photoId, ownerId, fileName } = await params;
  await requireUser(`/photos/${photoId}`);
  if (!UUID_PATTERN.test(photoId) || !UUID_PATTERN.test(ownerId) ||
      !/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(fileName)) {
    return new NextResponse("사진을 찾을 수 없습니다.", { status: 404 });
  }
  // 갤러리를 다시 열 때마다 사진을 새로 받지 않게 본인 브라우저에만 1시간 가까이 남긴다(전송량 절약)
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET)
    .createSignedUrl(`${photoId}/${ownerId}/${fileName}`, 3600);
  if (error || !data) return new NextResponse("사진을 찾을 수 없습니다.", { status: 404 });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "private, max-age=3000" } });
}
