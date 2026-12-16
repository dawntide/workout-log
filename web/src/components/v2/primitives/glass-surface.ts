/**
 * 의미색이 비치는 유리 면(강조 카드·PR 카드·위험 카드 등).
 *
 * 유리 화면에서는 카드보다 조금 짙은 막(--v2-glass-tinted) 위에 의미색을 --v2-glass-wash-tint
 * 농도로 한 겹 깐다. 카드 막(--v2-glass-card)은 대비 여유가 거의 없어 그 위에 바로 깔면 의미색
 * 글자가 4.5:1 아래로 내려간다. 유리 변수가 없는 곳(로그인·온보딩 같은 오브 없는 화면, 그 위 바텀 시트)에서는
 * 농도가 0%라 덧칠이 투명해지고 fallback(기존 불투명 색)이 그대로 쓰인다.
 * 글자 대비는 test:a11y:contrast가 layout.css의 농도로 검사한다.
 */
export function v2TintedGlass(color: string, fallback: string): string {
  // 한 색(color-mix)으로 만든다. 반투명 막과 섞어도 결과는 "막 위에 의미색을 wash만큼 덧칠"과 같고,
  // background-color 하나로 남아 표면 감사(e2e surface-audit)가 의미색까지 잰다.
  return `color-mix(in srgb, ${color} var(--v2-glass-wash-tint, 0%), var(--v2-glass-tinted, ${fallback}))`;
}
