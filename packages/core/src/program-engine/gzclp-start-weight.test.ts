import { test } from "node:test";
import assert from "node:assert/strict";
import { previewSessionExercises } from "./generateSession";
import { reduceProgressionState } from "../progression/reducer";
import { extractOneRmTargetsFromTemplate, type ProgramTemplate } from "../program-store/model";

// GZCLP 첫 처방 = 1RM × 단계 비율(T1 75%, T2 55%). 예전에는 첫 처방이 시드 예시 무게였고, 다음 처방은
// 넣은 1RM을 슬롯 무게로 읽어 1RM 위로 튀었다(벤치 1RM 100: T2 60 → 102.5, 랫풀다운 45 → 100).

const row = (exerciseName: string, count: number, reps: number, targetWeightKg: number | null, note: string) => ({
  exerciseName,
  sets: Array.from({ length: count }, () => ({ reps, note, ...(targetWeightKg ? { targetWeightKg } : {}) })),
});
// 운영 시드와 같은 모양: slot 메타 없이 note로만 단계를 표시한다.
const sessions = [
  { key: "D1", items: [row("High-Bar Back Squat", 5, 3, 100, "T1 main"), row("Bench Press", 3, 10, 60, "T2 volume"), row("Lat Pulldown", 3, 15, 45, "T3")] },
  { key: "D2", items: [row("Overhead Press", 5, 3, 52.5, "T1 main"), row("Deadlift", 3, 8, 110, "T2 volume"), row("Barbell Row", 3, 15, 50, "T3")] },
  { key: "D3", items: [row("Bench Press", 5, 3, 75, "T1 main"), row("High-Bar Back Squat", 3, 10, 90, "T2 volume"), row("Pull-Up", 3, 10, null, "T3")] },
  { key: "D4", items: [row("Deadlift", 5, 3, 140, "T1 main"), row("Overhead Press", 3, 10, 42.5, "T2 volume"), row("Leg Press", 3, 15, 140, "T3")] },
];
const startParams = {
  schedule: ["D1", "D2", "D3", "D4"],
  progressionModel: "v2",
  trainingMaxKg: { SQUAT: 120, BENCH: 100, OHP: 60, DEADLIFT: 150, PULL: 100 },
};

function plan(day: number, runtimeState: unknown, planParams: unknown = startParams, family = "gzclp") {
  return previewSessionExercises({
    planType: "MANUAL",
    planParams,
    runtimeState,
    rootVersion: { definition: { kind: "manual", programFamily: family, sessions } },
    week: 1,
    day,
  });
}
const weights = (exercises: ReturnType<typeof plan>) => exercises.map((e) => e.sets[0]!.targetWeightKg ?? null);

function perform(
  exercises: ReturnType<typeof plan>,
  previousState: unknown,
  override: (name: string, set: { reps: number; weightKg: number }) => { reps: number; weightKg: number } = (_, s) => s,
  planParams: unknown = startParams,
) {
  return reduceProgressionState({
    program: "gzclp",
    previousState,
    planParams,
    logId: "log",
    sets: exercises.flatMap((exercise) =>
      exercise.sets.map((set) => ({
        exerciseName: exercise.exerciseName,
        ...override(exercise.exerciseName, { reps: set.reps ?? 0, weightKg: set.targetWeightKg ?? 0 }),
        meta: {
          plannedRef: {
            progressionKey: exercise.progressionKey,
            progressionTarget: exercise.progressionTarget,
            reps: set.reps,
            ...(set.amrap ? { amrap: true } : {}),
          },
        },
      })),
    ),
  }).nextState;
}

test("gzclp: 첫 처방은 T1 1RM×75%, T2 1RM×55%이고 T3는 시드 예시 무게다", () => {
  assert.deepEqual(weights(plan(1, null)), [90, 55, 45]);
  assert.deepEqual(weights(plan(2, null)), [45, 82.5, 50]);
  assert.deepEqual(weights(plan(3, null)), [75, 65, null]);
  assert.deepEqual(weights(plan(4, null)), [112.5, 32.5, 140]);
});

