import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { eq } from "drizzle-orm";
import { db } from "@workout/core/db/client";
import { appUser, authOauthAccount, programTemplate, programVersion, plan, workoutLog, workoutSet, planProgressEvent, generatedSession, planRuntimeState } from "@workout/core/db/schema";
import { createWorkoutRecordDraft, createWorkoutRecordDraftFromLog, toWorkoutLogPayload } from "../src/lib/workout-record/model";
import { fetchLogDetailServer } from "../src/server/services/workout-log/load-workout-log-context";
import { findOrCreateUserFromOAuth } from "../src/server/auth/oauth-link";
import { buildUserDataExport } from "@workout/core/export/userExport";
import { importUserData } from "@workout/core/import/userImport";
import { readStoredDecisionsByLogId } from "@workout/core/progression/autoProgression";
import { deleteUserDomainData } from "@workout/core/data/deleteUserData";
import { upsertWorkoutLogService } from "@workout/core/services/workout-log/upsert-log";
import { REF5_PROTOCOL_VERSION, REF5_INITIAL_DIRECT_STANDARDS_KG, createInitialRef5State, generateRef5Session } from "@workout/core/program-engine/ref5";
import { generateAndSaveSession } from "@workout/core/program-engine/generateSession";
import { rebuildRef5ProgressionForPlan } from "@workout/core/progression/ref5-auto-progression";

// Explicit opt-in and loopback only: this suite creates disposable test accounts.
const target = new URL(process.env.DATABASE_URL ?? "postgres://invalid/invalid");
if (process.env.WORKOUT_RELIABILITY_INTEGRATION !== "1" ||
    !["127.0.0.1", "localhost"].includes(target.hostname)) {
  throw new Error("Reliability integration tests require an explicitly enabled local database");
}
after(async () => { await global.__dbPool?.end(); });

test("backdated creates and reordered edits keep the newly submitted progression choice", async () => {
  const [user] = await db.insert(appUser).values({ email: `reliability-${randomUUID()}@example.com`, passwordHash: "test" }).returning();
  try {
    const [template] = await db.insert(programTemplate).values({ slug: `reliability-${randomUUID()}`, name: "Test", type: "LOGIC", visibility: "PRIVATE", ownerUserId: user.id }).returning();
    const [version] = await db.insert(programVersion).values({ templateId: template.id, version: 1, definition: { kind: "greyskull-lp" } }).returning();
    const [userPlan] = await db.insert(plan).values({ userId: user.id, name: "Test", type: "SINGLE", rootProgramVersionId: version.id, params: { autoProgression: true, trainingMaxKg: { SQUAT: 100 } } }).returning();
    const input = { userId: user.id, timezone: "UTC", locale: "en" as const, planId: userPlan.id,
      sets: [{ exerciseName: "Back Squat", reps: 5, weightKg: 100, setNumber: 1 }] };
    await upsertWorkoutLogService({ ...input, performedAt: new Date("2026-09-02T12:00:00Z") });
    const choice = { SQUAT: { mode: "hold" as const, workKg: 67.5 } };
    const earlier = await upsertWorkoutLogService({ ...input, performedAt: new Date("2026-09-01T12:00:00Z"), progressionTargetDecisions: choice });
    assert.deepEqual((await readStoredDecisionsByLogId(db, user.id)).get(earlier.log.id), choice);
    const replacement = { SQUAT: { mode: "reset" as const, workKg: 55 } };
    await upsertWorkoutLogService({ ...input, logId: earlier.log.id, performedAt: new Date("2026-09-03T12:00:00Z"), progressionTargetDecisions: replacement });
    assert.deepEqual((await readStoredDecisionsByLogId(db, user.id)).get(earlier.log.id), replacement);
    await upsertWorkoutLogService({ ...input, logId: earlier.log.id, performedAt: new Date("2026-08-31T12:00:00Z") });
    assert.deepEqual((await readStoredDecisionsByLogId(db, user.id)).get(earlier.log.id), replacement);
  } finally {
    await db.transaction((tx) => deleteUserDomainData(tx, user.id));
    await db.delete(appUser).where(eq(appUser.id, user.id));
  }
});

