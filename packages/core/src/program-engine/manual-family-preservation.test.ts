import { test } from "node:test";
import assert from "node:assert/strict";
import {
  resolveManualEntry,
  applyManualRuntimeWeightOverrides,
  previewSessionExercises,
} from "./generateSession";
import { reduceProgressionState, resolveAutoProgressionProgram, type ProgressionProgram } from "../progression/reducer";

// uniform LP(greyskull/SS/SL) 커스터마이즈 보존의 핵심:
// fork는 새 slug를 받지만 programFamily가 박혀 있어, slug가 아니라 family로 무게 override가 적용된다.
// (과거엔 applyManualRuntimeWeightOverrides가 "greyskull-lp" slug에만 하드코딩 → fork에서 깨짐)

const makeExercises = () => [
  { exerciseName: "Back Squat", role: "MAIN" as const, sets: [{ reps: 5, targetWeightKg: 60 }] },
  { exerciseName: "Bench Press", role: "MAIN" as const, sets: [{ reps: 5, targetWeightKg: 40 }] },
];
// reducer가 굴린 진행 무게(workKg). 운동명→target(SQUAT/BENCH)으로 처방 세트에 덮인다.
const runtime = { targets: { SQUAT: { workKg: 102.5 }, BENCH: { workKg: 82.5 } } };

test("uniform LP fork(slug 없음, family만)에서도 무게 override 적용 — greyskull/SS/SL", () => {
  for (const family of ["greyskull-lp", "starting-strength-lp", "stronglifts-5x5"]) {
    // fork 정의: kind=manual, programFamily=family (원본 slug는 사라짐)
    const entry = resolveManualEntry({ kind: "manual", programFamily: family });
    assert.equal(entry?.family, family, `${family} entry 보존`);
    assert.equal(entry?.weightOverrideMode, "family-target");

    const out = applyManualRuntimeWeightOverrides(entry, makeExercises() as never, runtime);
    assert.equal(out[0]!.sets[0]!.targetWeightKg, 102.5, "Squat 진행 무게 적용");
    assert.equal(out[1]!.sets[0]!.targetWeightKg, 82.5, "Bench 진행 무게 적용");
  }
});

test("슬롯형(operator/asymptote)은 family-target override를 받지 않음 — 전용 플래너가 무게 계산", () => {
  for (const family of ["operator", "asymptote"]) {
    const entry = resolveManualEntry({ kind: "manual", programFamily: family });
    assert.equal(entry?.weightOverrideMode, "slotted-internal");
    const out = applyManualRuntimeWeightOverrides(entry, makeExercises() as never, runtime);
    assert.equal(out[0]!.sets[0]!.targetWeightKg, 60, "원본 세트 유지(override 미적용)");
  }
});

test("operatorStyle 마커(하위호환)도 operator entry로 해석된다", () => {
  const entry = resolveManualEntry({ kind: "manual", operatorStyle: true });
  assert.equal(entry?.family, "operator");
});

test("슬롯형(531/gzclp/texas)은 등록됐지만 family-target override는 안 받음 (전용 플래너가 무게 계산)", () => {
  for (const family of ["wendler-531", "gzclp", "texas-method"]) {
    const entry = resolveManualEntry({ kind: "manual", programFamily: family });
    assert.equal(entry?.weightOverrideMode, "slotted-internal", `${family} slotted-internal`);
    const out = applyManualRuntimeWeightOverrides(entry, makeExercises() as never, runtime);
    assert.equal(out[0]!.sets[0]!.targetWeightKg, 60, `${family} 슬롯형은 override 미적용`);
  }
});

test("미등록 family(존재하지 않는 프로그램)는 override 없이 안전 통과", () => {
  const entry = resolveManualEntry({ kind: "manual", programFamily: "nonexistent-program" });
  assert.equal(entry, null);
  const out = applyManualRuntimeWeightOverrides(entry, makeExercises() as never, runtime);
  assert.equal(out[0]!.sets[0]!.targetWeightKg, 60, "미등록은 무게 고정으로 안전 통과");
});

