import type { PlanParams } from "../program-dsl/plan-params";

type ScheduleParams = Pick<PlanParams, "schedule"> | Record<string, unknown> | null | undefined;

function readSchedule(params: ScheduleParams): unknown[] {
  const schedule = (params as { schedule?: unknown } | null | undefined)?.schedule;
  return Array.isArray(schedule) ? schedule : [];
}

/**
 * MANUAL 플랜의 한 주 세션 수. 보통은 일정 길이가 곧 한 주다. 주기가 여러 주인 프로그램(Texas Method
 * 격주 구성: 6세션, 주 3회)만 `sessionsPerWeek`가 일정 길이를 나누어떨어지게 쪼갠다. 그 밖의 값은
 * 무시해 기존 플랜의 주차 계산이 바뀌지 않게 한다. 일정이 없으면 null.
 */
export function scheduleSessionsPerWeek(params: ScheduleParams): number | null {
  const length = readSchedule(params).length;
  if (length === 0) return null;
  const perWeek = Number((params as { sessionsPerWeek?: unknown }).sessionsPerWeek);
  return Number.isInteger(perWeek) && perWeek > 0 && length % perWeek === 0 ? perWeek : length;
}

/** (주차, 일차)에 해당하는 일정 칸. 주기가 한 주면 주차와 무관하다. */
export function scheduleKeyFor(params: ScheduleParams, week: number, day: number): unknown {
  const schedule = readSchedule(params);
  const perWeek = scheduleSessionsPerWeek(params);
  if (perWeek === null) return null;
  return schedule[((week - 1) * perWeek + ((day - 1) % perWeek)) % schedule.length];
}
