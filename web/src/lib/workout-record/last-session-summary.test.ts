import assert from "node:assert/strict";
import test from "node:test";

import { buildLastSessionSummary } from "./last-session-summary";

const summarize = (sessionKey: string, planParams: Record<string, unknown>) => {
  const { weekLabel, sessionLabel } = buildLastSessionSummary(
    [{ id: "log", performedAt: "2026-03-13T10:00:00Z", generatedSession: { id: "s", sessionKey }, sets: [] }],
    "2026-03-20",
    planParams,
    null,
    "ko",
  );
  return [weekLabel, sessionLabel];
};

test("2주 주기 일정은 짝수 주 세션 이름을 보여 준다", () => {
  const biweekly = { schedule: ["V", "R", "I", "V2", "R2", "I2"], sessionsPerWeek: 3 };
  assert.deepEqual(summarize("C1W1D3", biweekly), ["Week 1", "I"]);
  assert.deepEqual(summarize("C1W2D3", biweekly), ["Week 2", "I2"]);
  assert.deepEqual(summarize("C1W3D1", biweekly), ["Week 3", "V"]);
});

test("한 주 주기 일정의 세션 이름은 주차와 무관하다", () => {
  assert.deepEqual(summarize("C1W2D3", { schedule: ["V", "R", "I"], sessionsPerWeek: 3 }), ["Week 2", "I"]);
});