test("reducer가 fork(새 slug)를 programFamily로 인식해 진행을 켠다 — uniform LP + 슬롯형", () => {
  const cases: Record<string, string> = {
    "greyskull-lp": "greyskull-lp",
    "starting-strength-lp": "starting-strength-lp",
    "stronglifts-5x5": "stronglifts-5x5",
    operator: "operator",
    asymptote: "asymptote",
  };
  for (const [family, expected] of Object.entries(cases)) {
    assert.equal(
      resolveAutoProgressionProgram("custom-fork-abc123", { kind: "manual", programFamily: family }),
      expected,
      `${family} fork 진행 인식`,
    );
  }
});

// 첫 기록 전에는 runtime state가 없다. 그때도 시작할 때 정한 무게(params.trainingMaxKg)로 처방해야
// 한다 — 예전에는 시드 예시 무게가 나오고, 다음 세션은 시작 무게 기준으로 계산돼 끊겼다.
const UNIFORM_LP: ProgressionProgram[] = [
  "greyskull-lp", "starting-strength-lp", "stronglifts-5x5", "reddit-ppl", "phul",
];
const startParams = { schedule: ["A"], trainingMaxKg: { SQUAT: 40, BENCH: 31 } };
const previewFirst = (family: string, runtimeState: unknown, planParams: unknown = startParams) =>
  previewSessionExercises({
    planType: "MANUAL",
    planParams,
    runtimeState,
    rootVersion: { definition: { kind: "manual", programFamily: family, sessions: [{ key: "A", items: [
      ...makeExercises(),
      { exerciseName: "Front Squat", role: "ASSIST", sets: [{ reps: 8, targetWeightKg: 35 }] },
      { exerciseName: "Overhead Press", role: "MAIN", sets: [{ reps: 5, targetWeightKg: 42.5 }] },
    ] }] } },
    week: 1,
    day: 1,
  }).map((exercise) => exercise.sets[0]!.targetWeightKg);

test("uniform LP: 첫 기록 전 처방은 시작 무게를 쓰고, 보조·시작 무게 없는 리프트는 시드 무게를 유지", () => {
  for (const family of UNIFORM_LP) {
    // 벤치 31은 reducer와 같은 2.5kg 격자로 30.
    assert.deepEqual(previewFirst(family, null), [40, 30, 35, 42.5], family);
    // 시작 무게가 없는 플랜은 예전과 같다.
    assert.deepEqual(previewFirst(family, null, { schedule: ["A"] }), [60, 40, 35, 42.5], family);
  }
});

test("uniform LP: 진행 상태가 있으면 시작 무게보다 우선 — 진행 중인 플랜의 처방은 그대로", () => {
  const targets = {
    SQUAT: { progressionTarget: "SQUAT", workKg: 102.5 },
    BENCH: { progressionTarget: "BENCH", workKg: 82.5 },
    OHP: { progressionTarget: "OHP", workKg: 50 },
  };
  for (const family of UNIFORM_LP) {
    assert.deepEqual(previewFirst(family, { targets }), [102.5, 82.5, 35, 50], family);
  }
});

test("uniform LP: 첫 처방을 그대로 완수하면 다음 처방은 한 단계만 오른다", () => {
  for (const program of UNIFORM_LP) {
    const [squatKg] = previewFirst(program, null);
    const { nextState } = reduceProgressionState({
      program,
      previousState: {},
      planParams: { ...startParams, progressionModel: "v2" },
      logId: "first",
      sets: [1, 2, 3].map((n) => ({
        exerciseName: "Back Squat", reps: 5, weightKg: squatKg, meta: n === 3 ? { amrap: true } : {},
      })),
    });
    assert.equal(previewFirst(program, nextState)[0], 42.5, program);
  }
});

test("슬롯형·미등록 프로그램은 시작 무게 폴백을 받지 않는다", () => {
  for (const family of ["operator", "wendler-531", "gzclp", "texas-method", "madcow-5x5", "nsuns-lp", "nonexistent-program"]) {
    const entry = resolveManualEntry({ kind: "manual", programFamily: family });
    const out = applyManualRuntimeWeightOverrides(entry, makeExercises() as never, null, startParams);
    assert.equal(out[0]!.sets[0]!.targetWeightKg, 60, family);
  }
});
