// 페이지 공개 범위 (2차 QA). 회장단과 만든 사람은 범위와 상관없이 본다.
export const PAGE_SCOPES = ["ALL_COUNCIL", "DEPARTMENTS", "USERS"] as const;
export type PageScope = (typeof PAGE_SCOPES)[number];

export const PAGE_SCOPE_LABELS: Record<PageScope, { label: string; description: string }> = {
  ALL_COUNCIL: { label: "전체 공개", description: "학생회 구성원 모두가 보고 함께 고칩니다." },
  DEPARTMENTS: { label: "담당국끼리 공개", description: "고른 국의 구성원만 보고 함께 고칩니다." },
  USERS: { label: "지정 공개", description: "고른 사람만 보고 함께 고칩니다." },
};

// "예산, 회계" → ["예산", "회계"]. DB가 다시 정리한다(빈 것·중복 제거, 100자, 10개)
// 태그는 폴더 경로이기도 하다: "업무 / 축제" → "업무/축제"
export function parseTags(value: string): string[] {
  return [...new Set(value.split(",").map(folderPath).filter(Boolean))].slice(0, 10);
}

export function folderPath(value: string): string {
  return value.split("/").map((s) => s.trim()).filter(Boolean).join("/");
}

// path가 folder이거나 그 안에 있는가. folder가 ""이면 맨 위라 모두 들어간다
export function isInFolder(path: string, folder: string): boolean {
  return !folder || path === folder || path.startsWith(`${folder}/`);
}

// folder 바로 아래 폴더들의 경로. "업무/축제/부스"만 있어도 "업무"가 나온다
export function subfolders(paths: string[], folder: string): string[] {
  const depth = folder ? folder.split("/").length + 1 : 1;
  return [
    ...new Set(
      paths
        .filter((p) => p !== folder && isInFolder(p, folder))
        .map((p) => p.split("/").slice(0, depth).join("/")),
    ),
  ].sort((a, b) => a.localeCompare(b, "ko"));
}

// "업무/축제" → "업무". 맨 위 폴더면 ""
export function parentFolder(path: string): string {
  return path.split("/").slice(0, -1).join("/");
}

// 폴더를 옮길 수 있는 곳("" = 맨 위): 지금 있는 곳과 자기 안은 뺀다
export function canMoveFolder(path: string, to: string): boolean {
  return to !== parentFolder(path) && (!to || !isInFolder(to, path));
}

// 중간 폴더까지 모두. "업무/축제"만 있어도 "업무"가 들어간다
export function allFolders(paths: string[]): string[] {
  return [
    ...new Set(
      paths.flatMap((p) =>
        p.split("/").map((_, i, all) => all.slice(0, i + 1).join("/")),
      ),
    ),
  ].sort((a, b) => a.localeCompare(b, "ko"));
}
