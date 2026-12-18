import { createHash } from "crypto";
import { and, eq } from "drizzle-orm";
import { type WorkoutExecutor, db } from "@workout/core/db/client";
import { statsCache } from "@workout/core/db/schema";

// 프로세스 메모리 캐시를 두지 않는다(2026-12-18). 무효화(invalidateStatsCacheForUser)는 쓰기를
// 처리한 프로세스에서만 돌아서, 다른 프로세스의 메모리 사본은 TTL(홈 90초)까지 지난 값을 냈다.
// 프록시 모드에서는 쓰기가 apps/api, 홈 화면 렌더가 web이라 늘 그랬다(nightly "REF5 홈 오늘 카드"
// 실패의 원인). 여러 인스턴스로 뜨는 배포에서도 같은 일이 생길 수 있다. 정본은 DB stats_cache다.

function stableSerialize(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (Array.isArray(value)) return `[${value.map((v) => stableSerialize(v)).join(",")}]`;
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableSerialize(obj[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function hashParams(params: Record<string, unknown>) {
  return createHash("sha256").update(stableSerialize(params)).digest("hex");
}

export async function getStatsCache<T>(input: {
  userId: string;
  metric: string;
  params: Record<string, unknown>;
  maxAgeSeconds?: number;
}): Promise<T | null> {
  const paramsHash = hashParams(input.params);

  const rows = await db
    .select({
      payload: statsCache.payload,
      updatedAt: statsCache.updatedAt,
    })
    .from(statsCache)
    .where(
      and(
        eq(statsCache.userId, input.userId),
        eq(statsCache.metric, input.metric),
        eq(statsCache.paramsHash, paramsHash),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  if (input.maxAgeSeconds && input.maxAgeSeconds > 0) {
    const minUpdatedAt = Date.now() - input.maxAgeSeconds * 1000;
    if (new Date(row.updatedAt).getTime() < minUpdatedAt) return null;
  }

  return row.payload as T;
}

export async function setStatsCache<T>(input: {
  userId: string;
  metric: string;
  params: Record<string, unknown>;
  payload: T;
  maxAgeSeconds?: number;
}) {
  const paramsHash = hashParams(input.params);
  await db
    .insert(statsCache)
    .values({
      userId: input.userId,
      metric: input.metric,
      paramsHash,
      payload: input.payload as object,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [statsCache.userId, statsCache.metric, statsCache.paramsHash],
      set: {
        payload: input.payload as object,
        updatedAt: new Date(),
      },
    });
}

export async function invalidateStatsCacheForUser(userId: string, tx?: WorkoutExecutor) {
  const executor = tx ?? db;
  await executor.delete(statsCache).where(eq(statsCache.userId, userId));
}
