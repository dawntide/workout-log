import type { AppLocale } from "../locale";
import { logError } from "../observability/logger";
import {
  REF5_PROTOCOL_VERSION,
  ref5CalendarDate,
  type Ref5SessionDecision,
  type Ref5SessionSnapshot,
} from "../program-engine/ref5";
import {
  buildRef5PlanSession,
  findRef5ResumableSession,
} from "../program-engine/ref5-integration";
import { formatPlannedGroups } from "../workout-notation/format";
import type { HomeTodayExercise } from "./home-service";

/** 오늘 카드의 REF5 세션 이름과 출처. 이름 문구는 화면이 만든다. */
export type HomeRef5Session = Pick<
  Ref5SessionDecision,
  "sessionType" | "focus" | "squatPrescription"
> & {
  /** `preview`: 지금 시작한다고 가정한 계산. `started`: 시작했고 아직 저장하지 않은 동결 처방. */
  source: "preview" | "started";
};

export type HomeRef5Today = {
  session: HomeRef5Session;
  exercises: HomeTodayExercise[];
  totalSets: number;
};

type Ref5DomainExercise = Ref5SessionSnapshot["exercises"][number];

const MAIN_LIFTS: readonly string[] = ["SQ", "BP", "PULL"];

function summarizeRef5Exercise(
  exercise: Ref5DomainExercise,
  bodyweightKg: number,
  locale: AppLocale,
): string {
  const groups: Array<{ count: number; reps: number; weightKg: number }> = [];
  for (const set of exercise.sets) {
    // 풀업의 externalLoadKg는 추가중량이다. 홈 표기는 총중량을 받아 "(+20)"을 붙이므로
    // totalLoadKg를 넘긴다. externalLoadKg를 넘기면 "20kg (체중)"이 된다.
    const last = groups[groups.length - 1];
    if (last && last.reps === set.plannedReps && last.weightKg === set.totalLoadKg) last.count += 1;
    else groups.push({ count: 1, reps: set.plannedReps, weightKg: set.totalLoadKg });
  }
  const summary = formatPlannedGroups(groups, {
    exerciseName: exercise.exerciseName,
    bodyweightKg,
    locale,
  });
  // OAP는 무게가 아니라 단으로 진행한다(§7.5).
  if (!exercise.oap) return summary;
  const { rung, rungName, rungNameKo } = exercise.oap;
  return `${summary} · ${locale === "ko" ? `${rung}단 ${rungNameKo}` : `rung ${rung} ${rungName}`}`;
}

export function buildHomeRef5Today(
  domain: Pick<Ref5SessionSnapshot, "decision" | "exercises" | "startInput">,
  source: HomeRef5Session["source"],
  locale: AppLocale,
): HomeRef5Today {
  const { sessionType, focus, squatPrescription } = domain.decision;
  // 설정 체중이 아니라 그 처방을 계산한 체중을 쓴다. 시작한 세션은 시작 때 입력한 값이다.
  const bodyweightKg = domain.startInput.todayBodyweightKg;
  const exercises = domain.exercises.map((exercise) => ({
    name: exercise.exerciseName,
    exerciseId: null,
    role: MAIN_LIFTS.includes(exercise.lift) ? "MAIN" : "ASSIST",
    totalSets: exercise.sets.length,
    summary: summarizeRef5Exercise(exercise, bodyweightKg, locale),
  }));
  // 세트 수는 기록 화면·저장 뒤 표시와 같이 실제로 체크하는 세트다. 시작 화면의 작업세트는
  // OAP 좌우를 한 쌍으로 세므로(§7.3) 벤치 집중일에는 여기가 더 크다.
  return {
    session: { sessionType, focus, squatPrescription, source },
    exercises,
    totalSets: exercises.reduce((sum, exercise) => sum + exercise.totalSets, 0),
  };
}

function readDomain(snapshot: unknown): Ref5SessionSnapshot | null {
  const ref5 = (snapshot as { ref5?: { domainSnapshot?: Ref5SessionSnapshot } } | null)?.ref5;
  return ref5?.domainSnapshot ?? null;
}

/**
 * 홈 오늘 카드의 REF5 처방. 쓰지 않는다(§17.1). 실제 처방은 첫 스쿼트 세트를 시작할 때
 * 그 시각과 입력한 체중으로 다시 계산되므로, 48시간·날짜 경계를 넘으면 여기와 달라질 수 있다.
 */
export async function loadHomeRef5Today(input: {
  userId: string;
  planId: string;
  planTimezone: string;
  /** 설정 체중. 시작 화면의 기본값과 같다. 없으면 풀업 무게를 계산할 수 없어 미리보기를 만들지 않는다. */
  bodyweightKg: number | null;
  now: Date;
  locale: AppLocale;
}): Promise<HomeRef5Today | null> {
  const { userId, planId, bodyweightKg, locale } = input;
  const actualStartAt = input.now.toISOString();
  try {
    const started = await findRef5ResumableSession({
      userId,
      planId,
      calendarDate: ref5CalendarDate(actualStartAt, input.planTimezone),
    });
    const startedDomain = started ? readDomain(started.snapshot) : null;
    if (startedDomain) return buildHomeRef5Today(startedDomain, "started", locale);

    if (bodyweightKg === null || bodyweightKg <= 0) return null;
    const preview = await buildRef5PlanSession(
      {
        userId,
        planId,
        ref5: {
          protocolVersion: REF5_PROTOCOL_VERSION,
          actualStartAt,
          todayBodyweightKg: bodyweightKg,
          manualMicro: false,
          oapSlotReverted: false,
          startEventId: "home-preview",
        },
      },
      false,
    );
    const previewDomain = readDomain(preview.snapshot);
    return previewDomain ? buildHomeRef5Today(previewDomain, "preview", locale) : null;
  } catch (error) {
    logError("home.ref5_today_failed", { error });
    return null;
  }
}
