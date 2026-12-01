"use client";

import Image from "next/image";
import { useState } from "react";

export function CouncilLogo({
  src,
  size = 40,
}: {
  src: string;
  size?: number;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <Image
      src={failed === src ? "/council-logo.png" : src}
      alt=""
      width={size}
      height={size}
      unoptimized
      onError={() => setFailed(src)}
      className="shrink-0 rounded-xl object-cover"
      style={{ width: size, height: size }}
    />
  );
}