test("Greyskull continues from the actual load, but rebuild keeps logs judged under the old rule", async () => {
  const [user] = await db.insert(appUser).values({ email: `reliability-${randomUUID()}@example.com`, passwordHash: "test" }).returning();
  try {
    const [template] = await db.insert(programTemplate).values({ slug: `reliability-${randomUUID()}`, name: "Test", type: "LOGIC", visibility: "PRIVATE", ownerUserId: user.id }).returning();
    const [version] = await db.insert(programVersion).values({ templateId: template.id, version: 1, definition: { kind: "greyskull-lp" } }).returning();
    const [userPlan] = await db.insert(plan).values({ userId: user.id, name: "Test", type: "SINGLE", rootProgramVersionId: version.id, params: { autoProgression: true, progressionModel: "v2", trainingMaxKg: { BENCH: 52.5 } } }).returning();
    const bench = (weightKg: number) => [1, 2, 3].map((setNumber) => ({
      exerciseName: "Bench Press", reps: 5, weightKg, setNumber, meta: setNumber === 3 ? { amrap: true } : {} }));
    const base = { userId: user.id, timezone: "UTC", locale: "en" as const, planId: userPlan.id };
    const benchKg = async () => {
      const [runtime] = await db.select().from(planRuntimeState).where(eq(planRuntimeState.planId, userPlan.id));
      return (runtime.state as { targets: { BENCH: { workKg: number } } }).targets.BENCH.workKg;
    };
    const first = await upsertWorkoutLogService({ ...base, sets: bench(62.5), performedAt: new Date("2026-09-01T12:00:00Z") });
    assert.equal(await benchKg(), 65);
    // An edit replays under the same rule: 60 is still above the 52.5 prescription.
    await upsertWorkoutLogService({ ...base, logId: first.log.id, sets: bench(60) });
    assert.equal(await benchKg(), 62.5);

    // Make the event look like one judged before the rule existed (no marker).
    const [event] = await db.select().from(planProgressEvent).where(eq(planProgressEvent.logId, first.log.id));
    const { loadBasis: _marker, ...legacyMeta } = event.meta as Record<string, unknown>;
    await db.update(planProgressEvent).set({ meta: legacyMeta }).where(eq(planProgressEvent.id, event.id));
    await upsertWorkoutLogService({ ...base, logId: first.log.id, sets: bench(60) });
    assert.equal(await benchKg(), 55);
    // The replayed event stays marked as old, so a full rebuild (backdated create) keeps it too.
    // 08-31: 52.5 → 55 (as prescribed), 09-01 (old rule): 55 → 57.5, not 62.5.
    await upsertWorkoutLogService({ ...base, sets: bench(52.5), performedAt: new Date("2026-08-31T12:00:00Z") });
    assert.equal(await benchKg(), 57.5);
  } finally {
    await db.transaction((tx) => deleteUserDomainData(tx, user.id));
    await db.delete(appUser).where(eq(appUser.id, user.id));
  }
});

