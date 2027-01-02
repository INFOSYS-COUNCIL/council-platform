import { describe, expect, it } from "vitest";
import { cleanCopiedText, linkFromPaste, looksLikeMarkdown, pasteToMarkdown } from "./paste";

describe("pasteToMarkdown", () => {
  it("보통 줄은 줄마다 문단으로 나눈다", () => {
    expect(pasteToMarkdown("하나\r\n둘\n\n셋\n    넷")).toBe("하나\n\n둘\n\n셋\n\n넷");
  });
  it("날짜와 곱하기를 지킨다", () => {
    expect(pasteToMarkdown("2026. 12. 29. 회의")).toBe("2026\\. 12. 29. 회의");
    expect(pasteToMarkdown("12. 29. 회의")).toBe("12\\. 29. 회의");
    expect(pasteToMarkdown("5 * 3 * 2, 5*3")).toBe("5 × 3 × 2, 5×3");
  });
  it("목록·표·제목·코드는 그대로 둔다", () => {
    const md = "# 제목\n- 가\n  - 나\n  이어짐\n1. 다\n2. 라\n| a | b |\n|---|---|\n| 1 | 2 |\n```\n2026. x\n  y\n```";
    expect(pasteToMarkdown(md)).toBe(md);
    expect(pasteToMarkdown("준비물\n- 가\n끝")).toBe("준비물\n\n- 가\n\n끝");
  });
});

it("cleanCopiedText: 복사할 때 붙은 \\만 지운다", () => {
  expect(cleanCopiedText("첫 줄\\\n둘째 줄\n\na \\<b> 가\\|나")).toBe("첫 줄\n둘째 줄\n\na <b> 가|나");
  expect(cleanCopiedText("C:\\자료\n\n```\nnpm run \\\n  build\n```")).toBe("C:\\자료\n\n```\nnpm run \\\n  build\n```");
});

describe("linkFromPaste", () => {
  it("주소 하나만 짧은 이름으로 바꾼다", () => {
    expect(linkFromPaste(" https://docs.google.com/spreadsheets/d/abc/edit?gid=0\n")?.label).toBe("구글 시트");
    expect(linkFromPaste("https://www.hanyang.ac.kr/a/b")?.label).toBe("hanyang.ac.kr");
    expect(linkFromPaste("참고 https://a.com")).toBeNull();
    expect(linkFromPaste("https://")).toBeNull();
  });
});

it("looksLikeMarkdown", () => {
  expect(looksLikeMarkdown("- 가\n- 나")).toBe(true);
  expect(looksLikeMarkdown("첫 줄\n둘째 줄")).toBe(false);
});
