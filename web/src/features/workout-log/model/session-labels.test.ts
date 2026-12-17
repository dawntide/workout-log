import assert from "node:assert/strict";
import test from "node:test";

import {
  addDaysToDateKey,
  deriveRef5SessionTitle,
  deriveSessionLabel,
  deriveSessionTypeLabel,
  formatDateLong,
} from "./session-labels";

test("deriveSessionLabel builds a badge from cycle/wave keys", () => {
  assert.equal(deriveSessionLabel("C2W3D1"), "C2W3D1");
  assert.equal(deriveSessionLabel("2026-07-22@C4W1D2"), "C4W1D2");
  assert.equal(deriveSessionLabel("W3D1"), "W3D1");
});

test("deriveSessionLabel returns null when the key carries no coordinates", () => {
  assert.equal(deriveSessionLabel("2026-07-22"), null);
  assert.equal(deriveSessionLabel(""), null);
  assert.equal(deriveSessionLabel(null), null);
  assert.equal(deriveSessionLabel("nonsense"), null);
});

test("deriveSessionTypeLabel drops types that repeat the badge", () => {
  assert.equal(
    deriveSessionTypeLabel({ sessionType: "W3D1", day: 1, sessionLabel: "W3D1" }),
    null,
  );
  // 배지가 이미 일차를 보여주므로 "…D1"로 끝나는 타입은 중복.
  assert.equal(
    deriveSessionTypeLabel({ sessionType: "Upper D1", day: 1, sessionLabel: "W3D1" }),
    null,
  );
});

test("deriveSessionTypeLabel keeps a distinct type and trims it", () => {
  assert.equal(
    deriveSessionTypeLabel({ sessionType: "  Squat Focus  ", day: 1, sessionLabel: "W3D1" }),
    "Squat Focus",
  );
  // 배지가 없으면 중복 판정 자체가 없다.
  assert.equal(
    deriveSessionTypeLabel({ sessionType: "Upper D1", day: 1, sessionLabel: null }),
    "Upper D1",
  );
  assert.equal(
    deriveSessionTypeLabel({ sessionType: "   ", day: 1, sessionLabel: null }),
    null,
  );
});

test("addDaysToDateKey crosses month and year boundaries", () => {
  assert.equal(addDaysToDateKey("2026-07-22", 1), "2026-07-23");
  assert.equal(addDaysToDateKey("2026-07-01", -1), "2026-06-30");
  assert.equal(addDaysToDateKey("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysToDateKey("2024-02-28", 1), "2024-02-29");
});

test("addDaysToDateKey rejects unusable input", () => {
  assert.equal(addDaysToDateKey("", 1), null);
  assert.equal(addDaysToDateKey("not-a-date", 1), null);
});

test("deriveRef5SessionTitle names the session from the frozen decision", () => {
  const title = (decision: Record<string, unknown>, locale: "ko" | "en" = "ko") =>
    deriveRef5SessionTitle({ decision }, locale);
  assert.equal(
    title({ sessionType: "NORMAL", squatPrescription: "H3", focus: "BP" }),
    "하드 스쿼트 · 벤치 집중",
  );
  assert.equal(
    title({ sessionType: "NORMAL", squatPrescription: "V", focus: "PULL" }),
    "볼륨 스쿼트 · 풀업 집중",
  );
  // 마이크로에서도 focus는 다음 집중 차례를 담는다.
  assert.equal(title({ sessionType: "MICRO", squatPrescription: "V", focus: "BP" }), "마이크로 세션");
  assert.equal(
    title({ sessionType: "NORMAL", squatPrescription: "H2", focus: "BP" }, "en"),
    "Hard squat · Bench focus",
  );
  assert.equal(title({}), null);
  assert.equal(deriveRef5SessionTitle(null, "ko"), null);
});

test("formatDateLong writes the header date and keeps bad input", () => {
  assert.equal(formatDateLong("2026-12-17", "ko"), "12월 17일 목요일");
  assert.equal(formatDateLong("bad", "ko"), "bad");
});