test("a uniform LP prescribes the start load before the first log and leaves logged sessions untouched", async () => {
  const [user] = await db.insert(appUser).values({ email: `reliability-${randomUUID()}@example.com`, passwordHash: "test" }).returning();
  try {
    const [template] = await db.insert(programTemplate).values({ slug: `reliability-${randomUUID()}`, name: "Test", type: "MANUAL", visibility: "PRIVATE", ownerUserId: user.id }).returning();
    const [version] = await db.insert(programVersion).values({ templateId: template.id, version: 1, definition: {
      kind: "manual", programFamily: "greyskull-lp",
      sessions: [{ key: "A", items: [{ exerciseName: "Bench Press", role: "MAIN", sets: [1, 2, 3].map(() => ({ reps: 5, targetWeightKg: 62.5 })) }] }],
    } }).returning();
    const params = { autoProgression: true, progressionModel: "v2", sessionKeyMode: "DATE", timezone: "UTC",
      startDate: "2026-09-01", schedule: ["A"], sessionsPerWeek: 1, trainingMaxKg: { BENCH: 40 } };
    const [userPlan] = await db.insert(plan).values({ userId: user.id, name: "Test", type: "MANUAL", rootProgramVersionId: version.id, params }).returning();
    const generate = (sessionDate: string) => generateAndSaveSession({ userId: user.id, planId: userPlan.id, sessionDate, timezone: "UTC" });
    const loads = (session: { snapshot: unknown }) =>
      (session.snapshot as { exercises: Array<{ sets: Array<{ targetWeightKg?: number }> }> }).exercises[0].sets.map((set) => set.targetWeightKg);
    const first = await generate("2026-09-01");
    assert.deepEqual(loads(first), [40, 40, 40]);
    await upsertWorkoutLogService({ userId: user.id, planId: userPlan.id, generatedSessionId: first.id, timezone: "UTC", locale: "en",
      performedAt: new Date("2026-09-01T12:00:00Z"),
      sets: [1, 2, 3].map((setNumber) => ({ exerciseName: "Bench Press", reps: 5, weightKg: 40, setNumber, meta: setNumber === 3 ? { amrap: true } : {} })) });
    assert.deepEqual(loads(await generate("2026-09-03")), [42.5, 42.5, 42.5]);
    // Editing the start load later must not move a plan that has already progressed.
    await db.update(plan).set({ params: { ...params, trainingMaxKg: { BENCH: 100 } } }).where(eq(plan.id, userPlan.id));
    assert.deepEqual(loads(await generate("2026-09-03")), [42.5, 42.5, 42.5]);
    const [logged] = await db.select().from(generatedSession).where(eq(generatedSession.id, first.id));
    assert.deepEqual(loads(logged), [40, 40, 40]);
  } finally {
    await db.transaction((tx) => deleteUserDomainData(tx, user.id));
    await db.delete(appUser).where(eq(appUser.id, user.id));
  }
});

test("re-saving an opened log keeps a missed day missed", async () => {
  const [user] = await db.insert(appUser).values({ email: `reliability-${randomUUID()}@example.com`, passwordHash: "test" }).returning();
  try {
    const [template] = await db.insert(programTemplate).values({ slug: `reliability-${randomUUID()}`, name: "Test", type: "MANUAL", visibility: "PRIVATE", ownerUserId: user.id }).returning();
    const [version] = await db.insert(programVersion).values({ templateId: template.id, version: 1, definition: {
      kind: "manual", programFamily: "starting-strength-lp",
      sessions: [{ key: "A", items: ["Bench Press", "Deadlift"].map((exerciseName) => (
        { exerciseName, role: "MAIN", sets: [1, 2, 3].map(() => ({ reps: 5, targetWeightKg: 60 })) })) }],
    } }).returning();
    const [userPlan] = await db.insert(plan).values({ userId: user.id, name: "Test", type: "MANUAL", rootProgramVersionId: version.id, params: {
      autoProgression: true, progressionModel: "v2", sessionKeyMode: "DATE", timezone: "UTC", startDate: "2026-09-01",
      schedule: ["A"], sessionsPerWeek: 1, trainingMaxKg: { BENCH: 80, DEADLIFT: 80 } } }).returning();
    const session = await generateAndSaveSession({ userId: user.id, planId: userPlan.id, sessionDate: "2026-09-01", timezone: "UTC" });
    const payload = toWorkoutLogPayload(createWorkoutRecordDraft(session, "Test"), {});
    payload.sets[2]!.reps = 3; // bench: short of the prescribed 5
    payload.sets[5]!.setType = "FAILURE"; // deadlift: marked as a failed set
    const base = { userId: user.id, planId: userPlan.id, generatedSessionId: session.id, timezone: "UTC", locale: "en" as const,
      performedAt: new Date("2026-09-01T12:00:00Z") };
    const targets = async () => {
      const [runtime] = await db.select().from(planRuntimeState).where(eq(planRuntimeState.planId, userPlan.id));
      const { BENCH, DEADLIFT } = (runtime.state as { targets: Record<string, { workKg: number; failureStreak: number }> }).targets;
      return [BENCH, DEADLIFT].map(({ workKg, failureStreak }) => ({ workKg, failureStreak }));
    };
    const missed = [{ workKg: 80, failureStreak: 1 }, { workKg: 80, failureStreak: 1 }];
    const saved = await upsertWorkoutLogService({ ...base, sets: payload.sets });
    assert.deepEqual(await targets(), missed);

    const detail = await fetchLogDetailServer(user.id, saved.log.id);
    const reopened = toWorkoutLogPayload(createWorkoutRecordDraftFromLog(detail!, "Test"), {});
    // The server fills in exerciseId from the catalog on save; everything else must round-trip.
    assert.deepEqual(reopened.sets.map((set) => ({ ...set, exerciseId: null })), payload.sets);
    await upsertWorkoutLogService({ ...base, logId: saved.log.id, sets: reopened.sets });
    assert.deepEqual(await targets(), missed);
  } finally {
    await db.transaction((tx) => deleteUserDomainData(tx, user.id));
    await db.delete(appUser).where(eq(appUser.id, user.id));
  }
});

