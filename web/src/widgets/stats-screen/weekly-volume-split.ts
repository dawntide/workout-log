/**
 * 주간 볼륨 "최근 4주 vs 전반 4주" 비교.
 *
 * 서버 시리즈는 기록이 있는 주만 담는다(빈 주는 행이 없음). 예전에는 행 개수로 반을
 * 갈라서, 이번 주 한 주만 기록이 있으면 그 주가 "전반 4주"로 가고 "최근 4주"가 0이
 * 됐다. 그래서 행 개수가 아니라 달력 주로 가른다 — 기준은 오늘이 속한 주(UTC 월요일,
 * 서버의 date_trunc('week', … UTC)와 같은 기준).
 */

export type WeeklyVolumePoint = { period: string; tonnage: number };

export type WeeklyVolumeSplit = {
  recentTotal: number;
  priorTotal: number;
  deltaPct: number | null;
};

const DAY_MS = 86_400_000;

function utcWeekStartMs(date: Date): number {
  const dayStart = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const weekday = new Date(dayStart).getUTCDay(); // 0=일 … 6=토
  const sinceMonday = (weekday + 6) % 7;
  return dayStart - sinceMonday * DAY_MS;
}

function periodStartMs(period: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(period);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function splitWeeklyVolume(
  series: WeeklyVolumePoint[],
  now: Date,
  halfWeeks = 4,
): WeeklyVolumeSplit {
  const currentWeek = utcWeekStartMs(now);
  const recentFrom = currentWeek - (halfWeeks - 1) * 7 * DAY_MS;
  const priorFrom = recentFrom - halfWeeks * 7 * DAY_MS;

  let recentTotal = 0;
  let priorTotal = 0;
  for (const point of series) {
    const start = periodStartMs(point.period);
    if (start === null) continue;
    const tonnage = Number.isFinite(point.tonnage) ? point.tonnage : 0;
    if (start >= recentFrom) recentTotal += tonnage;
    else if (start >= priorFrom) priorTotal += tonnage;
  }

  let deltaPct: number | null = null;
  if (priorTotal > 0) {
    deltaPct = ((recentTotal - priorTotal) / priorTotal) * 100;
  } else if (recentTotal > 0) {
    deltaPct = 100;
  }
  return { recentTotal, priorTotal, deltaPct };
}
