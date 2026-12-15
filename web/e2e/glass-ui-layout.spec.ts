import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  readActivePlanIdSetting,
  resolveActivePlan,
  type ActivePlanCandidate,
} from "@workout/core/active-plan";
import { REF5_PROTOCOL_VERSION } from "@workout/core/program-engine/ref5";
import { isRef5PlanParams } from "../src/lib/workout-record/ref5-plan";

const NAV_TIMEOUT = 30_000;
const VIEWPORTS = [320, 340, 350, 360, 375, 390, 768, 1280] as const;

type WorkoutLogPlanApiCandidate = ActivePlanCandidate & {
  id: string;
  params?: Record<string, unknown> | null;
};

type WorkoutLogActivePlanApiSnapshot = {
  plansOk: boolean;
  plansStatus: number;
  plansJson: unknown;
  settingsOk: boolean;
  settingsStatus: number;
  settingsJson: unknown;
};

type ActivePlanRef5Evaluation =
  | { kind: "ref5"; planId: string }
  | { kind: "non-ref5"; planId: string }
  | { kind: "unknown"; reason: string };

type ExerciseListFallbackDecision =
  | { action: "skip"; reason: string }
  | { action: "require-panel"; failureMessage: string };

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * 브라우저에서는 /api/plans · /api/settings 원본 응답만 읽고,
 * 활성 플랜 및 REF5 판정은 Playwright 측에서 앱과 동일한 함수로 계산한다.
 */
async function readWorkoutLogActivePlanApiSnapshot(
  page: Page,
): Promise<WorkoutLogActivePlanApiSnapshot> {
  return page.evaluate(async () => {
    const [plansRes, settingsRes] = await Promise.all([
      fetch("/api/plans"),
      fetch("/api/settings"),
    ]);
    return {
      plansOk: plansRes.ok,
      plansStatus: plansRes.status,
      plansJson: plansRes.ok ? await plansRes.json().catch(() => null) : null,
      settingsOk: settingsRes.ok,
      settingsStatus: settingsRes.status,
      settingsJson: settingsRes.ok ? await settingsRes.json().catch(() => null) : null,
    };
  });
}

/**
 * web/src/features/workout-log/model/bootstrap.ts 111~115행과 동일한 규칙으로
 * 활성 플랜과 REF5 여부를 판정한다. 응답 실패·필수 데이터 누락은 unknown으로 반환한다.
 */
function evaluateWorkoutLogActivePlanRef5(
  snapshot: WorkoutLogActivePlanApiSnapshot,
  options?: { urlPlanId?: string | null },
): ActivePlanRef5Evaluation {
  if (!snapshot.plansOk || !snapshot.settingsOk) {
    return {
      kind: "unknown",
      reason: `API 응답 실패 (plans=${snapshot.plansStatus}, settings=${snapshot.settingsStatus})`,
    };
  }
  if (!isPlainRecord(snapshot.plansJson) || !Array.isArray(snapshot.plansJson.items)) {
    return { kind: "unknown", reason: "/api/plans 응답에 items 배열 누락" };
  }
  if (!isPlainRecord(snapshot.settingsJson) || !isPlainRecord(snapshot.settingsJson.settings)) {
    return { kind: "unknown", reason: "/api/settings 응답에 settings 객체 누락" };
  }

  const parsedItems: WorkoutLogPlanApiCandidate[] = [];
  for (const item of snapshot.plansJson.items) {
    if (!isPlainRecord(item) || typeof item.id !== "string" || item.id.trim() === "") {
      return { kind: "unknown", reason: "/api/plans 항목에 유효한 id 누락" };
    }
    parsedItems.push({
      id: item.id,
      isArchived:
        item.isArchived === true ? true : item.isArchived === false ? false : null,
      createdAt:
        typeof item.createdAt === "string" || item.createdAt instanceof Date
          ? item.createdAt
          : null,
      lastPerformedAt:
        typeof item.lastPerformedAt === "string" || item.lastPerformedAt instanceof Date
          ? item.lastPerformedAt
          : null,
      params: item.params as Record<string, unknown> | null | undefined,
    });
  }

  const activePlans = parsedItems.filter((entry) => entry.isArchived !== true);
  if (activePlans.length === 0) {
    return { kind: "unknown", reason: "선택 가능한 활성 플랜 없음" };
  }

  const settingsSnapshot = snapshot.settingsJson.settings as Record<
    string,
    string | number | boolean | null
  >;
  const activePlanId = readActivePlanIdSetting(settingsSnapshot);
  const urlPlanId = options?.urlPlanId?.trim() || null;

  const urlMatched = urlPlanId ? activePlans.find((entry) => entry.id === urlPlanId) : undefined;
  const pinnedBySetting = activePlanId
    ? activePlans.find((entry) => entry.id === activePlanId)
    : undefined;

  if (!urlMatched && !pinnedBySetting && activePlans.length > 1) {
    const hasAnyPerformed = activePlans.some((entry) => {
      if (!entry.lastPerformedAt) return false;
      const ms = new Date(entry.lastPerformedAt).getTime();
      return Number.isFinite(ms) && ms > 0;
    });
    if (!hasAnyPerformed) {
      const missingCreatedAt = activePlans.some((entry) => {
        if (!entry.createdAt) return true;
        return !Number.isFinite(new Date(entry.createdAt).getTime());
      });
      if (missingCreatedAt) {
        return {
          kind: "unknown",
          reason: "설정이 없는 다중 플랜의 createdAt/lastPerformedAt 순위 데이터 누락",
        };
      }
    }
  }

  const selected =
    urlMatched ??
    resolveActivePlan(activePlans, activePlanId) ??
    activePlans[0];

  if (!selected || !isPlainRecord(selected.params)) {
    return {
      kind: "unknown",
      reason: `활성 플랜(${selected?.id ?? "none"})의 params 객체 누락`,
    };
  }

  return isRef5PlanParams(selected.params)
    ? { kind: "ref5", planId: selected.id }
    : { kind: "non-ref5", planId: selected.id };
}

