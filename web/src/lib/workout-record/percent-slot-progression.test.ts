import assert from "node:assert/strict";
import { test } from "node:test";

import { plannedExercisesFromSlottedLpManualSession } from "@workout/core/program-engine/generateSession";
import { exerciseSlotKey } from "@workout/core/program-store/program-registry";
import { madcowIntensitySets, madcowVolumeSets } from "@workout/core/program-store/madcow-blueprint";
import { nsunsT1Sets, nsunsT2Sets } from "@workout/core/program-store/nsuns-blueprint";
import {
  extractTrainingMaxOverridesFromState,
  reduceProgressionState,
  type LoggedSetInput,
  type ProgressionProgram,
} from "@workout/core/progression/reducer";

import {
  createWorkoutRecordDraft,
  createWorkoutRecordDraftFromLog,
  patchSeedExercise,
  toWorkoutLogPayload,
  type GeneratedSessionLike,
} from "./model";

// Madcow·nSuns는 한 운동의 기준 무게를 EX_ 키 하나로 여러 요일이 공유한다. 처방 → 기록 저장 →
// 판정 → 다음 처방이 같은 키로 이어져야 성공이 무게로 돌아온다. 단계별 테스트는 모두 통과하는데
// 저장 단계가 키를 빠뜨려 무게가 영영 오르지 않던 회귀(2026-12-23)를 사슬 전체로 고정한다.

type Row = { name: string; driver: boolean; sets: unknown[] };

const SQUAT = "High-Bar Back Squat";

function session(program: ProgressionProgram, key: string, rows: Row[], trainingMaxKg: Record<string, number>) {
  const exercises = plannedExercisesFromSlottedLpManualSession(
    {
      key,
      items: rows.map((row) => ({
        exerciseName: row.name,
        slot: { sessionKey: key, progressionKey: exerciseSlotKey(row.name), startWeightKg: 60, driver: row.driver },
        sets: row.sets,
      })),
    },
    { trainingMaxKg },
    {},
    program,
  );
  return {
    id: `session-${key}`,
    planId: "plan",
    sessionKey: `2026-09-01@${key}`,
    snapshot: { sessionKey: `2026-09-01@${key}`, sessionDate: "2026-09-01", week: 1, day: 1, exercises },
  } satisfies GeneratedSessionLike;
}

function baseline(generated: ReturnType<typeof session>, name: string) {
  const exercise = generated.snapshot.exercises.find((row) => row.exerciseName === name)!;
  return Math.max(...exercise.sets.map((set) => set.targetWeightKg ?? 0));
}

function reduce(
  program: ProgressionProgram,
  payload: ReturnType<typeof toWorkoutLogPayload>,
  trainingMaxKg: Record<string, number>,
  previousState: unknown = null,
) {
  return reduceProgressionState({
    program,
    previousState,
    planParams: { trainingMaxKg },
    sets: payload.sets as LoggedSetInput[],
    logId: "log",
  });
}

test("madcow: 금요일 성공이 다음 주 처방 무게로 이어진다", () => {
  const tm = { [exerciseSlotKey(SQUAT)]: 80, SQUAT: 80 };
  const rows = (sets: unknown[], driver: boolean): Row[] => [{ name: SQUAT, driver, sets }];
  const friday = session("madcow-5x5", "F", rows(madcowIntensitySets(), true), tm);

  const result = reduce("madcow-5x5", toWorkoutLogPayload(createWorkoutRecordDraft(friday, "M"), {}), tm);
  const next = session("madcow-5x5", "M", rows(madcowVolumeSets(), false), {
    ...tm,
    ...extractTrainingMaxOverridesFromState(result.nextState),
  });

  assert.equal(baseline(friday, SQUAT), 82.5); // 80 × 102.5% 트리플
  assert.equal(baseline(next, SQUAT), 82.5); // 다음 월요일 탑세트
});

