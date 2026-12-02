// 로그인 뒤 처음 보낼 화면 (기획서 부록 C.2).
// 학생은 메인 화면(학생회와 같은 첫 화면), 학생회는 대시보드로 보낸다.
export function homePathFor(hasActiveMembership: boolean): string {
  return hasActiveMembership ? "/dashboard" : "/";
}
