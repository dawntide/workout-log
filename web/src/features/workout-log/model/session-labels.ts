import { parseSessionKey } from "@workout/core/session-key";

/**
 * 세션 키에서 사이클/주차/일차 배지 문구를 만든다(C2W3D1 · W3D1).
 * 날짜형 키처럼 좌표가 없는 종류는 배지를 만들지 않는다.
 */
export function deriveSessionLabel(sessionKey: string | null | undefined): string | null {
  if (!sessionKey) return null;
  const parsed = parseSessionKey(sessionKey);
  if (!parsed) return null;
  if (parsed.kind === "cycle-wave" || parsed.kind === "date-progression") {
    return `C${parsed.cycle}W${parsed.week}D${parsed.day}`;
  }
  if (parsed.kind === "wave") {
    return `W${parsed.week}D${parsed.day}`;
  }
  return null;
}

/**
 * 헤더 eyebrow에 덧붙일 세션 타입 문구.
 * 배지와 같은 값이거나 배지의 일차를 되풀이하면(예: "W3D1" vs "…D1") 중복이라 생략한다.
 */
export function deriveSessionTypeLabel({
  sessionType,
  day,
  sessionLabel,
}: {
  sessionType: string | null | undefined;
  day: number | null | undefined;
  sessionLabel: string | null;
}): string | null {
  const trimmed = sessionType?.trim();
  if (!trimmed) return null;
  if (sessionLabel && trimmed === sessionLabel) return null;
  if (sessionLabel && trimmed.endsWith(`D${day ?? ""}`)) return null;
  return trimmed;
}

/** `YYYY-MM-DD`에 일수를 더해 같은 형식으로 돌려준다. 로컬 자정 기준(달·연 경계 자동 처리). */
export function addDaysToDateKey(dateKey: string, delta: number): string | null {
  if (!dateKey) return null;
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  date.setDate(date.getDate() + delta);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * REF5 세션의 이름("하드 스쿼트 · 벤치 집중"). 기록 화면은 시작 때 동결된 스냅샷의 결정, 홈은
 * 미리보기 결정에서 읽는다.
 * `focus`는 마이크로 세션에서도 **다음 집중 차례**를 담으므로 세션형을 먼저 본다.
 */
export function deriveRef5SessionTitle(
  ref5Snapshot: Record<string, unknown> | null | undefined,
  locale: "ko" | "en",
): string | null {
  const decision = ref5Snapshot?.decision;
  if (!decision || typeof decision !== "object") return null;
  const { sessionType, focus, squatPrescription } = decision as Record<string, unknown>;
  const ko = locale === "ko";
  if (sessionType === "MICRO") return ko ? "마이크로 세션" : "Micro session";
  const squat =
    squatPrescription === "H3" || squatPrescription === "H2"
      ? ko ? "하드 스쿼트" : "Hard squat"
      : squatPrescription === "V"
        ? ko ? "볼륨 스쿼트" : "Volume squat"
        : null;
  const lift =
    focus === "BP"
      ? ko ? "벤치 집중" : "Bench focus"
      : focus === "PULL"
        ? ko ? "풀업 집중" : "Pull-up focus"
        : null;
  return squat && lift ? `${squat} · ${lift}` : null;
}

/** 페이지 머리글용 긴 날짜("12월 17일 목요일"). 홈의 날짜 줄과 같은 형식이다. */
export function formatDateLong(dateKey: string, locale: "ko" | "en"): string {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : "en-US", {
    month: locale === "ko" ? "long" : "short",
    day: "numeric",
    weekday: "long",
  }).format(date);
}
