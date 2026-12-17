import type { HomeTodaySummary } from "@/lib/home/home-data-source";

type HomeCompletionState = Pick<
  HomeTodaySummary,
  "completedSets" | "loggedExercises" | "totalPlannedSets"
> & {
  /** Optional so an older cached home payload remains safe during rollout. */
  hasCompletedWorkout?: boolean;
};

export function isHomeWorkoutComplete(today: HomeCompletionState) {
  if (today.hasCompletedWorkout === true) return true;
  if (today.loggedExercises.length > 0) return true;
  return (
    today.totalPlannedSets > 0 &&
    today.completedSets >= today.totalPlannedSets
  );
}

/**
 * 오늘 카드의 세트 표기.
 *
 * 저장 후 처방(`totalPlannedSets`)은 이미 다음 세션의 것이다 — 진행 상태가 한 칸 넘어가
 * 홈이 다음 세션 스냅샷을 만든다. 그래서 저장한 날 "완료/처방"으로 쓰면 오늘 한 9세트를
 * 내일 처방 7세트로 나눈 "9/7"이 된다. 완료한 날은 한 세트 수만 쓴다.
 */
export function homeSetCountLabel(
  today: HomeCompletionState & { hasPlan?: boolean },
  isComplete: boolean,
  locale: "ko" | "en",
): string | null {
  if (today.hasPlan === false) return null;
  if (isComplete && today.completedSets > 0) {
    return locale === "ko" ? `${today.completedSets}세트 완료` : `${today.completedSets} sets done`;
  }
  if (today.totalPlannedSets > 0) {
    return `${today.completedSets}/${today.totalPlannedSets} ${locale === "ko" ? "세트" : "sets"}`;
  }
  return null;
}
