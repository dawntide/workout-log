import assert from "node:assert/strict";
import test from "node:test";
import { homeSetCountLabel, isHomeWorkoutComplete } from "./home-status";

test("saved REF5 workout is complete when no preview set count exists", () => {
  assert.equal(
    isHomeWorkoutComplete({
      hasCompletedWorkout: true,
      completedSets: 9,
      loggedExercises: [],
      totalPlannedSets: 0,
    }),
    true,
  );
});

test("older cached payload falls back to logged exercises", () => {
  assert.equal(
    isHomeWorkoutComplete({
      completedSets: 9,
      loggedExercises: [{ name: "High-Bar Back Squat", bestSet: "82.5 kg × 3" }],
      totalPlannedSets: 0,
    }),
    true,
  );
});

test("empty REF5 start state is not complete", () => {
  assert.equal(
    isHomeWorkoutComplete({
      hasCompletedWorkout: false,
      completedSets: 0,
      loggedExercises: [],
      totalPlannedSets: 0,
    }),
    false,
  );
});

test("저장한 날은 다음 세션 처방으로 나누지 않고 한 세트 수만 쓴다 (9/7 방지)", () => {
  const today = {
    hasPlan: true,
    hasCompletedWorkout: true,
    completedSets: 9,
    loggedExercises: [],
    totalPlannedSets: 7,
  };
  assert.equal(homeSetCountLabel(today, isHomeWorkoutComplete(today), "ko"), "9세트 완료");
});

test("시작 전에는 완료/처방 세트 수", () => {
  const today = { hasPlan: true, completedSets: 0, loggedExercises: [], totalPlannedSets: 7 };
  assert.equal(homeSetCountLabel(today, isHomeWorkoutComplete(today), "ko"), "0/7 세트");
});

test("플랜이 없거나 셀 세트가 없으면 표기 없음", () => {
  assert.equal(
    homeSetCountLabel({ hasPlan: false, completedSets: 0, loggedExercises: [], totalPlannedSets: 7 }, false, "ko"),
    null,
  );
  assert.equal(
    homeSetCountLabel({ hasPlan: true, completedSets: 0, loggedExercises: [], totalPlannedSets: 0 }, false, "ko"),
    null,
  );
});
