import { Icon } from "@/components/ui/icon";
import { FOCUS_RING } from "@/components/ui/link-button";
import { getRealMembership } from "@/lib/auth/session";
import { isStudentView } from "@/lib/auth/student-view";

// 학생 페이지 보기 중일 때만 화면 오른쪽 아래에 뜨는 돌아가기 버튼. 다른 화면은 일반 학생과 똑같이 보인다.
// 화면 틀이 바뀌므로 새로 불러오는 <a>로 연다
export async function StudentViewExit() {
  if (!(await isStudentView((await getRealMembership())?.role))) return null;
  return (
    <a
      href="/student-view?off"
      className={`fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 sm:bottom-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-zinc-900 px-4 text-sm font-semibold text-white shadow-lg hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 ${FOCUS_RING}`}
    >
      <Icon name="arrow-left" />
      학생회 페이지로 돌아가기
    </a>
  );
}
