# 홈 오늘 카드: 좁은 화면에서 세션 이름 한 줄 유지
> 구현: Gemini 4 Hydrogen High(agy). 계획·검증: Claude Code. 끝나면 보고하고 멈춘다.
기준: main 7d8fa50f, 2026-12-18. 저장소: C:\Dev\personal\workout-log (먼저 AGENTS.md를 읽는다)

## 목표
홈 "오늘의 운동" 카드의 제목 줄에는 세션 이름(h2, 예 "하드 스쿼트 · 풀업 집중")과 오른쪽 세트 수("0/10 세트")가 한 줄로 놓인다. 320px 화면에서는 세트 수가 자리를 차지해 세션 이름이 "하드 스쿼트 / · 풀업 집중" 두 줄로 꺾인다.
사용자가 승인한 시안 C대로 바꾼다. 제목 줄이 자리가 모자랄 때만 세트 수가 제목 아래 오른쪽으로 내려가고, 세션 이름은 한 줄을 지킨다. 390px처럼 자리가 넉넉하면 지금과 똑같다.

## 변경
파일 두 개만 고친다.

### 1. `web/src/widgets/home-dashboard/v2-home-dashboard.tsx` (TodayDeck 안 카드 제목 줄, 지금 159~179행)
제목 줄 `<div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: ..., padding: ... }}>`와 그 안의 두 요소만 바꾼다.
- 바깥 div style에 `flexWrap: "wrap"`과 `rowGap: "var(--v2-s-1)"`을 더한다. 기존 `gap: "var(--v2-s-3)"`은 `columnGap: "var(--v2-s-3)"`으로 바꾼다(`gap`과 `rowGap`을 같이 두지 않는다). `padding`은 그대로 둔다.
- h2 style에 `flex: "0 1 auto"`를 더한다. `margin: 0`, `minWidth: 0`, `overflowWrap: "anywhere"`는 그대로 둔다.
- 세트 수 span style에 `marginLeft: "auto"`를 더한다. `flexShrink: 0`, `color`는 그대로 둔다.
- 바깥 div 바로 위에 주석 한 줄: `{/* 자리가 모자라면 세트 수만 제목 아래로 내려간다. 세션 이름은 한 줄을 지킨다(320px). */}`

### 2. `web/e2e/ref5-user-journey.spec.ts` (테스트 "REF5 홈 오늘 카드: 미리보기 → 진행 중 → 기록")
`await expectNoHorizontalOverflow(page, "홈 REF5 미리보기 390px");` 줄 바로 다음에 아래를 그대로 넣는다.

```ts
  // 세트 수는 넓은 화면에선 제목과 같은 줄, 좁은 화면에선 제목 아래로 내려간다.
  // 어느 쪽이든 세션 이름은 한 줄이다(2026-12-18 승인 시안 C).
  const sessionTitle = page.getByRole("heading", { name: "하드 스쿼트 · 풀업 집중" });
  const setCount = page.getByText("0/10 세트", { exact: true });
  const wideTitle = (await sessionTitle.boundingBox())!;
  const wideCount = (await setCount.boundingBox())!;
  expect(wideCount.y + wideCount.height / 2).toBeGreaterThan(wideTitle.y);
  expect(wideCount.y + wideCount.height / 2).toBeLessThan(wideTitle.y + wideTitle.height);
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: viewport.height });
  await expect
    .poll(async () => Math.round((await sessionTitle.boundingBox())!.height))
    .toBe(Math.round(wideTitle.height));
  await expect(setCount).toBeVisible();
  await expectNoHorizontalOverflow(page, "홈 REF5 미리보기 320px");
  await page.setViewportSize(viewport);
```

## 순서
1. 2번 테스트를 먼저 넣는다. 이 E2E는 로컬 DB·서버 준비가 필요해 agy는 실행하지 않는다. 실패 확인(바꾸기 전 코드에서 320px 제목 높이가 두 배)과 통과 확인은 검증 쪽이 한다.
2. 1번을 구현한다.
3. 완료 기준의 명령을 실행한다.

## 금지
- git 명령으로 상태를 바꾸지 않는다(add, commit, stash, checkout, branch 등). 읽기(status, diff)만 허용.
- 위 두 파일 밖은 고치지 않는다. 카드의 다른 부분(윗줄 프로그램 이름·"지금 시작 기준", 운동 목록, 버튼), 다른 화면, 공용 컴포넌트, CSS 파일은 그대로 둔다.
- 글자 크기·색·padding 값, 세트 수 문구, 제목 문구를 바꾸지 않는다. `@container`·미디어 쿼리·JS로 폭을 재는 방식을 쓰지 않는다.
- 테스트를 느슨하게 하거나 다른 테스트를 고치지 않는다.
- 문서의 행 번호·코드가 실제 파일과 다르면 추측해서 고치지 말고 보고하고 멈춘다.

## 완료 기준
명령(저장소 루트에서, pnpm은 scoop 것을 쓴다. corepack pnpm 금지):
- `pnpm -C web typecheck` → 오류 0
- `pnpm -C web lint` → 오류 0
- `pnpm -C web lint:design` → 위반 0
- `pnpm -C web test:unit` → 실패 0

화면 기준(검증 쪽이 확인): 승인 시안 `C:\Users\Admin\AppData\Local\Temp\claude\s\517253611603\scratchpad\home-card-mock-c.png`. 390px는 지금과 같고(세트 수가 제목 오른쪽 같은 줄), 320px는 세션 이름 한 줄 + 세트 수가 그 아래 오른쪽. 라이트·다크 모두.

보고(한국어): 바꾼 파일, 명령별 결과(통과/실패와 오류 요약), 문서와 다르게 한 점(없으면 "없음").
