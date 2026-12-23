// plans-manage 순수 모델 — 화면(widgets/plans-manage-screen)에서 추출.
// 전부 프레임워크-무관 순수 함수/타입(감사 2026-07 §5.4-4 god-component 분해 1단계:
// "로직의 features/*/model 이동부터"). 데이터 로딩/뮤테이션 훅 추출은 후속.
import type { JudgmentHistoryEntry } from "@workout/core/progression/event-history";
import type { PlanForManage } from "@/server/services/plans/get-plans-for-manage";
import { selectDisplayStrengthBaselineKeys } from "@workout/core/program-store/model";
import type { Ref5Status } from "@workout/core/program-engine/ref5-status";
import { koreanExerciseLabel } from "@workout/core/exercise/catalog";

export type Plan = PlanForManage;
export type StrengthBaselineDraft = Record<string, { oneRepMaxKg: number; trainingMaxKg: number }>;

export type IncrementDraftEntry = {
  increaseKg: number;
  decreaseKg: number;
  defaultIncreaseKg: number;
  defaultResetFactor: number;
  workKg: number;
};
export type IncrementDraft = Record<string, IncrementDraftEntry>;

export type TargetLastEvent = {
  lastDeltaKg: number | null;
  lastEventType: "INCREASE" | "HOLD" | "RESET" | null;
};

export type ProgressionStateApiResponse = {
  program: string | null;
  state: {
    cycle: number;
    week: number;
    day: number;
    // v0.5.1 F4: 라이트 블록(회복) 진행 중 여부 — asymptote 하이브리드 전용 플래그.
    lightBlockMode?: boolean;
    targets: Record<string, { workKg: number; progressionTarget?: string; failureStreak: number; successStreak: number }>;
  } | null;
  effectiveRules?: Record<
    string,
    {
      progressionTarget: string;
      increaseKg: number;
      decreaseKg: number | null;
      resetFactor: number;
      defaultIncreaseKg: number;
      defaultResetFactor: number;
    }
  >;
  targetsLastEvent?: Record<string, TargetLastEvent>;
  /** 누적 판정 이력 — 서버가 카드와 같은 조립기로 만든 행을 그대로 싣는다. */
  judgmentHistory?: JudgmentHistoryEntry[];
  /** 타깃별 실제 종목명(프로그램 정의에 한 종목만 있을 때). PULL이 바벨 로우인 플랜 구분용. */
  targetExerciseNames?: Record<string, string>;
  ref5Status?: Ref5Status | null;
};

export const TARGET_LABELS: Record<string, string> = {
  SQUAT: "Squat",
  BENCH: "Bench",
  DEADLIFT: "Deadlift",
  OHP: "OHP",
  PULL: "Pull",
};

export const TARGET_PRIORITY = ["SQUAT", "BENCH", "DEADLIFT", "OHP", "PULL"];
export const RECENT_THRESHOLD_DAYS = 7;

export function toRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

export function readPositiveNumberMap(value: unknown) {
  const source = toRecord(value);
  const next: Record<string, number> = {};
  for (const [rawKey, rawValue] of Object.entries(source)) {
    const key = rawKey.trim().toUpperCase();
    const parsed = Number(rawValue);
    if (!key || !Number.isFinite(parsed) || parsed <= 0) continue;
    next[key] = Math.round(parsed * 100) / 100;
  }
  return next;
}

export function createStrengthBaselineDraft(params: unknown): StrengthBaselineDraft {
  const source = toRecord(params);
  const oneRepMaxKg = readPositiveNumberMap(source.oneRepMaxKg);
  const trainingMaxKg = readPositiveNumberMap(source.trainingMaxKg);
  const allKeys = Array.from(new Set([...Object.keys(oneRepMaxKg), ...Object.keys(trainingMaxKg)]));
  // per-exercise(EX_) 키와 짝을 이루는 family canonical 키(예: EX_BENCH_PRESS ↔ BENCH)는
  // 같은 운동의 중복 행이므로 표시에서 접는다. baseline 값 자체는 저장 시 fallbackKey로 동기화해 보존.
  const keys = selectDisplayStrengthBaselineKeys(allKeys).sort();

  const next: StrengthBaselineDraft = {};
  for (const key of keys) {
    next[key] = {
      oneRepMaxKg: oneRepMaxKg[key] ?? 0,
      trainingMaxKg: trainingMaxKg[key] ?? 0,
    };
  }
  return next;
}

export function targetLabelFromKey(key: string) {
  if (TARGET_LABELS[key]) return TARGET_LABELS[key];
  if (key.startsWith("EX_")) {
    return key
      .slice(3)
      .split("_")
      .filter(Boolean)
      .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
      .join(" ");
  }
  return key;
}