test("gzclp: 첫 처방을 완수하면 다음 처방은 한 단계만 오른다(1RM으로 튀지 않는다)", () => {
  const state = perform(plan(1, null), {});
  // 스쿼트 +5, 벤치 +2.5. T3는 AMRAP 15회라 유지.
  assert.deepEqual(weights(plan(1, state)), [95, 57.5, 45]);
  // 아직 하지 않은 D3의 벤치 T1·스쿼트 T2는 첫 처방 그대로다.
  assert.deepEqual(weights(plan(3, state)), [75, 65, null]);
});

test("gzclp: T1 실패는 첫 처방 무게를 유지한 채 6×2로 내려간다", () => {
  const state = perform(plan(1, null), {}, (name, set) =>
    name === "High-Bar Back Squat" ? { ...set, reps: 2 } : set,
  );
  const next = plan(1, state);
  assert.equal(next[0]!.sets.length, 6);
  assert.equal(next[0]!.sets[0]!.targetWeightKg, 90);
});

test("gzclp: T3는 그날 든 무게에서 이어지고, 마지막 세트 25회에서만 오른다", () => {
  const state = perform(plan(1, null), {}, (name, set) =>
    name === "Lat Pulldown" ? { reps: 25, weightKg: 50 } : set,
  );
  assert.equal(weights(plan(1, state))[2], 52.5);
});

test("gzclp: 진행 상태와 1RM 없는 플랜의 처방은 그대로다", () => {
  const state = {
    targets: {
      D1_s0: { progressionTarget: "SQUAT", workKg: 107.5 },
      D1_s1: { progressionTarget: "BENCH", workKg: 62.5 },
      D1_s2: { progressionTarget: "PULL", workKg: 47.5 },
    },
  };
  assert.deepEqual(weights(plan(1, state)), [107.5, 62.5, 47.5]);
  const noOneRm = { schedule: startParams.schedule, progressionModel: "v2" };
  assert.deepEqual(weights(plan(1, null, noOneRm)), [100, 60, 45]);
  assert.deepEqual(weights(plan(1, perform(plan(1, null, noOneRm), {}, undefined, noOneRm), noOneRm)), [105, 62.5, 45]);
});

test("texas-method는 이 비율을 쓰지 않는다", () => {
  assert.deepEqual(weights(plan(1, null, startParams, "texas-method")), [100, 60, 45]);
});

const templateOf = (slug: string, definition: unknown) =>
  ({ id: slug, slug, name: slug, type: "MANUAL", visibility: "PUBLIC", description: null, tags: [],
    latestVersion: { id: `${slug}-v1`, version: 1, definition, defaults: {} } }) as unknown as ProgramTemplate;

test("gzclp 시작 화면은 T1·T2 리프트의 1RM만 묻고, 단계별 첫 처방 비율을 함께 준다", () => {
  const both = [{ tier: "T1", percent: 0.75 }, { tier: "T2", percent: 0.55 }];
  assert.deepEqual(
    extractOneRmTargetsFromTemplate(templateOf("gzclp", { kind: "manual", sessions })).map((t) => [t.key, t.firstLoads]),
    [["SQUAT", both], ["BENCH", both], ["OHP", both], ["DEADLIFT", both]],
  );
});

test("단순 LP: 첫 처방 안내는 1RM을 실제로 쓰는 메인 운동에만 붙는다", () => {
  const targets = extractOneRmTargetsFromTemplate(templateOf("reddit-ppl-6day", {
    kind: "manual",
    sessions: [{ key: "D1", items: [
      { exerciseName: "Incline Dumbbell Bench Press", role: "ASSIST", sets: [{ reps: 10 }] },
      { exerciseName: "Bench Press", role: "MAIN", sets: [{ reps: 5 }] },
      { exerciseName: "Lateral Raise", role: "ASSIST", sets: [{ reps: 15 }] },
      { exerciseName: "Power Clean", sets: [{ reps: 3 }] },
    ] }],
  }));
  assert.deepEqual(targets.map((t) => [t.key, t.firstLoads]), [
    ["BENCH", [{ tier: null, percent: 1 }]],
    ["EX_LATERAL_RAISE", undefined],
    ["EX_POWER_CLEAN", undefined],
  ]);
});
