import { test } from "node:test";
import assert from "node:assert/strict";
import { previewSessionExercises } from "./generateSession";
import { reduceProgressionState } from "../progression/reducer";
import { extractOneRmTargetsFromTemplate, type ProgramTemplate } from "../program-store/model";

// Texas Method 첫 주 = 1RM × 요일 비율(볼륨 76.5%, 회복 68%, 강도 85%). 예전에는 첫 주가 시드 예시
// 무게였고, 첫 강도일 다음에는 넣은 1RM을 강도일 무게로 읽어 1RM보다 무거운 5회가 나왔다
// (스쿼트 1RM 100: 볼륨 120·강도 130 → 다음 주 볼륨 92.5·강도 102.5).
// 강도일에 없는 로우·OHP는 자기 요일 기록으로 매주 진행한다. 예전에는 판정에서 빠져 계속 같은 무게였다.

const row = (exerciseName: string, count: number, reps: number, targetWeightKg: number | null, note: string) => ({
  exerciseName,
  sets: Array.from({ length: count }, () => ({ reps, note, ...(targetWeightKg ? { targetWeightKg } : {}) })),
});
const sessions = [
  { key: "V", items: [row("High-Bar Back Squat", 5, 5, 120, "volume day"), row("Bench Press", 5, 5, 85, "volume day"), row("Barbell Row", 5, 5, 75, "volume day")] },
  { key: "R", items: [row("High-Bar Back Squat", 2, 5, 95, "recovery day"), row("Overhead Press", 3, 5, 55, "recovery day"), row("Pull-Up", 3, 8, null, "recovery day")] },
  { key: "I", items: [row("High-Bar Back Squat", 1, 5, 130, "intensity top set"), row("Bench Press", 1, 5, 92.5, "intensity top set"), row("Deadlift", 1, 5, 150, "intensity top set")] },
];
const startParams: Record<string, unknown> = {
  schedule: ["V", "R", "I"],
  progressionModel: "v2",
  trainingMaxKg: { SQUAT: 100, BENCH: 80, PULL: 70, OHP: 50, DEADLIFT: 120 },
};

const plan = (day: number, runtimeState: unknown, planParams: unknown = startParams) =>
  previewSessionExercises({
    planType: "MANUAL",
    planParams,
    runtimeState,
    rootVersion: { definition: { kind: "manual", programFamily: "texas-method", sessions } },
    week: 1,
    day,
  });
const weights = (exercises: ReturnType<typeof plan>) => exercises.map((e) => e.sets[0]!.targetWeightKg ?? null);

const perform = (
  exercises: ReturnType<typeof plan>,
  previousState: unknown,
  planParams: unknown = startParams,
  repsFor: (name: string, reps: number) => number = (_, reps) => reps,
) => judge(exercises, previousState, planParams, repsFor).nextState;

const judge = (
  exercises: ReturnType<typeof plan>,
  previousState: unknown,
  planParams: unknown = startParams,
  repsFor: (name: string, reps: number) => number = (_, reps) => reps,
) =>
  reduceProgressionState({
    program: "texas-method",
    previousState,
    planParams,
    logId: "log",
    sets: exercises.flatMap((exercise) =>
      exercise.sets.map((set) => ({
        exerciseName: exercise.exerciseName,
        reps: repsFor(exercise.exerciseName, set.reps ?? 0),
        weightKg: set.targetWeightKg ?? 0,
        // 저장 경로(toWorkoutLogPayload)와 같은 메타.
        meta: exercise.skipProgression
          ? { progressionExcluded: true }
          : { plannedRef: { progressionKey: exercise.progressionKey, progressionTarget: exercise.progressionTarget, reps: set.reps } },
      })),
    ),
  });

test("texas: 첫 주는 1RM의 볼륨 76.5%·회복 68%·강도 85%이고 풀업은 맨몸 그대로다", () => {
  assert.deepEqual(weights(plan(1, null)), [77.5, 60, 52.5]);
  assert.deepEqual(weights(plan(2, null)), [67.5, 35, null]);
  assert.deepEqual(weights(plan(3, null)), [85, 67.5, 102.5]);
});

