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

/**
 * 처방 한 줄(`3 × 3 @ 100kg (+20)`, core `formatPlannedGroups`)을 세트×반복과 무게로 나눈다.
 * 홈 카드가 무게를 오른쪽에 크게 보이기 위해 쓴다. 무게가 하나가 아닌 처방(`… (max 100kg)`)이나
 * 기록 문구(`100kg × 3 × 3`)는 나누지 않고 통째로 둔다.
 */
export function splitPlannedSummary(summary: string): { scheme: string; weightKg: string | null } {
  const match = /^(\d+ × \d+) @ ([\d.]+)kg(?: (\(.+\)))?$/.exec(summary);
  if (!match) return { scheme: summary, weightKg: null };
  return { scheme: match[3] ? `${match[1]} ${match[3]}` : match[1]!, weightKg: match[2]! };
}

export type HomeCardExercise = {
  name: string;
  summary: string;
  /** 처방 목록에서만 온다. 기록 목록은 역할이 없어 "메인" 표시를 하지 않는다. */
  role?: string;
  /** 처방 목록에서만 온다. summary가 비었을 때 세트 수로 대신 쓴다. */
  totalSets?: number;
};

/**
 * 오늘 카드의 운동 목록.
 *
 * 저장 후 처방(`plannedExercises`)은 이미 다음 세션의 것이다(위 `homeSetCountLabel`과 같은 이유).
 * 그래서 오늘 기록이 있으면 오늘 한 운동(종목·최고 세트)을 보여주고, 기록이 없을 때만 처방을 쓴다.
 * 2026-03-29 디자인 개편(c563e032)에서 이 분기가 빠져 저장 뒤 다음 세션 목록이 나왔다.
 */
export function homeCardExercises(
  today: Pick<HomeTodaySummary, "loggedExercises" | "plannedExercises">,
): HomeCardExercise[] {
  if (today.loggedExercises.length > 0) {
    return today.loggedExercises.map((ex) => ({ name: ex.name, summary: ex.bestSet }));
  }
  return today.plannedExercises.map((ex) => ({
    name: ex.name,
    role: ex.role,
    summary: ex.summary,
    totalSets: ex.totalSets,
  }));
}
