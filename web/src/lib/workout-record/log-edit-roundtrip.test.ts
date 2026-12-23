import assert from "node:assert/strict";
import { test } from "node:test";

import {
  reduceProgressionState,
  type LoggedSetInput,
  type ProgressionProgram,
} from "@workout/core/progression/reducer";

import {
  addUserExercise,
  createWorkoutRecordDraft,
  createWorkoutRecordDraftFromLog,
  patchSeedExercise,
  toWorkoutLogPayload,
  type GeneratedSessionLike,
  type WorkoutLogPayload,
} from "./model";

// 저장한 기록을 열어 그대로 다시 저장하면 판정도 그대로여야 한다. 편집 초안은 기록의 세트와 처방
// 스냅샷을 합쳐 만드는데, 판정이 읽는 표식 하나라도 빠지면 미달한 날이 성공으로 바뀐다(2026-12-23).

const SQUAT = "High-Bar Back Squat";

function session(exercises: Record<string, unknown>[]): GeneratedSessionLike {
  return {
    id: "session",
    planId: "plan",
    sessionKey: "2026-09-01",
    snapshot: { sessionKey: "2026-09-01", sessionDate: "2026-09-01", week: 1, day: 1, exercises },
  };
}

function reopenAndSave(generated: GeneratedSessionLike, saved: WorkoutLogPayload) {
  const draft = createWorkoutRecordDraftFromLog(
    {
      id: "log",
      planId: "plan",
      generatedSessionId: generated.id ?? null,
      performedAt: "2026-09-01T09:00:00.000Z",
      sets: saved.sets,
      generatedSession: generated,
    },
    "Plan",
  );
  return toWorkoutLogPayload(draft, {});
}

function squatDecision(program: ProgressionProgram, payload: WorkoutLogPayload) {
  const result = reduceProgressionState({
    program,
    previousState: null,
    planParams: { progressionModel: "v2", trainingMaxKg: { SQUAT: 80 } },
    sets: payload.sets as LoggedSetInput[],
    logId: "log",
  });
  return result.nextState.targets.SQUAT!;
}

const fixedRepSquat = {
  exerciseName: SQUAT,
  role: "MAIN",
  progressionTarget: "SQUAT",
  progressionKey: null,
  enforcePlannedReps: true,
  sets: [5, 5, 5].map((reps) => ({ reps, targetWeightKg: 80 })),
};

for (const program of ["starting-strength-lp", "stronglifts-5x5", "reddit-ppl", "phul"] as const) {
  test(`${program}: 처방 횟수를 못 채운 날은 기록을 고쳐 저장해도 미달이다`, () => {
    const generated = session([fixedRepSquat]);
    const draft = createWorkoutRecordDraft(generated, "Plan");
    const missed = patchSeedExercise(draft, draft.seedExercises[0]!.id, { set: { repsPerSet: [5, 5, 3] } });
    const saved = toWorkoutLogPayload(missed, {});
    const resaved = reopenAndSave(generated, saved);

    assert.equal(squatDecision(program, saved).workKg, 80);
    assert.deepEqual(resaved.sets, saved.sets);
    assert.deepEqual(squatDecision(program, resaved), squatDecision(program, saved));
  });
}

test("같은 운동이 메인과 보조로 두 번 처방되면 편집해도 각자의 표식을 지킨다", () => {
  const generated = session([
    { exerciseName: SQUAT, role: "MAIN", progressionTarget: "SQUAT",
      sets: [{ reps: 5, targetWeightKg: 60 }, { reps: 5, targetWeightKg: 65 }, { reps: 5, targetWeightKg: 75, amrap: true }] },
    { exerciseName: SQUAT, role: "ASSIST", progressionTarget: "SQUAT",
      sets: [10, 10, 10].map((reps) => ({ reps, targetWeightKg: 45 })) },
  ]);
  const saved = toWorkoutLogPayload(createWorkoutRecordDraft(generated, "Plan"), {});

  assert.equal(saved.sets[2]!.meta?.amrap, true);
  assert.equal(saved.sets[5]!.meta?.progressionExcluded, true);
  assert.deepEqual(reopenAndSave(generated, saved).sets, saved.sets);

  // 메인을 빼고 보조만 기록한 날: 보조가 메인 자리를 물려받아 판정에 들어가면 안 된다.
  const assistOnly = { ...saved, sets: saved.sets.slice(3) };
  assert.deepEqual(reopenAndSave(generated, assistOnly).sets, assistOnly.sets);
});

test("직접 추가한 같은 이름의 운동은 편집해도 추가 운동으로 남는다", () => {
  const generated = session([fixedRepSquat]);
  const draft = addUserExercise(createWorkoutRecordDraft(generated, "Plan"), {
    exerciseName: SQUAT,
    weightKg: 40,
    repsPerSet: [3, 3, 3],
    memo: "",
  });
  const saved = toWorkoutLogPayload(draft, {});

  assert.equal(saved.sets.at(-1)!.isExtra, true);
  assert.deepEqual(reopenAndSave(generated, saved).sets, saved.sets);
});
