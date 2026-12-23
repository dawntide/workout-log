import { test } from "node:test";
import assert from "node:assert/strict";
import { scheduleKeyFor, scheduleSessionsPerWeek } from "./session-schedule";

const biweekly = { schedule: ["V", "R", "I", "V2", "R2", "I2"], sessionsPerWeek: 3 };

test("2주 주기 일정: 주 3회로 세고 홀수 주·짝수 주 세션을 번갈아 고른다", () => {
  assert.equal(scheduleSessionsPerWeek(biweekly), 3);
  const picked = [1, 2, 3].flatMap((week) => [1, 2, 3].map((day) => scheduleKeyFor(biweekly, week, day)));
  assert.deepEqual(picked, ["V", "R", "I", "V2", "R2", "I2", "V", "R", "I"]);
});

test("주기가 한 주인 일정은 week와 무관하게 예전처럼 day로만 고른다", () => {
  for (const params of [{ schedule: ["A", "B", "C"] }, { schedule: ["A", "B", "C"], sessionsPerWeek: 3 }]) {
    assert.equal(scheduleSessionsPerWeek(params), 3);
    assert.deepEqual([1, 2, 3, 4].map((day) => scheduleKeyFor(params, 2, day)), ["A", "B", "C", "A"]);
  }
});

test("주당 횟수로 나누어떨어지지 않거나 값이 이상하면 일정 길이를 한 주로 본다", () => {
  for (const sessionsPerWeek of [2, 0, -1, 9, 1.5, "x", null]) {
    assert.equal(scheduleSessionsPerWeek({ schedule: ["A", "B", "C"], sessionsPerWeek }), 3, String(sessionsPerWeek));
  }
  assert.equal(scheduleSessionsPerWeek({ sessionsPerWeek: 3 }), null);
  assert.equal(scheduleKeyFor({}, 1, 1), null);
});