// 한국어 화면의 현재 진행 상태 라벨 — 판정 이력(feedback-catalog의 LIFT_LABEL)과 같은 말.
const TARGET_LABELS_KO: Record<string, string> = {
  SQUAT: "스쿼트",
  BENCH: "벤치프레스",
  DEADLIFT: "데드리프트",
  OHP: "오버헤드프레스",
  PULL: "풀업",
};

export function shortTargetLabel(
  key: string,
  exerciseNames?: Record<string, string>,
  locale: "ko" | "en" = "en",
) {
  // PULL은 프로그램마다 종목이 다르다(풀업/바벨 로우) — 정의에서 읽은 실제 종목명이 있으면 그것.
  if (key === "PULL" && exerciseNames?.PULL) {
    const name = exerciseNames.PULL;
    return locale === "ko" ? koreanExerciseLabel(name) ?? name : name;
  }
  if (locale === "ko" && TARGET_LABELS_KO[key]) return TARGET_LABELS_KO[key];
  if (key === "DEADLIFT") return "DL";
  if (TARGET_LABELS[key]) return TARGET_LABELS[key];
  return targetLabelFromKey(key);
}

/**
 * 자동 진행 타깃 키를 맨몸 운동 감지용 이름으로 매핑.
 * 카드 라벨("Pull")은 isBodyweightExerciseName과 매칭되지 않으므로 키로 판별한다.
 * 정의에서 읽은 종목명이 없을 때 PULL → Pull-Up, EX_PULL_UP → "Pull Up" (둘 다 매칭됨).
 */
export function bodyweightExerciseNameForTargetKey(
  key: string,
  exerciseNames?: Record<string, string>,
): string {
  // 정의에 실제 종목명이 있으면 그것으로 판별한다(Greyskull의 PULL = Barbell Row → 맨몸 아님).
  if (exerciseNames?.[key]) return exerciseNames[key]!;
  if (key === "PULL") return "Pull-Up";
  return targetLabelFromKey(key);
}

export function formatKg(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function planWithPatchedFields(prevPlan: Plan, updatedPlan: Plan): Plan {
  return {
    ...prevPlan,
    ...updatedPlan,
    baseProgramName: updatedPlan.baseProgramName ?? prevPlan.baseProgramName,
    lastPerformedAt: updatedPlan.lastPerformedAt ?? prevPlan.lastPerformedAt,
  };
}

// 앱 로케일로 표기한다(기기·브라우저 기본 로케일을 따르면 한국어 화면에 "12/16/2026, 8:11 AM"이 섞인다).
// 시간대는 기기 시간대를 그대로 쓴다.
export function formatDateTime(value: string, locale: "ko" | "en" = "en") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function daysSince(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const diffMs = Date.now() - date.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function formatRelativeDays(days: number | null, locale: "ko" | "en") {
  if (days === null) return null;
  if (days <= 0) return locale === "ko" ? "오늘" : "Today";
  if (days === 1) return locale === "ko" ? "어제" : "Yesterday";
  if (days < 7) return locale === "ko" ? `${days}일 전` : `${days}d ago`;
  if (days < 30) {
    const w = Math.floor(days / 7);
    return locale === "ko" ? `${w}주 전` : `${w}w ago`;
  }
  if (days < 365) {
    const m = Math.floor(days / 30);
    return locale === "ko" ? `${m}개월 전` : `${m}mo ago`;
  }
  const y = Math.floor(days / 365);
  return locale === "ko" ? `${y}년 전` : `${y}y ago`;
}

export function normalizeSearchText(...values: Array<string | null | undefined>) {
  return values
    .map((value) => String(value ?? "").trim().toLowerCase())
    .filter(Boolean)
    .join(" ");
}

/**
 * MANUAL 타입이어도 Greyskull·StrongLifts처럼 자동 증량이 켜진 플랜이 있다(params.autoProgression).
 * 그런 플랜을 "수동"이라 부르면 실제 동작과 반대라 "자동 진행"으로 보인다(2026-12-23 검수).
 */
function isAutoProgressingManualPlan(type: Plan["type"], params: unknown) {
  if (type !== "MANUAL" || !params || typeof params !== "object") return false;
  return (params as { autoProgression?: unknown }).autoProgression === true;
}

export function planTypeChipTone(type: Plan["type"], params?: unknown) {
  if (type === "COMPOSITE") return "info" as const;
  if (type === "MANUAL" && !isAutoProgressingManualPlan(type, params)) return "neutral" as const;
  return "accent" as const;
}

export function planTypeLabel(type: Plan["type"], locale: "ko" | "en", params?: unknown) {
  if (type === "COMPOSITE") return locale === "ko" ? "복합" : "Composite";
  if (isAutoProgressingManualPlan(type, params)) return locale === "ko" ? "자동 진행" : "Auto";
  if (type === "MANUAL") return locale === "ko" ? "수동" : "Manual";
  return locale === "ko" ? "프로그램" : "Program";
}