function decideExerciseListFallback(
  evaluation: ActivePlanRef5Evaluation,
  colorScheme: string,
): ExerciseListFallbackDecision {
  if (evaluation.kind === "non-ref5") {
    return {
      action: "skip",
      reason: `활성 플랜(${evaluation.planId})이 비-REF5 플랜이어서 시작 전 패널 비대상`,
    };
  }
  if (evaluation.kind === "ref5") {
    return {
      action: "require-panel",
      failureMessage: `활성 REF5 시작 전 패널(REF5 세션 결정)이 렌더링되지 않음 (${colorScheme}, planId=${evaluation.planId})`,
    };
  }
  return {
    action: "require-panel",
    failureMessage: `활성 플랜 REF5 판정 불가로 비대상 제외 거부 — ${evaluation.reason} (${colorScheme})`,
  };
}

async function skipIfUnauthenticated(page: Page) {
  const path = new URL(page.url()).pathname;
  test.skip(
    path.startsWith("/login"),
    "미인증 환경에서는 앱 화면이 렌더되지 않는다",
  );
}

async function dismissOnboardingIfPresent(page: Page) {
  if (new URL(page.url()).pathname === "/onboarding") {
    await page
      .getByRole("button", { name: "닫기", exact: true })
      .or(page.getByRole("button", { name: "Close", exact: true }))
      .click();
    await expect(page).toHaveURL(/\/$/);
  }
}

async function waitForFontsAndRender(page: Page) {
  await page.waitForLoadState("load");
  await expect(page.locator(".app-main")).toBeVisible({ timeout: NAV_TIMEOUT });
  await expect(page.getByText(/^(로딩 중\.\.\.|Loading\.\.\.)$/)).toBeHidden({
    timeout: NAV_TIMEOUT,
  });
  await page
    .waitForFunction(
      () => document.fonts.check('20px "Material Symbols Outlined"'),
      undefined,
      { timeout: 10_000 },
    )
    .catch(() => {});
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

async function expectNoHorizontalOverflow(page: Page, context: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `${context}: document scrollWidth(${metrics.scrollWidth}) > innerWidth(${metrics.innerWidth})`,
  ).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.clientWidth).toBe(metrics.innerWidth);
}

/**
 * 요소 중심을 기준으로 세로 44px · 가로 44px 구간을 1px 간격으로 elementFromPoint 검사한다.
 * 부모 overflow:hidden 잘림이나 인접 버튼 겹침이 있으면 즉시 실패한다.
 */
async function expectTapTarget44x44(locator: Locator, label: string) {
  const result = await locator.evaluate((el) => {
    el.scrollIntoView({ block: "center", inline: "center" });
    const rect = el.getBoundingClientRect();
    const cx = Math.round(rect.left + rect.width / 2);
    const cy = Math.round(rect.top + rect.height / 2);
    const hitTop = Math.ceil(rect.top + rect.height / 2 - 22);
    const hitLeft = Math.ceil(rect.left + rect.width / 2 - 22);

    let verticalHits = 0;
    let verticalMissedAt: number | null = null;
    for (let i = 0; i < 44; i += 1) {
      const y = hitTop + i;
      const hit = document.elementFromPoint(cx, y);
      if (hit && (hit === el || el.contains(hit))) {
        verticalHits += 1;
      } else if (verticalMissedAt === null) {
        verticalMissedAt = y;
      }
    }

    let horizontalHits = 0;
    let horizontalMissedAt: number | null = null;
    for (let i = 0; i < 44; i += 1) {
      const x = hitLeft + i;
      const hit = document.elementFromPoint(x, cy);
      if (hit && (hit === el || el.contains(hit))) {
        horizontalHits += 1;
      } else if (horizontalMissedAt === null) {
        horizontalMissedAt = x;
      }
    }

    return {
      width: rect.width,
      height: rect.height,
      verticalHits,
      verticalMissedAt,
      horizontalHits,
      horizontalMissedAt,
    };
  });

  expect(
    result.verticalHits,
    `${label}: 세로 44px 터치 영역 미달 (${result.verticalHits}/44, missed y=${result.verticalMissedAt})`,
  ).toBeGreaterThanOrEqual(44);
  expect(
    result.horizontalHits,
    `${label}: 가로 44px 터치 영역 미달 (${result.horizontalHits}/44, missed x=${result.horizontalMissedAt})`,
  ).toBeGreaterThanOrEqual(44);
}