test("GZCLP starts each tier from the entered 1RM and steps up from there after the first log", async () => {
  const [user] = await db.insert(appUser).values({ email: `reliability-${randomUUID()}@example.com`, passwordHash: "test" }).returning();
  try {
    const [template] = await db.insert(programTemplate).values({ slug: `reliability-${randomUUID()}`, name: "Test", type: "MANUAL", visibility: "PRIVATE", ownerUserId: user.id }).returning();
    const row = (exerciseName: string, reps: number, targetWeightKg: number, note: string) =>
      ({ exerciseName, sets: [1, 2, 3].map(() => ({ reps, targetWeightKg, note })) });
    const [version] = await db.insert(programVersion).values({ templateId: template.id, version: 1, definition: {
      kind: "manual", programFamily: "gzclp",
      sessions: [{ key: "D1", items: [row("Back Squat", 3, 100, "T1 main"), row("Bench Press", 10, 60, "T2 volume"), row("Lat Pulldown", 15, 45, "T3")] }],
    } }).returning();
    const [userPlan] = await db.insert(plan).values({ userId: user.id, name: "Test", type: "MANUAL", rootProgramVersionId: version.id,
      params: { autoProgression: true, progressionModel: "v2", sessionKeyMode: "DATE", timezone: "UTC", startDate: "2026-09-01",
        schedule: ["D1"], sessionsPerWeek: 1, trainingMaxKg: { SQUAT: 120, BENCH: 100, PULL: 100 } } }).returning();
    const generate = (sessionDate: string) => generateAndSaveSession({ userId: user.id, planId: userPlan.id, sessionDate, timezone: "UTC" });
    type Planned = { exerciseName: string; progressionKey: string; progressionTarget: string; sets: Array<{ reps: number; targetWeightKg: number; amrap?: boolean }> };
    const exercises = (session: { snapshot: unknown }) => (session.snapshot as { exercises: Planned[] }).exercises;
    const first = await generate("2026-09-01");
    assert.deepEqual(exercises(first).map((e) => e.sets[0].targetWeightKg), [90, 55, 45]);
    await upsertWorkoutLogService({ userId: user.id, planId: userPlan.id, generatedSessionId: first.id, timezone: "UTC", locale: "en",
      performedAt: new Date("2026-09-01T12:00:00Z"),
      sets: exercises(first).flatMap((e) => e.sets.map((set, index) => ({ exerciseName: e.exerciseName, reps: set.reps, weightKg: set.targetWeightKg, setNumber: index + 1,
        meta: { plannedRef: { progressionKey: e.progressionKey, progressionTarget: e.progressionTarget, reps: set.reps, ...(set.amrap ? { amrap: true } : {}) } } }))) });
    assert.deepEqual(exercises(await generate("2026-09-03")).map((e) => e.sets[0].targetWeightKg), [95, 57.5, 45]);
  } finally {
    await db.transaction((tx) => deleteUserDomainData(tx, user.id));
    await db.delete(appUser).where(eq(appUser.id, user.id));
  }
});