test("texas: 첫 강도일을 완수하면 한 단계만 오르고, 볼륨·회복일이 따라온다(1RM으로 튀지 않는다)", () => {
  let state: unknown = {};
  for (const day of [1, 2]) state = perform(plan(day, state), state);
  // 볼륨·회복일 기록은 강도일 첫 처방을 바꾸지 않는다.
  assert.deepEqual(weights(plan(3, state)), [85, 67.5, 102.5]);
  state = perform(plan(3, state), state);
  assert.deepEqual(weights(plan(3, state)), [87.5, 70, 107.5]);
  // 스쿼트·벤치는 강도일×0.9/0.8, 강도일이 없는 로우·OHP는 자기 요일에서 한 단계 오른다.
  assert.deepEqual(weights(plan(1, state)), [80, 62.5, 55]);
  assert.deepEqual(weights(plan(2, state)), [70, 37.5, null]);
});

test("texas: 강도일이 없는 로우·OHP는 매주 한 번 자기 기록으로 판정하고, 미달 3주 연속이면 10% 내린다", () => {
  const miss = (name: string, reps: number) => (name === "Barbell Row" ? reps - 1 : reps);
  const volume = judge(plan(1, null), {});
  assert.deepEqual(
    volume.targetDecisions.map((d) => [d.key, d.reason, d.after.workKg]),
    [["V_s2", "increase:weekly-slot:+2.5kg", 55]], // 스쿼트·벤치는 강도일이 판정하므로 빠진다
  );
  let state: unknown = volume.nextState;
  const reasons: string[] = [];
  for (let week = 0; week < 3; week += 1) {
    const result = judge(plan(1, state), state, startParams, miss);
    reasons.push(result.targetDecisions[0]!.reason);
    state = result.nextState;
  }
  assert.deepEqual(reasons, ["hold:slot-fail", "hold:slot-fail", "reset:slot-fail:*0.9"]);
  assert.equal(weights(plan(1, state))[2], 50); // 55 × 0.9 = 49.5

  // 풀업은 맨몸이라 판정하지 않는다.
  assert.deepEqual(judge(plan(2, null), {}).targetDecisions.map((d) => d.key), ["R_s1"]);
});

test("texas: 로우를 판정에서 뺀 채 저장된 옛 기록은 처방을 바꾸지 않고, 다음 성공부터 오른다", () => {
  const old = plan(1, null).map((exercise) => ({ ...exercise, progressionKey: null, skipProgression: true }));
  const state = perform(old, {});
  assert.equal(weights(plan(1, state))[2], 52.5);
  assert.equal(weights(plan(1, perform(plan(1, state), state)))[2], 55);
});

test("texas: 커스터마이즈로 강도일에 넣은 리프트는 다른 요일에서 따로 오르지 않는다", () => {
  const custom = sessions.map((session) =>
    session.key === "I" ? { ...session, items: [...session.items, row("Overhead Press", 1, 5, 60, "intensity top set")] } : session,
  );
  const recovery = previewSessionExercises({
    planType: "MANUAL", planParams: startParams, runtimeState: null, week: 1, day: 2,
    rootVersion: { definition: { kind: "manual", programFamily: "texas-method", sessions: custom } },
  });
  assert.equal(recovery[1]!.skipProgression, true);
  assert.equal(recovery[1]!.progressionKey, null);
});

test("texas: 첫 강도일 실패는 첫 처방 무게를 유지한다", () => {
  const state = perform(plan(3, null), {}, startParams, (name, reps) => (name === "High-Bar Back Squat" ? 3 : reps));
  assert.deepEqual(weights(plan(3, state)), [85, 70, 107.5]);
});