test.describe("glass UI layout and touch targets", () => {
  test("1. 캘린더: 320~1280px 넘침 없음, 44x44px 날짜 버튼, 요일-날짜 열 정렬 (라이트/다크)", async ({
    page,
  }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/calendar", { timeout: NAV_TIMEOUT });
      await skipIfUnauthenticated(page);
      await waitForFontsAndRender(page);

      const card = page.locator(".calendar-month-card");
      await expect(card).toBeVisible({ timeout: NAV_TIMEOUT });

      const widths = colorScheme === "dark" ? VIEWPORTS : [320, 390, 768];
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        await expectNoHorizontalOverflow(page, `/calendar ${colorScheme} ${width}px`);

        const check = await card.evaluate((cardEl) => {
          const cardRect = cardEl.getBoundingClientRect();
          const headers = Array.from(
            cardEl.querySelectorAll<HTMLElement>('[aria-hidden="true"] > div.v2-eyebrow'),
          );
          const rows = Array.from(cardEl.querySelectorAll<HTMLElement>('[role="row"]'));
          const cells = Array.from(
            cardEl.querySelectorAll<HTMLElement>('button[role="gridcell"]'),
          );

          const headerCenters = headers.map((h) => {
            const r = h.getBoundingClientRect();
            return r.left + r.width / 2;
          });

          const outOfCard: string[] = [];
          const smallCells: string[] = [];
          const maxCenterDelta = rows.reduce((maxDelta, row) => {
            const rowCells = Array.from(
              row.querySelectorAll<HTMLElement>('button[role="gridcell"]'),
            );
            rowCells.forEach((cell, colIndex) => {
              const r = cell.getBoundingClientRect();
              if (r.width < 44 || r.height < 44) {
                smallCells.push(`${cell.textContent?.trim()}:${r.width}x${r.height}`);
              }
              if (r.left < cardRect.left - 0.5 || r.right > cardRect.right + 0.5) {
                outOfCard.push(
                  `${cell.textContent?.trim()}[${r.left.toFixed(1)},${r.right.toFixed(1)}] vs card[${cardRect.left.toFixed(1)},${cardRect.right.toFixed(1)}]`,
                );
              }
              const cellCenter = r.left + r.width / 2;
              const delta = Math.abs(cellCenter - (headerCenters[colIndex] ?? cellCenter));
              if (delta > maxDelta) maxDelta = delta;
            });
            return maxDelta;
          }, 0);

          const dock = document.querySelector<HTMLElement>(".v2-action-dock");
          const content = document.querySelector<HTMLElement>(".app-shell__content");
          const dockRect = dock?.getBoundingClientRect() ?? null;
          const contentRect = content?.getBoundingClientRect() ?? null;

          return {
            cardLeft: cardRect.left,
            cardRight: cardRect.right,
            viewportWidth: window.innerWidth,
            headerCount: headers.length,
            cellCount: cells.length,
            outOfCard,
            smallCells,
            maxCenterDelta,
            dockRight: dockRect?.right ?? null,
            contentLeft: contentRect?.left ?? null,
          };
        });

        expect(check.cardLeft).toBeGreaterThanOrEqual(-0.5);
        expect(check.cardRight).toBeLessThanOrEqual(width + 0.5);
        expect(check.headerCount).toBe(7);
        expect(check.cellCount).toBeGreaterThanOrEqual(28);
        expect(check.smallCells, `${width}px 44x44px 미달 셀`).toEqual([]);
        expect(check.outOfCard, `${width}px 카드 밖으로 나간 날짜 셀`).toEqual([]);
        expect(
          check.maxCenterDelta,
          `${width}px 요일-날짜 열 중심 차이(${check.maxCenterDelta}px) > 1px`,
        ).toBeLessThanOrEqual(1);

        if (width >= 768 && check.dockRight !== null && check.contentLeft !== null) {
          expect(check.dockRight).toBeLessThanOrEqual(check.contentLeft + 0.5);
        }
      }
    }
  });

  test("2. REF5 세션 시작 패널: 320~1280px 카드 내 수납 및 스위치 라벨 44px 확보", async ({
    page,
  }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/workout/log", { timeout: NAV_TIMEOUT });
      await skipIfUnauthenticated(page);

      if (new URL(page.url()).pathname === "/onboarding") {
        await dismissOnboardingIfPresent(page);
        await page.goto("/workout/log", { timeout: NAV_TIMEOUT });
      }

      const currentPath = new URL(page.url()).pathname;
      if (currentPath === "/program-store") {
        await waitForFontsAndRender(page);
        test.skip(true, "활성 플랜이 없어 /program-store로 이동됨 (비대상 상태)");
      }
      expect(
        currentPath,
        `/workout/log 예상 밖 리다이렉트 (${colorScheme}: ${currentPath})`,
      ).toBe("/workout/log");

      await waitForFontsAndRender(page);

      // WorkoutLogScreenContent 비동기 부트스트랩/컨텍스트 로딩 스켈레톤 종료 대기
      await expect(page.locator(".plan-selector-strip")).toBeHidden({ timeout: 15_000 });

      const errorState = page.getByText(
        /^(기록 화면 데이터를 불러오지 못했습니다|플랜 목록을 불러오지 못했습니다|Could not load workout log data|Could not load the plans list\.)$/,
      );
      if (await errorState.isVisible()) {
        throw new Error(`운동 기록 로드 오류: ${(await errorState.textContent())?.trim()}`);
      }

      const heading = page.getByRole("heading", { name: /^(REF5 세션 결정|REF5 session decision)$/ });
      const noPlansState = page.getByText(
        /^(선택 가능한 플랜이 없습니다|No plans available to select)$/,
      );
      const exerciseList = page.locator(
        'section[aria-label="운동 목록"], section[aria-label="Exercise list"]',
      );
      const blockedNotice = page.locator(
        '[aria-label="기록 안내 상태"], [aria-label="Log notice state"]',
      );

      let panelFailureMessage = `활성 REF5 시작 전 패널(REF5 세션 결정)이 렌더링되지 않음 (${colorScheme})`;

      if (!(await heading.isVisible())) {
        if (await noPlansState.isVisible()) {
          test.skip(true, "선택 가능한 플랜이 없어 REF5 시작 전 패널 비대상");
        }
        if (await blockedNotice.isVisible()) {
          test.skip(true, "기록 차단 안내 상태(blocked)로 REF5 시작 전 패널 비대상");
        }
        if (await exerciseList.isVisible()) {
          const hasRef5WindowPanel = await page
            .getByText(/^(기본 판정창|Base judgment windows)$/)
            .isVisible();
          if (hasRef5WindowPanel) {
            test.skip(true, "REF5 세션이 이미 진행 중이어서 시작 전 패널 비대상");
          }

          // 비-REF5 플랜인지 API 응답을 Playwright 쪽 핵심 판정 함수로 재확인 —
          // 활성 REF5 플랜이거나 판정 불가면 비대상으로 확정하지 않고 아래 패널 검사에서 실패시킨다.
          const apiSnapshot = await readWorkoutLogActivePlanApiSnapshot(page);
          const planEvaluation = evaluateWorkoutLogActivePlanRef5(apiSnapshot, {
            urlPlanId: new URL(page.url()).searchParams.get("planId"),
          });
          const fallbackDecision = decideExerciseListFallback(planEvaluation, colorScheme);
          if (fallbackDecision.action === "skip") {
            test.skip(true, fallbackDecision.reason);
          } else {
            panelFailureMessage = fallbackDecision.failureMessage;
          }
        }
      }

      // 활성 REF5 시작 전 상태(또는 판별 불가 상태)에서는 비동기 렌더를 기다리고 누락 시 실패한다.
      await expect(heading, panelFailureMessage).toBeVisible({ timeout: 5_000 });

      const card = heading.locator("xpath=ancestor::div[contains(@class,'v2-card')][1]");
      const widths = colorScheme === "dark" ? VIEWPORTS : [320, 390, 768];

      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        await expectNoHorizontalOverflow(page, `/workout/log ${colorScheme} ${width}px`);

        const check = await card.evaluate((cardEl) => {
          const cardRect = cardEl.getBoundingClientRect();
          const dtInput = cardEl.querySelector<HTMLInputElement>('input[type="datetime-local"]');
          const bwInput = cardEl.querySelector<HTMLInputElement>('input[type="number"]');
          const switchCheckbox = cardEl.querySelector<HTMLInputElement>('input[type="checkbox"]');
          const switchLabel = switchCheckbox?.closest("label");
          const buttons = Array.from(cardEl.querySelectorAll<HTMLButtonElement>("button"));

          const elementsToContain: Array<{ name: string; rect: DOMRect }> = [];
          if (dtInput) elementsToContain.push({ name: "datetime-local", rect: dtInput.getBoundingClientRect() });
          if (bwInput) elementsToContain.push({ name: "bodyweight", rect: bwInput.getBoundingClientRect() });
          if (switchLabel) elementsToContain.push({ name: "manualMicroLabel", rect: switchLabel.getBoundingClientRect() });
          buttons.forEach((btn, i) => {
            elementsToContain.push({
              name: btn.textContent?.trim() || `button-${i}`,
              rect: btn.getBoundingClientRect(),
            });
          });

          const outOfCard = elementsToContain
            .filter(
              ({ rect }) =>
                rect.left < cardRect.left - 0.5 || rect.right > cardRect.right + 0.5,
            )
            .map(
              ({ name, rect }) =>
                `${name}[${rect.left.toFixed(1)},${rect.right.toFixed(1)}] vs card[${cardRect.left.toFixed(1)},${cardRect.right.toFixed(1)}]`,
            );

          return {
            cardLeft: cardRect.left,
            cardRight: cardRect.right,
            dtStep: dtInput?.getAttribute("step") ?? null,
            dtWidth: dtInput?.getBoundingClientRect().width ?? 0,
            switchLabelHeight: switchLabel?.getBoundingClientRect().height ?? 0,
            buttonHeights: buttons.map((b) => ({
              text: b.textContent?.trim() ?? "",
              height: b.getBoundingClientRect().height,
            })),
            outOfCard,
          };
        });

        expect(check.cardLeft).toBeGreaterThanOrEqual(-0.5);
        expect(check.cardRight).toBeLessThanOrEqual(width + 0.5);
        expect(check.outOfCard, `${width}px REF5 카드 밖 넘침`).toEqual([]);
        expect(check.dtStep).toBe("1");
        expect(check.dtWidth).toBeGreaterThanOrEqual(180);
        expect(check.switchLabelHeight).toBeGreaterThanOrEqual(44);
        for (const btn of check.buttonHeights) {
          expect(btn.height, `${width}px 버튼 '${btn.text}' 높이`).toBeGreaterThanOrEqual(44);
        }
      }
    }
  });

  test("3. 더보기: 최외곽 배경 투명화(단절 제거) 및 환영 투어 링크 44x44px 확보", async ({
    page,
  }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/settings", { timeout: NAV_TIMEOUT });
      await skipIfUnauthenticated(page);
      await waitForFontsAndRender(page);

      const tourLink = page.locator('a[href="/onboarding"]');
      await expect(tourLink).toBeVisible({ timeout: NAV_TIMEOUT });

      for (const width of [320, 390, 768, 1024, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await expectNoHorizontalOverflow(page, `/settings ${colorScheme} ${width}px`);

        const bgCheck = await page.evaluate(() => {
          const pageEl = document.querySelector<HTMLElement>(".app-shell__page");
          const moreRoot = pageEl?.firstElementChild as HTMLElement | null;
          const firstSectionCard = moreRoot?.querySelector<HTMLElement>(".v2-card");
          return {
            moreRootBg: moreRoot ? window.getComputedStyle(moreRoot).backgroundColor : null,
            cardBg: firstSectionCard
              ? window.getComputedStyle(firstSectionCard).backgroundColor
              : null,
          };
        });

        expect(bgCheck.moreRootBg).toBe("rgba(0, 0, 0, 0)");
        expect(bgCheck.cardBg).not.toBeNull();
        expect(bgCheck.cardBg).not.toBe("rgba(0, 0, 0, 0)");
      }

      await page.setViewportSize({ width: 390, height: 844 });
      await expectTapTarget44x44(tourLink, `더보기 환영 투어 링크 (${colorScheme})`);
    }
  });

  test("4. 통계: 좁은 폭 종목명 식별성·비겹침·넓은 화면 2열 유지 및 44x44px 터치 영역", async ({
    page,
  }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/?deck=stats", { timeout: NAV_TIMEOUT });
      await skipIfUnauthenticated(page);
      await waitForFontsAndRender(page);

      // Stats1RMDetailed는 dynamic(ssr: false)라 마운트를 기다린다.
      const btn7d = page.getByRole("button", { name: "7D", exact: true });
      await expect(btn7d).toBeVisible({ timeout: NAV_TIMEOUT });

      const selectors = page.locator(".stats-1rm-selectors");
      await expect(selectors).toBeVisible({ timeout: NAV_TIMEOUT });
      const exerciseBtn = selectors.locator("button").nth(0);
      const filterBtn = selectors.locator("button").nth(1);

      for (const width of [320, 360, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await expectNoHorizontalOverflow(page, `/?deck=stats ${colorScheme} ${width}px`);

        const layoutCheck = await selectors.evaluate((container) => {
          const containerRect = container.getBoundingClientRect();
          const buttons = container.querySelectorAll<HTMLButtonElement>("button");
          const exBtn = buttons[0];
          const fltBtn = buttons[1];
          const exVal = exBtn?.querySelector<HTMLElement>(".stats-1rm-selector-value");
          const fltVal = fltBtn?.querySelector<HTMLElement>(".stats-1rm-selector-value");

          const exStyle = exVal ? window.getComputedStyle(exVal) : null;
          const fltStyle = fltVal ? window.getComputedStyle(fltVal) : null;

          const measure = () => {
            const exR = exBtn.getBoundingClientRect();
            const fltR = fltBtn.getBoundingClientRect();
            const cR = container.getBoundingClientRect();
            const overlaps =
              exR.left < fltR.right - 0.5 &&
              exR.right > fltR.left + 0.5 &&
              exR.top < fltR.bottom - 0.5 &&
              exR.bottom > fltR.top + 0.5;
            return {
              containerWidth: cR.width,
              exWidth: exR.width,
              exHeight: exR.height,
              fltWidth: fltR.width,
              fltHeight: fltR.height,
              exLeft: exR.left,
              exRight: exR.right,
              exTop: exR.top,
              exBottom: exR.bottom,
              fltLeft: fltR.left,
              fltRight: fltR.right,
              fltTop: fltR.top,
              fltBottom: fltR.bottom,
              cLeft: cR.left,
              cRight: cR.right,
              overlaps,
              exScrollW: exVal?.scrollWidth ?? 0,
              exClientW: exVal?.clientWidth ?? 0,
              exScrollH: exVal?.scrollHeight ?? 0,
              exClientH: exVal?.clientHeight ?? 0,
              fltScrollW: fltVal?.scrollWidth ?? 0,
              fltClientW: fltVal?.clientWidth ?? 0,
            };
          };

          const current = measure();

          // 긴 운동명을 임시로 넣어 줄바꿈·비겹침·비클리핑을 검증한 뒤 즉시 원상복구한다.
          const originalText = exVal?.textContent ?? "";
          let longName = current;
          if (exVal) {
            try {
              exVal.textContent = "SINGLE-ARM OVERHEAD KETTLEBELL TURKISH GET-UP";
              longName = measure();
            } finally {
              exVal.textContent = originalText;
            }
          }

          return {
            containerLeft: containerRect.left,
            containerRight: containerRect.right,
            exWhiteSpace: exStyle?.whiteSpace ?? null,
            exTextOverflow: exStyle?.textOverflow ?? null,
            fltWhiteSpace: fltStyle?.whiteSpace ?? null,
            fltTextOverflow: fltStyle?.textOverflow ?? null,
            exText: originalText.trim(),
            current,
            longName,
          };
        });

        expect(layoutCheck.exText.length).toBeGreaterThan(0);
        expect(layoutCheck.exWhiteSpace).not.toBe("nowrap");
        expect(layoutCheck.exTextOverflow).not.toBe("ellipsis");
        expect(layoutCheck.fltWhiteSpace).not.toBe("nowrap");
        expect(layoutCheck.fltTextOverflow).not.toBe("ellipsis");

        for (const [caseName, m] of [
          ["current", layoutCheck.current],
          ["longName", layoutCheck.longName],
        ] as const) {
          const ctx = `${colorScheme} ${width}px (${caseName})`;
          expect(m.exWidth, `${ctx} 운동 선택 버튼 가로 < 44`).toBeGreaterThanOrEqual(44);
          expect(m.exHeight, `${ctx} 운동 선택 버튼 세로 < 44`).toBeGreaterThanOrEqual(44);
          expect(m.fltWidth, `${ctx} 필터 버튼 가로 < 44`).toBeGreaterThanOrEqual(44);
          expect(m.fltHeight, `${ctx} 필터 버튼 세로 < 44`).toBeGreaterThanOrEqual(44);
          expect(m.overlaps, `${ctx} 운동 선택과 필터 버튼 겹침`).toBe(false);
          expect(m.exLeft, `${ctx} 운동 버튼 왼쪽 초과`).toBeGreaterThanOrEqual(m.cLeft - 0.5);
          expect(m.exRight, `${ctx} 운동 버튼 오른쪽 초과`).toBeLessThanOrEqual(m.cRight + 0.5);
          expect(m.fltRight, `${ctx} 필터 버튼 오른쪽 초과`).toBeLessThanOrEqual(m.cRight + 0.5);
          expect(m.exScrollW, `${ctx} 운동명 가로 잘림`).toBeLessThanOrEqual(m.exClientW + 1);
          expect(m.exScrollH, `${ctx} 운동명 세로 잘림`).toBeLessThanOrEqual(m.exClientH + 2);
          expect(m.fltScrollW, `${ctx} 필터명 가로 잘림`).toBeLessThanOrEqual(m.fltClientW + 1);

          if (width < 520) {
            expect(m.exWidth, `${ctx} 좁은 폭 운동 선택 영역 폭`).toBeGreaterThanOrEqual(
              m.containerWidth - 1,
            );
            expect(m.exBottom, `${ctx} 좁은 폭 세로 스택 간격`).toBeLessThanOrEqual(
              m.fltTop - 4,
            );
          } else {
            expect(Math.abs(m.exTop - m.fltTop), `${ctx} 넓은 화면 2열 정렬`).toBeLessThanOrEqual(2);
            expect(m.exRight, `${ctx} 넓은 화면 2열 좌우 간격`).toBeLessThanOrEqual(m.fltLeft - 4);
          }
        }
      }

      for (const tapWidth of [320, 390]) {
        await page.setViewportSize({ width: tapWidth, height: 844 });
        await expectTapTarget44x44(
          exerciseBtn,
          `통계 운동종목 선택 (${colorScheme} ${tapWidth}px)`,
        );
        await expectTapTarget44x44(
          filterBtn,
          `통계 필터링 선택 (${colorScheme} ${tapWidth}px)`,
        );
      }

      await page.setViewportSize({ width: 390, height: 844 });
      for (const label of ["7D", "1M", "3M", "ALL"]) {
        await expectTapTarget44x44(
          page.getByRole("button", { name: label, exact: true }),
          `통계 ${label} (${colorScheme})`,
        );
      }

      const rangeBtn = page.getByRole("button", { name: /^(기간 지정|Choose date range)$/ });
      await expectTapTarget44x44(rangeBtn, `통계 기간 지정 (${colorScheme})`);

      const viewAllLink = page.locator('a[href="/stats/prs"]').first();
      await expect(viewAllLink).toBeVisible({ timeout: NAV_TIMEOUT });
      await expectTapTarget44x44(viewAllLink, `통계 전체 보기 (${colorScheme})`);
    }
  });

  test("5. REF5 활성 플랜 판정 분기: 다중 플랜 선택·최근 수행 순위·판정 불가 검증", async ({
    page,
  }) => {
    let mockPlansResponse: { status: number; body: unknown } = {
      status: 200,
      body: { items: [] },
    };
    let mockSettingsResponse: { status: number; body: unknown } = {
      status: 200,
      body: { settings: {} },
    };

    await page.route("**/api/plans", async (route) => {
      await route.fulfill({
        status: mockPlansResponse.status,
        contentType: "application/json",
        body: JSON.stringify(mockPlansResponse.body),
      });
    });
    await page.route("**/api/settings", async (route) => {
      await route.fulfill({
        status: mockSettingsResponse.status,
        contentType: "application/json",
        body: JSON.stringify(mockSettingsResponse.body),
      });
    });

    await page.goto("/login", { timeout: NAV_TIMEOUT });

    const runMockedCheck = async (options?: { urlPlanId?: string | null }) => {
      const snapshot = await readWorkoutLogActivePlanApiSnapshot(page);
      const evaluation = evaluateWorkoutLogActivePlanRef5(snapshot, options);
      const decision = decideExerciseListFallback(evaluation, "dark");
      return { evaluation, decision };
    };

    // 1-a. 다중 플랜 [other, ref5] + state.activePlanId = ref5 -> REF5 판정(skip 금지)
    mockPlansResponse = {
      status: 200,
      body: {
        items: [
          {
            id: "plan-other",
            isArchived: false,
            createdAt: "2026-12-10T00:00:00.000Z",
            lastPerformedAt: "2026-12-14T00:00:00.000Z",
            params: { programFamily: "asymptote" },
          },
          {
            id: "plan-ref5",
            isArchived: false,
            createdAt: "2026-12-01T00:00:00.000Z",
            lastPerformedAt: null,
            params: { programFamily: "ref5", ref5: { protocolVersion: REF5_PROTOCOL_VERSION } },
          },
        ],
      },
    };
    mockSettingsResponse = {
      status: 200,
      body: {
        settings: {
          "workout.active_plan_id": "plan-other",
          "state.activePlanId": "plan-ref5",
        },
      },
    };
    const multiRef5 = await runMockedCheck();
    expect(multiRef5.evaluation).toEqual({ kind: "ref5", planId: "plan-ref5" });
    expect(multiRef5.decision.action).toBe("require-panel");

    // 1-b. 다중 플랜 [ref5, other] + state.activePlanId = other -> non-REF5 판정(skip 대상)
    mockPlansResponse = {
      status: 200,
      body: {
        items: [
          {
            id: "plan-ref5",
            isArchived: false,
            createdAt: "2026-12-10T00:00:00.000Z",
            lastPerformedAt: "2026-12-14T00:00:00.000Z",
            params: { programFamily: "ref5" },
          },
          {
            id: "plan-other",
            isArchived: false,
            createdAt: "2026-12-01T00:00:00.000Z",
            lastPerformedAt: null,
            params: { programFamily: "asymptote" },
          },
        ],
      },
    };
    mockSettingsResponse = {
      status: 200,
      body: {
        settings: {
          "workout.active_plan_id": "plan-ref5",
          "state.activePlanId": "plan-other",
        },
      },
    };
    const multiNonRef5 = await runMockedCheck();
    expect(multiNonRef5.evaluation).toEqual({ kind: "non-ref5", planId: "plan-other" });
    expect(multiNonRef5.decision.action).toBe("skip");

    // 2-a. 설정 없음 + 최근 수행 플랜(ref5)이 첫 항목(other)과 다를 때 -> REF5 판정
    mockPlansResponse = {
      status: 200,
      body: {
        items: [
          {
            id: "plan-other",
            isArchived: false,
            createdAt: "2026-12-12T00:00:00.000Z",
            lastPerformedAt: null,
            params: { programFamily: "asymptote" },
          },
          {
            id: "plan-ref5",
            isArchived: false,
            createdAt: "2026-12-01T00:00:00.000Z",
            lastPerformedAt: "2026-12-14T09:00:00.000Z",
            params: { ref5: { protocolVersion: REF5_PROTOCOL_VERSION } },
          },
        ],
      },
    };
    mockSettingsResponse = { status: 200, body: { settings: {} } };
    const recentPerformedRef5 = await runMockedCheck();
    expect(recentPerformedRef5.evaluation).toEqual({ kind: "ref5", planId: "plan-ref5" });
    expect(recentPerformedRef5.decision.action).toBe("require-panel");

    // 2-b. 설정 없음 + 최근 수행 플랜(other)이 첫 항목(ref5)과 다를 때 -> non-REF5 판정
    mockPlansResponse = {
      status: 200,
      body: {
        items: [
          {
            id: "plan-ref5",
            isArchived: false,
            createdAt: "2026-12-12T00:00:00.000Z",
            lastPerformedAt: "2026-12-05T00:00:00.000Z",
            params: { programFamily: "ref5" },
          },
          {
            id: "plan-other",
            isArchived: false,
            createdAt: "2026-12-01T00:00:00.000Z",
            lastPerformedAt: "2026-12-14T09:00:00.000Z",
            params: {},
          },
        ],
      },
    };
    mockSettingsResponse = { status: 200, body: { settings: {} } };
    const recentPerformedOther = await runMockedCheck();
    expect(recentPerformedOther.evaluation).toEqual({ kind: "non-ref5", planId: "plan-other" });
    expect(recentPerformedOther.decision.action).toBe("skip");

    // 2-c. 설정/수행 기록 없음 + 최근 생성 플랜(ref5)이 첫 항목(other)과 다를 때 -> REF5 판정
    mockPlansResponse = {
      status: 200,
      body: {
        items: [
          {
            id: "plan-other",
            isArchived: false,
            createdAt: "2026-12-01T00:00:00.000Z",
            lastPerformedAt: null,
            params: { programFamily: "asymptote" },
          },
          {
            id: "plan-ref5",
            isArchived: false,
            createdAt: "2026-12-12T00:00:00.000Z",
            lastPerformedAt: null,
            params: { programFamily: "ref5" },
          },
        ],
      },
    };
    mockSettingsResponse = { status: 200, body: { settings: {} } };
    const recentCreatedRef5 = await runMockedCheck();
    expect(recentCreatedRef5.evaluation).toEqual({ kind: "ref5", planId: "plan-ref5" });
    expect(recentCreatedRef5.decision.action).toBe("require-panel");

    // 2-d. URL query planId 지정 시 설정·최근 수행보다 우선(bootstrap.ts 113행)
    const urlSelectedOther = await runMockedCheck({ urlPlanId: "plan-other" });
    expect(urlSelectedOther.evaluation).toEqual({ kind: "non-ref5", planId: "plan-other" });
    expect(urlSelectedOther.decision.action).toBe("skip");

    // 3. 판정 불가 케이스들: 응답 실패 · 필수 데이터 누락 -> 모두 unknown (skip 금지)
    const indeterminateCases: Array<{
      label: string;
      plans: { status: number; body: unknown };
      settings: { status: number; body: unknown };
    }> = [
      {
        label: "/api/plans 응답 실패(500)",
        plans: { status: 500, body: { error: "internal" } },
        settings: { status: 200, body: { settings: {} } },
      },
      {
        label: "/api/settings 응답 실패(500)",
        plans: { status: 200, body: { items: [] } },
        settings: { status: 500, body: { error: "internal" } },
      },
      {
        label: "plans items 배열 누락",
        plans: { status: 200, body: {} },
        settings: { status: 200, body: { settings: {} } },
      },
      {
        label: "settings 객체 누락",
        plans: {
          status: 200,
          body: { items: [{ id: "p1", createdAt: "2026-12-01T00:00:00.000Z", params: {} }] },
        },
        settings: { status: 200, body: {} },
      },
      {
        label: "선택된 플랜의 params 누락(null)",
        plans: {
          status: 200,
          body: {
            items: [{ id: "p1", createdAt: "2026-12-01T00:00:00.000Z", params: null }],
          },
        },
        settings: { status: 200, body: { settings: { "state.activePlanId": "p1" } } },
      },
      {
        label: "설정·수행 없는 다중 플랜에서 createdAt 누락",
        plans: {
          status: 200,
          body: {
            items: [
              { id: "p1", params: { programFamily: "asymptote" } },
              { id: "p2", params: { programFamily: "ref5" } },
            ],
          },
        },
        settings: { status: 200, body: { settings: {} } },
      },
    ];

    for (const c of indeterminateCases) {
      mockPlansResponse = c.plans;
      mockSettingsResponse = c.settings;
      const result = await runMockedCheck();
      expect(result.evaluation.kind, `${c.label}: 판정 불가(unknown)여야 함`).toBe("unknown");
      expect(result.decision.action, `${c.label}: 비대상 skip 금지`).toBe("require-panel");
    }
  });
});
