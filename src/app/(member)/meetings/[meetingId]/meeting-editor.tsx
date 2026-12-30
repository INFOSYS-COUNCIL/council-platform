"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { Skeleton } from "@/components/ui/detail";

// BlockNote는 브라우저에서만 그린다
export const MeetingEditor = dynamic(() => import("./collab-editor").then((m) => m.CollabEditor), {
  ssr: false,
  loading: () => <Skeleton className="h-64" />,
});

// 편집기 파일이 커서, 본문을 DB에서 읽는 동안 미리 받아 둔다
export function PreloadEditor() {
  useEffect(() => {
    import("./collab-editor").catch(() => {}); // 실패하면 편집기를 그릴 때 다시 받는다
  }, []);
  return null;
}