test("texas: 요일별 독립 진행인 예전 플랜(v2 아님)도 요일 비율에서 시작한다", () => {
  const legacy = { ...startParams, progressionModel: undefined };
  assert.deepEqual(weights(plan(1, null, legacy)), [77.5, 60, 52.5]);
  const state = perform(plan(1, null, legacy), {}, legacy);
  // 옛 규칙은 3회 성공마다 증량하므로 첫 성공 뒤에는 같은 무게다. 1RM(100)으로 튀지 않는다.
  assert.deepEqual(weights(plan(1, state, legacy)), [77.5, 60, 52.5]);
});

test("texas: 진행 상태와 1RM 없는 플랜의 처방은 그대로다", () => {
  const state = { targets: {
    I_s0: { progressionTarget: "SQUAT", workKg: 110 },
    I_s1: { progressionTarget: "BENCH", workKg: 90 },
    I_s2: { progressionTarget: "DEADLIFT", workKg: 140 },
  } };
  assert.deepEqual(weights(plan(3, state)), [110, 90, 140]);
  assert.deepEqual(weights(plan(1, state)).slice(0, 2), [100, 80]);
  const noOneRm = { schedule: ["V", "R", "I"], progressionModel: "v2" };
  assert.deepEqual([1, 2, 3].map((day) => weights(plan(day, null, noOneRm))), [[120, 85, 75], [95, 55, null], [130, 92.5, 150]]);
});

test("texas 시작 화면: 리프트마다 실제로 쓰는 요일의 첫 처방 비율을 준다", () => {
  const template = { id: "t", slug: "texas-method", name: "t", type: "MANUAL", visibility: "PUBLIC", description: null, tags: [],
    latestVersion: { id: "v", version: 1, definition: { kind: "manual", sessions }, defaults: {} } } as unknown as ProgramTemplate;
  assert.deepEqual(
    extractOneRmTargetsFromTemplate(template).map((t) => [t.key, t.firstLoads?.map((load) => load.tier)]),
    [
      ["SQUAT", ["volume", "recovery", "intensity"]],
      ["BENCH", ["volume", "intensity"]],
      ["PULL", ["volume"]],
      ["OHP", ["recovery"]],
      ["DEADLIFT", ["intensity"]],
    ],
  );
});

// ── 버전 2: 벤치와 오버헤드프레스를 격주로 맞바꾸는 2주 주기(Starting Strength 원문) ──
// 홀수 주는 벤치가 볼륨·강도일, 프레스가 회복일이고 짝수 주는 반대다. 스쿼트·데드리프트·로우는 매주 나오므로
// 짝수 주 슬롯이 홀수 주의 진행 키를 이어 쓴다.
const shared = (item: ReturnType<typeof row>, progressionKey: string, texasRole: string) => ({
  ...item,
  slot: { progressionKey, texasRole, startWeightKg: item.sets[0]!.targetWeightKg },
});
const biweeklySessions = [
  { key: "V", items: sessions[0]!.items },
  { key: "R", items: sessions[1]!.items },
  { key: "I", items: sessions[2]!.items },
  { key: "V2", items: [row("High-Bar Back Squat", 5, 5, 120, "volume day"), row("Overhead Press", 5, 5, 60, "volume day"), shared(row("Barbell Row", 5, 5, 75, "volume day"), "V_s2", "volume")] },
  { key: "R2", items: [row("High-Bar Back Squat", 2, 5, 95, "recovery day"), row("Bench Press", 3, 5, 75, "recovery day"), row("Pull-Up", 3, 8, null, "recovery day")] },
  { key: "I2", items: [shared(row("High-Bar Back Squat", 1, 5, 130, "intensity top set"), "I_s0", "intensity"), row("Overhead Press", 1, 5, 67.5, "intensity top set"), shared(row("Deadlift", 1, 5, 150, "intensity top set"), "I_s2", "intensity")] },
];
const biweeklyParams = { ...startParams, schedule: biweeklySessions.map((s) => s.key), sessionsPerWeek: 3 };
const biweeklyPlan = (week: number, day: number, runtimeState: unknown) =>
  previewSessionExercises({
    planType: "MANUAL", planParams: biweeklyParams, runtimeState, week, day,
    rootVersion: { definition: { kind: "manual", programFamily: "texas-method", schedule: { sessionsPerWeek: 3 }, sessions: biweeklySessions } },
  });