for (const completed of [false, true]) test(`REF5 import restores ${completed ? "completed" : "started"} sessions and rolls back invalid snapshots`, async () => {
  const [user] = await db.insert(appUser).values({ email: `reliability-${randomUUID()}@example.com`, passwordHash: "test" }).returning();
  try {
    const [template] = await db.insert(programTemplate).values({ slug: `reliability-${randomUUID()}`, name: "REF5", type: "LOGIC", visibility: "PRIVATE", ownerUserId: user.id }).returning();
    const [version] = await db.insert(programVersion).values({ templateId: template.id, version: 1, definition: { kind: "ref5" } }).returning();
    const [userPlan] = await db.insert(plan).values({ userId: user.id, name: "REF5", type: "SINGLE",
      rootProgramVersionId: version.id, params: { programFamily: "ref5", protocolVersion: REF5_PROTOCOL_VERSION,
        ref5: { startingValuesKg: REF5_INITIAL_DIRECT_STANDARDS_KG } } }).returning();
    const startEventId = randomUUID();
    const domain = generateRef5Session(createInitialRef5State(), {
      sessionId: `REF5:2026-09-01T12:00:00.000Z:${startEventId}`, snapshotId: `${startEventId}:snapshot`,
      actualStartAt: "2026-09-01T12:00:00.000Z", timeZone: "UTC", todayBodyweightKg: 75,
      recent7DayMeasurementCount: 0, recent7DayAverageKg: null, manualMicro: false,
    });
    const [session] = await db.insert(generatedSession).values({ userId: user.id, planId: userPlan.id, sessionKey: domain.sessionId,
      snapshot: { schemaVersion: 4, program: { slug: "ref5-adaptive-strength" }, ref5: {
        protocolVersion: REF5_PROTOCOL_VERSION, startCommitted: true, startEventId, domainSnapshot: domain,
      } },
    }).returning();
    const before = await db.transaction((tx) => rebuildRef5ProgressionForPlan({ tx, userId: user.id, planId: userPlan.id }));
    assert.equal(before.applied, true);
    if (completed) {
      await upsertWorkoutLogService({ userId: user.id, planId: userPlan.id, generatedSessionId: session.id,
        performedAt: new Date(domain.actualStartAt), timezone: "UTC", locale: "en",
        sets: domain.exercises.flatMap((exercise) => exercise.sets.map((set) => ({
          exerciseName: exercise.exerciseName, setNumber: set.setNumber, reps: set.plannedReps,
          weightKg: set.externalLoadKg, rpe: 10, isExtra: false, meta: { ref5: {
            prescription: exercise, protocolVersion: REF5_PROTOCOL_VERSION, terminationReason: "NORMAL",
            actualStartAt: domain.actualStartAt, startEventId, completionEventId: `${startEventId}:completion`,
            runtimeRevisionBefore: domain.runtimeRevision, runtimeRevisionAfter: domain.runtimeRevision + 1,
            plannedReps: set.plannedReps, actualReps: set.plannedReps,
          } },
        }))),
      });
    }
    const [expectedRuntime] = await db.select().from(planRuntimeState).where(eq(planRuntimeState.planId, userPlan.id));
    const backup = JSON.parse(JSON.stringify(await buildUserDataExport(user.id)));
    await db.transaction((tx) => deleteUserDomainData(tx, user.id));
    await importUserData(user.id, backup, "replace");
    const [restoredRuntime] = await db.select().from(planRuntimeState).where(eq(planRuntimeState.planId, userPlan.id));
    assert.deepEqual(restoredRuntime?.state, expectedRuntime.state);
    assert.equal(restoredRuntime?.engineVersion, expectedRuntime.engineVersion);
    const [restoredSession] = await db.select().from(generatedSession).where(eq(generatedSession.id, session.id));
    assert.equal(restoredSession.status, completed ? "DONE" : "PLANNED");
    const invalid = structuredClone(backup);
    invalid.generatedSessions[0].snapshot = {};
    await assert.rejects(importUserData(user.id, invalid, "replace"));
    const [retained] = await db.select().from(planRuntimeState).where(eq(planRuntimeState.planId, userPlan.id));
    assert.deepEqual(retained.state, expectedRuntime.state);
  } finally {
    await db.transaction((tx) => deleteUserDomainData(tx, user.id));
    await db.delete(appUser).where(eq(appUser.id, user.id));
  }
});

test("a verified Google email cannot attach to a pre-registered password account", async () => {
  const email = `reliability-${randomUUID()}@example.com`;
  const [user] = await db.insert(appUser).values({ email, passwordHash: "attacker-password" }).returning();
  try {
    await assert.rejects(findOrCreateUserFromOAuth({
      provider: "google", providerSubject: randomUUID(), email,
      emailVerified: true, displayName: "Real owner",
    }), { name: "OAuthAccountLinkRequiredError" });
    assert.equal((await db.select().from(authOauthAccount).where(eq(authOauthAccount.userId, user.id))).length, 0);
  } finally {
    await db.delete(appUser).where(eq(appUser.id, user.id));
  }
});

