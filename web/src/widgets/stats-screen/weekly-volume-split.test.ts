import assert from "node:assert/strict";
import test from "node:test";

import { splitWeeklyVolume } from "./weekly-volume-split";

// 2026-12-17은 목요일 — 이번 주 시작(UTC 월요일)은 12-14.
const NOW = new Date("2026-12-17T01:00:00Z");

test("이번 주 한 주만 기록이 있으면 최근 4주에 들어간다 (전반 4주로 가지 않음)", () => {
  const split = splitWeeklyVolume([{ period: "2026-12-14", tonnage: 3100 }], NOW);
  assert.equal(split.recentTotal, 3100);
  assert.equal(split.priorTotal, 0);
  assert.equal(split.deltaPct, 100);
});

test("달력 주 기준으로 최근 4주와 그 전 4주를 가른다", () => {
  const split = splitWeeklyVolume(
    [
      { period: "2026-10-19", tonnage: 999 }, // 8주 창 밖 — 제외
      { period: "2026-10-26", tonnage: 1000 }, // 전반 첫 주
      { period: "2026-11-16", tonnage: 1000 }, // 전반 마지막 주
      { period: "2026-11-23", tonnage: 3000 }, // 최근 첫 주
      { period: "2026-12-14", tonnage: 1000 }, // 이번 주
    ],
    NOW,
  );
  assert.equal(split.priorTotal, 2000);
  assert.equal(split.recentTotal, 4000);
  assert.equal(split.deltaPct, 100);
});

test("기록이 없으면 변화율 없음", () => {
  assert.deepEqual(splitWeeklyVolume([], NOW), { recentTotal: 0, priorTotal: 0, deltaPct: null });
});
