import { expect, type Page } from "@playwright/test";

export async function expectNoHorizontalOverflow(page: Page, context: string) {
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
 * REF5 시작 전 패널("REF5 세션 결정")이 카드 안에 수납되고 터치 영역 44px를 지키는지 잰다.
 *
 * `glass-ui-layout`은 로컬의 활성 REF5 플랜으로, `ref5-user-journey`는 가입해서 만든 플랜으로
 * 같은 측정을 한다. 전자는 CI 빈 DB에서 비대상이라 건너뛰므로, CI에서는 후자가 이 검사를 맡는다.
 */
export async function expectRef5StartPanelLayout(
  page: Page,
  widths: readonly number[],
  context: string,
) {
  const heading = page.getByRole("heading", { name: /^(REF5 세션 결정|REF5 session decision)$/ });
  const card = heading.locator("xpath=ancestor::div[contains(@class,'v2-card')][1]");
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await expectNoHorizontalOverflow(page, `/workout/log ${context} ${width}px`);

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
    expect(check.outOfCard, `${context} ${width}px REF5 카드 밖 넘침`).toEqual([]);
    expect(check.dtStep).toBe("1");
    expect(check.dtWidth).toBeGreaterThanOrEqual(180);
    expect(check.switchLabelHeight).toBeGreaterThanOrEqual(44);
    for (const btn of check.buttonHeights) {
      expect(btn.height, `${context} ${width}px 버튼 '${btn.text}' 높이`).toBeGreaterThanOrEqual(44);
    }
  }
}
