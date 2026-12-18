import { requireAuthenticatedUserId } from "@/server/auth/user";
import { resolveRequestLocale } from "@/lib/i18n/messages";
import { fetchPrsList, type PrItem } from "@workout/core/stats/prs-service";

export type PrHistoryDaysPreset = 30 | 90 | 365 | "all";

const VALID_PRESETS = new Set<PrHistoryDaysPreset | string>([
  "30",
  "90",
  "365",
  "all",
]);

const ALL_TIME_LOOKBACK_DAYS = 365 * 10;
const PR_LIMIT = 100;

export type PrHistoryBootstrap = {
  exercises: Array<{ id: string; name: string }>;
  selected: {
    exerciseId: string | null;
    days: PrHistoryDaysPreset;
  };
  rangeFrom: string;
  rangeTo: string;
  rangeDays: number;
  prs: PrItem[];
};

type SearchParams = Record<string, string | string[] | undefined>;

function readString(params: SearchParams, key: string) {
  const raw = params[key];
  if (Array.isArray(raw)) return raw[0] ?? null;
  return raw ?? null;
}

function parseDaysPreset(input: string | null): PrHistoryDaysPreset {
  if (!input || !VALID_PRESETS.has(input)) return 90;
  if (input === "all") return "all";
  return Number(input) as PrHistoryDaysPreset;
}

function rangeFromDaysPreset(days: PrHistoryDaysPreset): {
  from: Date;
  to: Date;
  rangeDays: number;
} {
  const to = new Date();
  if (days === "all") {
    const from = new Date(to.getTime() - ALL_TIME_LOOKBACK_DAYS * 86_400_000);
    return { from, to, rangeDays: ALL_TIME_LOOKBACK_DAYS };
  }
  const from = new Date(to);
  from.setDate(from.getDate() - days);
  return { from, to, rangeDays: days };
}

/** 기록이 있는 종목만 이름순 칩 옵션으로. 카탈로그 id가 없는(자유 입력) 종목은 링크할 수 없어 뺀다. */
export function buildRecordedExerciseOptions(
  items: Array<Pick<PrItem, "exerciseId" | "exerciseName">>,
  locale: "ko" | "en",
): Array<{ id: string; name: string }> {
  const seen = new Set<string>();
  const options: Array<{ id: string; name: string }> = [];
  for (const item of items) {
    if (!item.exerciseId || seen.has(item.exerciseId)) continue;
    seen.add(item.exerciseId);
    options.push({ id: item.exerciseId, name: item.exerciseName });
  }
  return options.sort((a, b) => a.name.localeCompare(b.name, locale === "ko" ? "ko" : "en"));
}

export async function getPrHistoryBootstrap(
  searchParams?: SearchParams,
): Promise<PrHistoryBootstrap> {
  const userId = await requireAuthenticatedUserId();
  const params = searchParams ?? {};
  const requestedExerciseId = readString(params, "exerciseId")?.trim() ?? "";
  const days = parseDaysPreset(readString(params, "days"));
  const { from, to, rangeDays } = rangeFromDaysPreset(days);

  const locale = await resolveRequestLocale();
  const allTime = rangeFromDaysPreset("all");
  const [recordedResult, prsResult] = await Promise.all([
    // 종목 칩은 전체 카탈로그(수백 종)가 아니라 기록이 있는 종목만 보여 준다.
    // 기간을 바꿔도 칩이 사라지지 않도록 전체 기간으로 한 번 더 조회한다(300초 캐시).
    fetchPrsList({
      userId,
      from: allTime.from,
      to: allTime.to,
      rangeDays: allTime.rangeDays,
      exerciseId: null,
      limit: PR_LIMIT,
      locale,
    }),
    fetchPrsList({
      userId,
      from,
      to,
      rangeDays,
      exerciseId: requestedExerciseId || null,
      limit: PR_LIMIT,
      locale,
    }),
  ]);

  const exercises = buildRecordedExerciseOptions(recordedResult.items, locale);

  return {
    exercises,
    selected: {
      exerciseId: prsResult.resolvedExerciseId ?? (requestedExerciseId || null),
      days,
    },
    rangeFrom: prsResult.from,
    rangeTo: prsResult.to,
    rangeDays: prsResult.rangeDays,
    prs: prsResult.items,
  };
}
