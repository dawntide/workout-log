/**
 * 프로그램 태그(템플릿 `tags`, 영문 소문자 키)의 화면 표기.
 *
 * 한국어 화면에 "manual·strength·linear" 같은 내부 키가 그대로 나가지 않게 한다.
 * 프로그램 이름·약어(5/3/1, nSuns, PPL, AMRAP 등)는 고유명사라 그대로 둔다.
 * 표에 없는 태그(사용자가 직접 만든 태그 포함)는 원문 그대로.
 */
const TAG_LABELS_KO: Record<string, string> = {
  strength: "근력",
  hypertrophy: "근비대",
  power: "파워",
  manual: "수동 진행",
  custom: "직접 만듦",
  novice: "입문",
  beginner: "입문",
  intermediate: "중급",
  advanced: "고급",
  barbell: "바벨",
  linear: "선형 진행",
  periodization: "주기화",
  "block-periodization": "블록 주기화",
  "weekly-progression": "주간 진행",
  "weekly-undulation": "주간 파동",
  adaptive: "적응형",
  "session-based": "세션 단위",
  "upper-lower": "상하체 분할",
  tiers: "단계별",
  "top-set": "탑세트",
  ramping: "점증 세트",
  "high-frequency": "고빈도",
  "low-frequency": "저빈도",
  "high-volume": "고볼륨",
  coach: "코치",
};

const TAG_LABELS_EN: Record<string, string> = {
  amrap: "AMRAP",
  "tactical-barbell": "Tactical Barbell",
};

export function programTagLabel(tag: string, locale: "ko" | "en"): string {
  const key = tag.trim().toLowerCase();
  if (locale === "ko" && TAG_LABELS_KO[key]) return TAG_LABELS_KO[key];
  return TAG_LABELS_EN[key] ?? tag;
}