test("madcow: 처방 횟수를 못 채운 금요일은 실패로 판정된다", () => {
  const tm = { [exerciseSlotKey(SQUAT)]: 80 };
  const friday = session("madcow-5x5", "F", [{ name: SQUAT, driver: true, sets: madcowIntensitySets() }], tm);
  const draft = createWorkoutRecordDraft(friday, "M");
  const missed = patchSeedExercise(draft, draft.seedExercises[0]!.id, { set: { repsPerSet: [5, 5, 5, 5, 2, 8] } });

  const result = reduce("madcow-5x5", toWorkoutLogPayload(missed, {}), tm);

  assert.equal(result.targetDecisions[0]!.eventType, "HOLD");
  assert.equal(result.nextState.targets[exerciseSlotKey(SQUAT)]!.workKg, 80);
});

test("nsuns: 같은 부위의 다른 운동은 따로 판정되고 각자의 TM이 오른다", () => {
  const bench = "Bench Press";
  const closeGrip = "Close-Grip Bench Press";
  const tm = { [exerciseSlotKey(bench)]: 90, [exerciseSlotKey(closeGrip)]: 70, BENCH: 90 };
  const day = session(
    "nsuns-lp",
    "D5",
    [
      { name: bench, driver: true, sets: nsunsT1Sets("bench") },
      { name: closeGrip, driver: true, sets: nsunsT2Sets() },
    ],
    tm,
  );
  const draft = createWorkoutRecordDraft(day, "N");
  // 벤치 95% AMRAP은 4회(+5kg), 클로즈그립은 마지막 세트 미달(홀드).
  let edited = patchSeedExercise(draft, draft.seedExercises[0]!.id, { set: { repsPerSet: [5, 3, 4, 3, 5, 3, 5, 3, 5] } });
  edited = patchSeedExercise(edited, draft.seedExercises[1]!.id, { set: { repsPerSet: [5, 5, 3, 5, 7, 4, 6, 5] } });

  const targets = reduce("nsuns-lp", toWorkoutLogPayload(edited, {}), tm).nextState.targets;

  assert.equal(targets[exerciseSlotKey(bench)]!.workKg, 95);
  assert.equal(targets[exerciseSlotKey(closeGrip)]!.workKg, 70);
  assert.equal(targets[exerciseSlotKey(closeGrip)]!.failureStreak, 1);
});

test("저장한 기록을 다시 편집해도 진행 키가 남아 판정이 그대로다", () => {
  const tm = { [exerciseSlotKey(SQUAT)]: 80 };
  const friday = session("madcow-5x5", "F", [{ name: SQUAT, driver: true, sets: madcowIntensitySets() }], tm);
  const saved = toWorkoutLogPayload(createWorkoutRecordDraft(friday, "M"), {});
  const reopened = createWorkoutRecordDraftFromLog(
    {
      id: "log",
      planId: "plan",
      generatedSessionId: friday.id,
      performedAt: "2026-09-01T09:00:00.000Z",
      sets: saved.sets,
      generatedSession: friday,
    },
    "M",
  );
  const resaved = toWorkoutLogPayload(reopened, {});

  assert.deepEqual(resaved.sets.map((set) => set.meta), saved.sets.map((set) => set.meta));
  assert.equal(reduce("madcow-5x5", resaved, tm).nextState.targets[exerciseSlotKey(SQUAT)]!.workKg, 82.5);
});

test("키 없이 저장된 옛 기록 뒤에는 마지막으로 처방한 무게에서 이어진다", () => {
  const key = exerciseSlotKey(SQUAT);
  const oldState = {
    cycle: 1, week: 3, day: 3, lastAppliedLogId: null,
    targets: { SQUAT: { progressionTarget: "SQUAT", workKg: 85, successStreak: 2, failureStreak: 0 } },
  };
  // EX_ 값이 있는 플랜은 처방이 80에 멈춰 있었고, family 값만 있는 플랜은 85까지 올랐다.
  for (const [tm, lastBaseline] of [[{ [key]: 80, SQUAT: 80 }, 80], [{ SQUAT: 80 }, 85]] as const) {
    const merged = { ...tm, ...extractTrainingMaxOverridesFromState(oldState) };
    const friday = session("madcow-5x5", "F", [{ name: SQUAT, driver: true, sets: madcowVolumeSets() }], merged);
    assert.equal(baseline(friday, SQUAT), lastBaseline);

    const result = reduce("madcow-5x5", toWorkoutLogPayload(createWorkoutRecordDraft(friday, "M"), {}), tm, oldState);
    assert.equal(result.nextState.targets[key]!.workKg, lastBaseline + 2.5);
  }
});
