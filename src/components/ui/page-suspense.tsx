"use client";

import { Suspense, use, useState, type ReactNode } from "react";

const HOLD_MS = 400;
let hold: { at: number; done: Promise<void> } | null = null;

// 같은 이동에서 React가 여러 번 다시 그려도 같은 기다림을 돌려준다
function currentHold() {
  const now = performance.now();
  if (!hold || now - hold.at > HOLD_MS + 600)
    hold = { at: now, done: new Promise((r) => setTimeout(r, HOLD_MS)) };
  return hold.done;
}

function Held({ children }: { children: ReactNode }) {
  // 처음 여는 화면(서버)은 기다리지 않고 곧바로 로딩 자리를 보인다
  const [done] = useState(() =>
    typeof window === "undefined" ? null : currentHold(),
  );
  if (done) use(done);
  return children;
}

// 화면(page) 전체를 감싸는 로딩 경계. 메뉴·링크로 옮길 때 0.4초 안에 준비되면 로딩 자리 없이 바로 다음 화면으로 넘어간다.
// 로딩 자리를 한 번 띄우면 React가 0.3초는 유지해서, 빠른 이동도 번쩍이며 끊겨 보였다.
// 기다리는 동안에는 이전 화면이 남는다. 화면 일부를 감싸는 데 쓰면 바깥 화면까지 가려질 수 있으니 page에서만 쓴다.
export function PageSuspense({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  return <Suspense fallback={<Held>{fallback}</Held>}>{children}</Suspense>;
}
