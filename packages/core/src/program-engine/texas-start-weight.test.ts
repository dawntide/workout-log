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
