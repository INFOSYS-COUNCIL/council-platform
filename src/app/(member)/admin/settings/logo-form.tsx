"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { CouncilLogo } from "@/components/ui/council-logo";
import { FormMessage } from "@/components/ui/form-message";
import { actionFailure, initialActionState } from "@/lib/actions/result";
import { shrinkImage } from "@/lib/shrink-image";
import { createClient } from "@/lib/supabase/client";
import { saveLogo } from "./actions";

const TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export function LogoForm({ logoUrl }: { logoUrl: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [state, setState] = useState(initialActionState);
  const [pending, startTransition] = useTransition();
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const save = (reset = false) =>
    startTransition(async () => {
      setState(initialActionState);
      try {
        let path = "";
        if (!reset && file) {
          const supabase = createClient();
          const {
            data: { user },
            error: authError,
          } = await supabase.auth.getUser();
          if (authError || !user) throw new Error("다시 로그인해 주세요.");
          // 화면에서 가장 크게 72px로 보인다. 모든 화면에 뜨므로 작게 줄이고 오래 캐시한다(주소가 매번 새로 생긴다)
          const image = await shrinkImage(file, 256);
          path = `${user.id}/${crypto.randomUUID()}.${TYPES[image.type]}`;
          const { error } = await supabase.storage
            .from("council-branding")
            .upload(path, image, {
              contentType: image.type,
              cacheControl: "31536000",
              upsert: false,
            });
          if (error)
            throw new Error(
              "사진을 업로드하지 못했습니다. 다시 시도해 주세요.",
            );
        }
        const data = new FormData();
        data.set("logo_path", path);
        const result = await saveLogo(initialActionState, data);
        setState(result);
        if (result.status === "success") {
          setFile(null);
          setPreview(null);
          if (input.current) input.current.value = "";
        }
      } catch (error) {
        setState(
          actionFailure(
            error instanceof Error
              ? error.message
              : "사진을 변경하지 못했습니다.",
          ),
        );
      }
    });
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        메뉴와 로그인 화면에 공통으로 사용합니다. PNG·JPG·WebP, 최대 2MB.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <CouncilLogo src={preview ?? logoUrl} size={72} />
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          aria-label="학생회 프로필 사진 선택"
          disabled={pending}
          onChange={(e) => {
            const next = e.target.files?.[0];
            if (!next) return;
            if (!TYPES[next.type] || next.size > 2097152 || !next.size) {
              setState(
                actionFailure("2MB 이하의 PNG·JPG·WebP 사진을 선택해 주세요."),
              );
              e.target.value = "";
              return;
            }
            setFile(next);
            setPreview(URL.createObjectURL(next));
            setState(initialActionState);
          }}
        />
        <Button
          icon="upload"
          variant="secondary"
          disabled={pending}
          onClick={() => input.current?.click()}
        >
          사진 선택
        </Button>
        <Button icon="save" aria-busy={pending} disabled={pending || !file} onClick={() => save()}>
          {pending ? "저장 중…" : "사진 저장"}
        </Button>
        <Button
          icon="reset"
          variant="secondary"
          disabled={pending}
          onClick={() => save(true)}
        >
          기본 사진
        </Button>
      </div>
      <FormMessage state={state} />
    </div>
  );
}
