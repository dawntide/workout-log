/**
 * 종목 부위(DB `exercise.category`, 영문 키)의 화면 표기.
 *
 * 카탈로그는 "Legs·Back" 같은 영문 키를 저장한다. 한국어 화면에 그대로 내보내지 않도록
 * 한 곳에서 옮긴다(2026-12-23 검수). 표에 없는 값(사용자가 직접 입력한 부위)은 원문 그대로.
 */
const CATEGORY_LABELS_KO: Record<string, string> = {
  legs: "하체",
  back: "등",
  chest: "가슴",
  shoulder: "어깨",
  shoulders: "어깨",
  arm: "팔",
  arms: "팔",
  core: "코어",
  glute: "둔근",
  glutes: "둔근",
  quads: "대퇴사두",
  hamstrings: "햄스트링",
  biceps: "이두",
  triceps: "삼두",
  cardio: "유산소",
};

export function exerciseCategoryLabel(category: string, locale: "ko" | "en"): string {
  if (locale !== "ko") return category;
  return CATEGORY_LABELS_KO[category.trim().toLowerCase()] ?? category;
}
