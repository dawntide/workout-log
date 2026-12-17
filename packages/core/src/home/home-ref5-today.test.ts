import assert from "node:assert/strict";
import test from "node:test";
import { createInitialRef5State, generateRef5Session } from "../program-engine/ref5";
import { buildHomeRef5Today } from "./home-ref5-today";

function session(focus: "PULL" | "BP", options: { manualMicro?: boolean; bodyweightKg?: number } = {}) {
  const todayBodyweightKg = options.bodyweightKg ?? 75;
  return generateRef5Session(
    { ...createInitialRef5State(), nextFocus: focus },
    {
      sessionId: "home",
      snapshotId: "home:snapshot",
      actualStartAt: "2026-12-18T10:00:00.000Z",
      timeZone: "Asia/Seoul",
      todayBodyweightKg,
      recent7DayMeasurementCount: 1,
      recent7DayAverageKg: todayBodyweightKg,
      manualMicro: options.manualMicro ?? false,
      oapSlotReverted: false,
    },
  );
}

test("풀업 집중: 풀업은 추가중량이 아니라 총중량으로 쓰고 추가중량을 병기한다", () => {
  const domain = session("PULL");
  const pull = domain.exercises.find((exercise) => exercise.lift === "PULL")!;
  const { externalLoadKg, totalLoadKg } = pull.sets[0]!;
  assert.ok(externalLoadKg > 0, "추가중량이 있는 처방이어야 이 검사가 뜻이 있다");

  const today = buildHomeRef5Today(domain, "preview", "ko");
  assert.equal(
    today.exercises.find((exercise) => exercise.name === pull.exerciseName)?.summary,
    `3 × 3 @ ${totalLoadKg}kg (+${externalLoadKg})`,
  );
  assert.deepEqual(today.session, {
    sessionType: "NORMAL",
    focus: "PULL",
    squatPrescription: "H3",
    source: "preview",
  });
  assert.equal(today.totalSets, domain.totalWorkingSets);
});

test("추가중량 표기는 처방을 계산한 체중을 따른다", () => {
  const domain = session("PULL", { bodyweightKg: 71 });
  const pull = domain.exercises.find((exercise) => exercise.lift === "PULL")!;
  const summary = buildHomeRef5Today(domain, "started", "ko").exercises.find(
    (exercise) => exercise.name === pull.exerciseName,
  )?.summary;
  assert.ok(summary?.endsWith(`(+${pull.sets[0]!.externalLoadKg})`), summary);
});

test("벤치 집중: OAP는 무게 대신 단을 쓰고 보조로 분류한다", () => {
  const domain = session("BP");
  const today = buildHomeRef5Today(domain, "preview", "ko");
  // 좌우를 따로 체크하므로 기록 화면과 같은 12세트다(프로그램 작업세트는 쌍으로 세어 10).
  assert.equal(today.totalSets, 12);
  assert.equal(domain.totalWorkingSets, 10);
  const oap = today.exercises.filter((exercise) => exercise.name.includes("OAP"));
  assert.equal(oap.length, 2);
  for (const exercise of oap) {
    assert.match(exercise.summary, /^2 × 3 · \d단 /);
    assert.equal(exercise.role, "ASSIST");
  }
  assert.deepEqual(
    today.exercises.filter((exercise) => exercise.role === "MAIN").length,
    2,
  );
});

test("마이크로 세션은 세션형을 그대로 전한다", () => {
  const today = buildHomeRef5Today(session("BP", { manualMicro: true }), "preview", "en");
  assert.equal(today.session.sessionType, "MICRO");
  assert.equal(today.session.squatPrescription, "V");
});
