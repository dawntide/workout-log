import assert from "node:assert/strict";
import test from "node:test";

import { progressionExerciseNamesFromDefinition } from "./target-exercise-names";

test("Greyskull 정의: PULL은 Barbell Row", () => {
  const names = progressionExerciseNamesFromDefinition({
    kind: "manual",
    sessions: [
      { key: "A", items: [{ exerciseName: "High-Bar Back Squat" }, { exerciseName: "Bench Press" }, { exerciseName: "Barbell Row" }] },
      { key: "B", items: [{ exerciseName: "High-Bar Back Squat" }, { exerciseName: "Overhead Press" }, { exerciseName: "Deadlift" }] },
    ],
  });
  assert.equal(names.PULL, "Barbell Row");
  assert.equal(names.BENCH, "Bench Press");
});

test("항목의 progressionTarget이 종목명 매핑보다 우선", () => {
  const names = progressionExerciseNamesFromDefinition({
    sessions: [{ items: [{ exerciseName: "Pendlay Row", progressionTarget: "pull" }] }],
  });
  assert.equal(names.PULL, "Pendlay Row");
});

test("한 타깃에 종목이 둘 이상이면 싣지 않는다", () => {
  const names = progressionExerciseNamesFromDefinition({
    sessions: [
      { items: [{ exerciseName: "Barbell Row", progressionTarget: "PULL" }] },
      { items: [{ exerciseName: "Pull-Up", progressionTarget: "PULL" }] },
    ],
  });
  assert.equal(names.PULL, undefined);
});

test("종목이 적혀 있지 않은 모듈형 정의는 빈 결과", () => {
  assert.deepEqual(
    progressionExerciseNamesFromDefinition({ kind: "operator", modules: ["SQUAT", "BENCH", "PULL"] }),
    {},
  );
  assert.deepEqual(progressionExerciseNamesFromDefinition(null), {});
});
