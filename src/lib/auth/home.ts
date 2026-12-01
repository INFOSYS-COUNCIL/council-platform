// 로그인 뒤 처음 보낼 화면 (기획서 부록 C.2).
// 학생과 학생회는 서로 다른 홈과 내비게이션을 사용한다.
export function homePathFor(hasActiveMembership: boolean): string {
  return hasActiveMembership ? "/dashboard" : "/student";
}
