import assert from "node:assert/strict";
import test from "node:test";
import { formatPlannedGroups } from "@workout/core/workout-notation/format";
import {
  homeCardExercises,
  homeSetCountLabel,
  isHomeWorkoutComplete,
  splitPlannedSummary,
} from "./home-status";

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

test("오늘 기록이 있으면 다음 세션 처방이 아니라 오늘 한 운동을 보여준다", () => {
  const items = homeCardExercises({
    loggedExercises: [
      { name: "High-Bar Back Squat", bestSet: "52.5 kg × 5" },
      { name: "Overhead Press", bestSet: "50 kg × 5" },
    ],
    plannedExercises: [
      { name: "Bench Press", exerciseId: null, role: "MAIN", totalSets: 3, summary: "3 × 5 @ 52.5kg" },
    ],
  });
  assert.deepEqual(items, [
    { name: "High-Bar Back Squat", summary: "52.5 kg × 5" },
    { name: "Overhead Press", summary: "50 kg × 5" },
  ]);
});

test("오늘 기록이 없으면 처방 목록(역할 포함)", () => {
  const items = homeCardExercises({
    loggedExercises: [],
    plannedExercises: [
      { name: "Bench Press", exerciseId: null, role: "MAIN", totalSets: 3, summary: "3 × 5 @ 52.5kg" },
    ],
  });
  assert.deepEqual(items, [{ name: "Bench Press", role: "MAIN", summary: "3 × 5 @ 52.5kg", totalSets: 3 }]);
});

test("처방 문구에서 무게만 떼어 낸다(core 표기와 같이 깨지도록 formatPlannedGroups로 만든다)", () => {
  const single = formatPlannedGroups([{ count: 3, reps: 3, weightKg: 87.5 }]);
  assert.deepEqual(splitPlannedSummary(single), { scheme: "3 × 3", weightKg: "87.5" });

  const pullUp = formatPlannedGroups([{ count: 3, reps: 3, weightKg: 95 }], {
    exerciseName: "Weighted Pull-Up",
    bodyweightKg: 75,
    locale: "ko",
  });
  assert.equal(splitPlannedSummary(pullUp).weightKg, "95");
  assert.match(splitPlannedSummary(pullUp).scheme, /^3 × 3 \(.*20.*\)$/);
});

test("무게가 여러 개거나 없거나 기록 문구면 통째로 둔다", () => {
  const multi = formatPlannedGroups([
    { count: 1, reps: 5, weightKg: 80 },
    { count: 1, reps: 3, weightKg: 100 },
  ]);
  for (const summary of [multi, "3 × 5", "52.5 kg × 5", "100kg × 3 × 3", ""]) {
    assert.deepEqual(splitPlannedSummary(summary), { scheme: summary, weightKg: null });
  }
});