test("explicit linking requires the matching account and preserves subsequent OAuth sign-in", async () => {
  const email = `reliability-${randomUUID()}@example.com`;
  const [user] = await db.insert(appUser).values({ email, passwordHash: "existing-password" }).returning();
  const input = { provider: "google" as const, providerSubject: randomUUID(), email,
    emailVerified: true, displayName: "Owner" };
  try {
    await assert.rejects(findOrCreateUserFromOAuth({ ...input, linkingUserId: randomUUID() }),
      { name: "OAuthAccountLinkRequiredError" });
    assert.deepEqual(await findOrCreateUserFromOAuth({ ...input, linkingUserId: user.id }),
      { userId: user.id, isNewUser: false, isNewLink: true });
    assert.deepEqual(await findOrCreateUserFromOAuth(input),
      { userId: user.id, isNewUser: false, isNewLink: false });
    await assert.rejects(findOrCreateUserFromOAuth({ ...input, linkingUserId: randomUUID() }),
      { name: "OAuthAccountLinkRequiredError" });
  } finally {
    await db.delete(appUser).where(eq(appUser.id, user.id));
  }
});

test("a new Google identity creates one account and signs back into it", async () => {
  const input = { provider: "google" as const, providerSubject: randomUUID(),
    email: `reliability-${randomUUID()}@example.com`, emailVerified: true, displayName: "Owner" };
  const created = await findOrCreateUserFromOAuth(input);
  try {
    assert.equal(created.isNewUser, true);
    assert.deepEqual(await findOrCreateUserFromOAuth(input),
      { userId: created.userId, isNewUser: false, isNewLink: false });
  } finally {
    await db.delete(appUser).where(eq(appUser.id, created.userId));
  }
});

test("JSON alone restores manual progression decisions after the original data is gone", async () => {
  const [user] = await db.insert(appUser).values({ email: `reliability-${randomUUID()}@example.com`, passwordHash: "test" }).returning();
  try {
    const [template] = await db.insert(programTemplate).values({
      slug: `reliability-${randomUUID()}`, name: "Test Greyskull", type: "LOGIC", visibility: "PRIVATE", ownerUserId: user.id,
    }).returning();
    const [version] = await db.insert(programVersion).values({
      templateId: template.id, version: 1, definition: { kind: "greyskull-lp" },
    }).returning();
    const [userPlan] = await db.insert(plan).values({ userId: user.id, name: "Test", type: "SINGLE",
      rootProgramVersionId: version.id, params: { autoProgression: true, trainingMaxKg: { SQUAT: 100 } },
    }).returning();
    const [log] = await db.insert(workoutLog).values({ userId: user.id, planId: userPlan.id }).returning();
    await db.insert(workoutSet).values({ logId: log.id, exerciseName: "Back Squat", reps: 5, weightKg: 100, setNumber: 1, sortOrder: 0 });
    const decisions = { SQUAT: { mode: "hold" as const, workKg: 67.5 } };
    await db.insert(planProgressEvent).values({ userId: user.id, planId: userPlan.id, logId: log.id,
      programSlug: template.slug, eventType: "HOLD", meta: { targetDecisionsOverride: decisions },
    });
    const backup = JSON.parse(JSON.stringify(await buildUserDataExport(user.id)));
    assert.deepEqual(backup.progressionDecisions, [{ logId: log.id, decisions }]);
    await db.transaction((tx) => deleteUserDomainData(tx, user.id));
    assert.equal((await readStoredDecisionsByLogId(db, user.id)).size, 0);
    const result = await importUserData(user.id, backup, "replace");
    assert.equal(result.applied, true);
    assert.deepEqual((await readStoredDecisionsByLogId(db, user.id)).get(log.id), decisions);
    // New files are authoritative: an intentionally empty decision list must
    // not silently borrow a later decision from the target database.
    await importUserData(user.id, { ...backup, progressionDecisions: [] }, "replace");
    assert.equal((await readStoredDecisionsByLogId(db, user.id)).size, 0);
  } finally {
    await db.transaction((tx) => deleteUserDomainData(tx, user.id));
    await db.delete(appUser).where(eq(appUser.id, user.id));
  }
});
