"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, ViewTransition, type ReactNode } from "react";

const depth = (path: string) => path.split("/").filter(Boolean).length;

// 화면을 옮길 때 본문만 움직인다. 목록 → 상세처럼 안으로 들어가면 오른쪽에서, 돌아오면 왼쪽에서, 같은 단계면 제자리에서 바뀐다.
// 같은 화면 안의 변화(필터, 저장 뒤 다시 그리기)에는 움직이지 않는다.
export function PageTransition({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [shown, setShown] = useState(path);
  const [motion, setMotion] = useState("none");
  if (path !== shown) {
    const step = depth(path) - depth(shown);
    setShown(path);
    setMotion(step > 0 ? "page-forward" : step < 0 ? "page-back" : "page-fade");
  }
  useEffect(() => {
    const timer = setTimeout(() => setMotion("none"), 400);
    return () => clearTimeout(timer);
  }, [path]);
  return (
    <ViewTransition default="none" update={motion}>
      <div>{children}</div>
    </ViewTransition>
  );
}