/** weeks주를 순서대로 수행하고 주마다 운동별 처방 무게를 모은다. */
const runBiweekly = (weeks: number, repsFor?: (week: number, name: string, reps: number) => number) => {
  let state: unknown = {};
  const log: Record<string, number | null>[] = [];
  for (let week = 1; week <= weeks; week += 1) {
    const prescribed: Record<string, number | null> = {};
    for (const [index, dayName] of ["V", "R", "I"].entries()) {
      const exercises = biweeklyPlan(week, index + 1, state);
      for (const exercise of exercises) prescribed[`${dayName} ${exercise.exerciseName}`] = exercise.sets[0]!.targetWeightKg ?? null;
      state = perform(exercises, state, biweeklyParams, (name, reps) => repsFor?.(week, name, reps) ?? reps);
      const { week: w, day: d } = state as { week: number; day: number };
      assert.deepEqual([w, d], index === 2 ? [week + 1, 1] : [week, index + 2]);
    }
    log.push(prescribed);
  }
  return log;
};
const series = (log: Record<string, number | null>[], key: string) => log.map((week) => week[key]);

test("texas 격주: 벤치와 오버헤드프레스가 볼륨·강도일과 회복일을 매주 맞바꾼다", () => {
  const log = runBiweekly(6);
  // 자기 강도일을 채운 뒤에만 2.5kg 오르므로 2주에 한 번이다.
  assert.deepEqual(series(log, "V Bench Press"), [60, undefined, 62.5, undefined, 65, undefined]);
  assert.deepEqual(series(log, "R Bench Press"), [undefined, 55, undefined, 57.5, undefined, 60]);
  assert.deepEqual(series(log, "I Bench Press"), [67.5, undefined, 70, undefined, 72.5, undefined]);
  // 프레스 회복일도 프레스 자신의 강도일 무게에서 파생된다.
  assert.deepEqual(series(log, "R Overhead Press"), [35, undefined, 35, undefined, 37.5, undefined]);
  assert.deepEqual(series(log, "V Overhead Press"), [undefined, 37.5, undefined, 40, undefined, 42.5]);
  assert.deepEqual(series(log, "I Overhead Press"), [undefined, 42.5, undefined, 45, undefined, 47.5]);
});

test("texas 격주: 매주 나오는 스쿼트·데드리프트·로우는 두 주가 한 무게를 이어 매주 오른다", () => {
  const log = runBiweekly(4);
  assert.deepEqual(series(log, "I High-Bar Back Squat"), [85, 87.5, 90, 92.5]);
  assert.deepEqual(series(log, "V High-Bar Back Squat"), [77.5, 80, 80, 82.5]); // 강도일×0.9
  assert.deepEqual(series(log, "I Deadlift"), [102.5, 107.5, 112.5, 117.5]);
  assert.deepEqual(series(log, "V Barbell Row"), [52.5, 55, 57.5, 60]);
});

test("texas 격주: 스쿼트 3주 연속 미달은 홀수·짝수 주를 이어서 세고, 프레스 판정은 강도일 문구를 쓴다", () => {
  const log = runBiweekly(4, (_week, name, reps) => (name === "High-Bar Back Squat" && reps === 5 ? 3 : reps));
  assert.deepEqual(series(log, "I High-Bar Back Squat"), [85, 85, 85, 77.5]); // 85 × 0.9 = 76.5
  const press = judge(biweeklyPlan(2, 3, {}), {}, biweeklyParams).targetDecisions.find((d) => d.progressionTarget === "OHP");
  assert.deepEqual([press?.key, press?.reason], ["I2_s1", "increase:weekly:+2.5kg"]);
});
