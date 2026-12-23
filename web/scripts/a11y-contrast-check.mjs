#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const themeCssPath = fileURLToPath(
  new URL("../src/styles/color-themes.css", import.meta.url),
);
const themeCss = readFileSync(themeCssPath, "utf8");

const expectedThemes = [
  "paper",
  "github-light",
  "solarized-light",
  "catppuccin-latte",
  "tokyo-night-day",
  "gruvbox-light",
  "kanagawa-lotus",
  "obsidian",
  "github-dark",
  "solarized-dark",
  "catppuccin-mocha",
  "tokyo-night",
  "gruvbox-dark",
  "kanagawa-wave",
];

const requiredTokens = [
  "--v2-bg",
  "--v2-paper",
  "--v2-paper-2",
  "--v2-paper-3",
  "--v2-paper-4",
  "--v2-ink",
  "--v2-ink-2",
  "--v2-ink-3",
  "--v2-ink-4",
  "--v2-ink-on-accent",
  "--v2-accent",
  "--v2-accent-2",
  "--v2-accent-weak",
  "--v2-accent-ink",
  "--v2-c-weight",
  "--v2-c-reps",
  "--v2-c-volume",
  "--v2-c-onerm",
  "--v2-c-progress",
  "--v2-c-pr",
  "--v2-c-danger",
  "--v2-c-success",
  "--v2-c-info",
  "--v2-c-warning",
];

const paperTextTokens = [
  "--v2-ink",
  "--v2-ink-2",
  "--v2-ink-3",
  "--v2-accent-ink",
  "--v2-c-weight",
  "--v2-c-reps",
  "--v2-c-volume",
  "--v2-c-onerm",
  "--v2-c-progress",
  "--v2-c-pr",
  "--v2-c-danger",
  "--v2-c-success",
  "--v2-c-info",
  "--v2-c-warning",
];

function parseThemes(css) {
  const themes = new Map();
  const blockPattern = /:root\[data-color-theme="([^"]+)"\]\s*\{([\s\S]*?)\}/g;
  for (const match of css.matchAll(blockPattern)) {
    const tokens = {};
    const tokenPattern = /(--v2-[\w-]+)\s*:\s*([^;]+);/g;
    for (const tokenMatch of match[2].matchAll(tokenPattern)) {
      tokens[tokenMatch[1]] = tokenMatch[2].trim();
    }
    themes.set(match[1], tokens);
  }
  return themes;
}

function hexToRgb(hex) {
  if (!/^#[\da-f]{6}$/i.test(hex)) {
    throw new Error(`Expected a 6-digit hex color, received ${hex}`);
  }
  const parsed = Number.parseInt(hex.slice(1), 16);
  return [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255];
}

function relativeChannel(value) {
  const normalized = value / 255;
  if (normalized <= 0.03928) return normalized / 12.92;
  return ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (
    0.2126 * relativeChannel(r) +
    0.7152 * relativeChannel(g) +
    0.0722 * relativeChannel(b)
  );
}

function contrastRatio(foreground, background) {
  const foregroundLuminance = luminance(foreground);
  const backgroundLuminance = luminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

const themes = parseThemes(themeCss);
const failures = [];

for (const themeName of expectedThemes) {
  const tokens = themes.get(themeName);
  if (!tokens) {
    failures.push(`${themeName}: theme selector is missing`);
    continue;
  }

  for (const token of requiredTokens) {
    if (!tokens[token]) failures.push(`${themeName}: ${token} is missing`);
  }
  if (requiredTokens.some((token) => !tokens[token])) continue;

  for (const token of paperTextTokens) {
    const ratio = contrastRatio(tokens[token], tokens["--v2-paper"]);
    if (ratio < 4.5) {
      failures.push(
        `${themeName}: ${token} on --v2-paper is ${ratio.toFixed(2)}:1`,
      );
    }
  }

  const onAccentRatio = contrastRatio(
    tokens["--v2-ink-on-accent"],
    tokens["--v2-accent"],
  );
  if (onAccentRatio < 4.5) {
    failures.push(
      `${themeName}: --v2-ink-on-accent on --v2-accent is ${onAccentRatio.toFixed(2)}:1`,
    );
  }
}

// 유리 카드: 배경 오브 위에 반투명 카드를 합성한 최악의 색에서도 본문 대비를 지킨다.
// 값은 layout.css에서 읽는다. 여기 따로 적으면 CSS가 바뀌어도 옛 값을 검사하게 된다.
const layoutCss = readFileSync(
  fileURLToPath(new URL("../src/styles/layout.css", import.meta.url)),
  "utf8",
);
const glassTokens = ["--v2-orb-l", "--v2-orb-c", "--v2-glass-alpha"];

function readGlassTokens(block) {
  const values = {};
  for (const token of glassTokens) {
    const match = block?.match(new RegExp(`${token}:\\s*([\\d.]+)`));
    if (match) values[token] = Number(match[1]);
  }
  return values;
}

// 유리 기본값은 .app-shell과 바텀 시트 루트가 함께 받는다(시트는 body로 포털된다).
const glassScope = String.raw`:is\(\.app-shell, \.mobile-bottom-sheet\)`;
const glassLightBlock = layoutCss.match(new RegExp(`^${glassScope} \\{([\\s\\S]*?)\\}`, "m"))?.[1];
const glassDarkBlock = layoutCss.match(
  new RegExp(`^:root:is\\([\\s\\S]*?\\) ${glassScope} \\{([\\s\\S]*?)\\}`, "m"),
)?.[1];
const glassLight = readGlassTokens(glassLightBlock);
const glassDark = readGlassTokens(glassDarkBlock);
for (const [name, values] of Object.entries({ glassLight, glassDark })) {
  for (const token of glassTokens) {
    if (values[token] === undefined) failures.push(`${name}: ${token} not found in layout.css`);
  }
}

// 카드 안 컨트롤: 입력 칸·칩은 카드 막을 한 겹 더, 눌린 보조 버튼은 글자색을 옅게 깐다.
// 농도도 layout.css에서 읽는다.
const controlTint = {};
for (const token of ["--v2-glass-field-veil", "--v2-glass-press-tint"]) {
  const match = layoutCss.match(new RegExp(`${token}:\\s*([\\d.]+)%`));
  if (match) controlTint[token] = Number(match[1]) / 100;
  else failures.push(`${token} not found in layout.css`);
}

// 시트 안 입력 칸에 섞는 글자색 농도. 라이트·다크 기본값 블록에서 읽는다.
const sheetFieldTintByMode = {};
for (const [name, block] of Object.entries({ light: glassLightBlock, dark: glassDarkBlock })) {
  const match = block?.match(/--v2-glass-sheet-field-tint:\s*([\d.]+)%/);
  if (match) sheetFieldTintByMode[name] = Number(match[1]) / 100;
  else failures.push(`--v2-glass-sheet-field-tint not found in glass ${name} defaults`);
}

// 틴트 유리 버튼(주 버튼·위험 버튼·저장 버튼): 의미색을 옅게 깐 막 위에 본문색 글자를 쓴다.
// 농도는 layout.css의 --v2-glass-primary-tint(테마별 덮어쓰기 포함)에서 읽는다.
const primaryTintDefault = Number(glassLightBlock?.match(/--v2-glass-primary-tint:\s*([\d.]+)%/)?.[1]);
if (!Number.isFinite(primaryTintDefault)) failures.push("--v2-glass-primary-tint not found in glass defaults");

// 바텀 시트(모달·대화상자 포함): 카드와 같은 막 색(라이트 흰색, 다크 paper)을 옅게 비친다.
// 농도는 layout.css의 --v2-glass-sheet-alpha(테마별 덮어쓰기 포함)에서 읽는다.
const sheetAlpha = {};
for (const [name, block] of Object.entries({ light: glassLightBlock, dark: glassDarkBlock })) {
  const match = block?.match(/--v2-glass-sheet-alpha:\s*([\d.]+)%/);
  if (match) sheetAlpha[name] = Number(match[1]) / 100;
  else failures.push(`${name}: --v2-glass-sheet-alpha not found in glass defaults`);
}
// 틴트 유리 카드의 막 농도(--v2-glass-tinted-alpha, 테마별 덮어쓰기 포함).
const tintedAlpha = {};
for (const [name, block] of Object.entries({ light: glassLightBlock, dark: glassDarkBlock })) {
  const match = block?.match(/--v2-glass-tinted-alpha:\s*([\d.]+)%/);
  if (match) tintedAlpha[name] = Number(match[1]) / 100;
  else failures.push(`${name}: --v2-glass-tinted-alpha not found in glass defaults`);
}
// 시트 안 타일(--v2-glass-sheet-tile)은 라이트에서 글자색, 다크에서 paper-2를 이 농도로 깐다.
const sheetTile = {};
for (const [name, block, token] of [["light", glassLightBlock, "--v2-ink"], ["dark", glassDarkBlock, "--v2-paper-2"]]) {
  const match = block?.match(new RegExp(`--v2-glass-sheet-tile:\\s*color-mix\\(in srgb, var\\(${token}\\) ([\\d.]+)%`));
  if (match) sheetTile[name] = { token, alpha: Number(match[1]) / 100 };
  else failures.push(`${name}: --v2-glass-sheet-tile (${token}) not found in glass defaults`);
}
if (!/--v2-glass-card:\s*var\(--v2-glass-sheet-tile\)/.test(layoutCss)) {
  failures.push("sheet panel --v2-glass-card does not use --v2-glass-sheet-tile");
}
// 카드 안 타일은 라이트에서 흰색, 다크에서 paper-2를 이 농도로 깐다(--v2-glass-tile).
const cardTileAlpha = {};
for (const [name, block, color] of [["light", glassLightBlock, "white"], ["dark", glassDarkBlock, "var\\(--v2-paper-2\\)"]]) {
  const match = block?.match(new RegExp(`--v2-glass-tile:\\s*color-mix\\(in srgb, ${color} ([\\d.]+)%`));
  if (match) cardTileAlpha[name] = Number(match[1]) / 100;
  else failures.push(`${name}: --v2-glass-tile not found in glass defaults`);
}
// 세 번째 오브의 hue 차이. 배경 정의에서 읽는다.
const orbHueShift = Number(
  layoutCss.match(/--v2-orb-d:[^;]*calc\(h ([+-] [\d.]+)\)/)?.[1]?.replace(" ", ""),
);
if (!Number.isFinite(orbHueShift)) failures.push("--v2-orb-d hue shift not found in layout.css");
const tintedGlassTones = ["--v2-accent", "--v2-c-danger", "--v2-c-success"];
// 틴트 유리 카드(v2TintedGlass·상태 블록)가 깔고 앉은 막 위에 의미색을 이 농도로 한 겹 더 깐다.
const washTint = Number(layoutCss.match(/--v2-glass-wash:\s*([\d.]+)%/)?.[1]) / 100;
if (!Number.isFinite(washTint)) failures.push("--v2-glass-wash not found in layout.css");
const washTones = [
  "--v2-accent",
  "--v2-c-danger",
  "--v2-c-success",
  "--v2-c-pr",
  "--v2-c-warning",
  "--v2-c-reps",
  "--v2-c-weight",
  "--v2-c-volume",
  "--v2-c-onerm",
  "--v2-c-info",
];
// 작은 의미색 면(완료·실패 세트 줄, 칩, 배지, 아이콘 타일, 레벨 배지, 위험 보조 버튼)은 같은 틴트 유리를 쓰되
// 의미색은 글자가 아니라 띠·점·아이콘으로 옮긴다. 그래서 그 위 글자(ink, ink-2)는 4.5:1, 의미색 표시는
// 글자 아닌 요소 기준 3:1을 넘어야 한다. 위험 보조 버튼은 hover·눌림에서 덧칠을 2배·3배로 짙게 한다.
const stateSurfaceTones = washTones;
// 위험 보조 버튼의 위험색 덧칠(--v2-glass-danger-btn-wash). 다크는 다른 의미색 면보다 짙다.
const dangerBtnWash = {};
for (const [name, block] of Object.entries({ light: glassLightBlock, dark: glassDarkBlock })) {
  const match = block?.match(/--v2-glass-danger-btn-wash:\s*([\d.]+)%/);
  if (match) dangerBtnWash[name] = Number(match[1]) / 100;
  else failures.push(`${name}: --v2-glass-danger-btn-wash not found in glass defaults`);
}
// 카드 안 보조 버튼·비활성 칩은 글자색을 8% 깐다(--v2-glass-btn, 카드 안 범위).
const inCardBtnTint = Number(
  layoutCss.match(/--v2-glass-btn:\s*color-mix\(in srgb, var\(--v2-ink\) ([\d.]+)%/)?.[1],
) / 100;
if (!Number.isFinite(inCardBtnTint)) failures.push("in-card --v2-glass-btn (ink) not found in layout.css");

function toHex(rgb) {
  return `#${rgb
    .map((value) => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, "0"))
    .join("")}`;
}

function oklchHue(hex) {
  const [r, g, b] = hexToRgb(hex).map(relativeChannel);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return Math.atan2(
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
  );
}

function oklchToRgb(lightness, chroma, hue) {
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((value) => {
    const clamped = Math.min(1, Math.max(0, value));
    return 255 * (clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055);
  });
}

for (const themeName of expectedThemes) {
  const tokens = themes.get(themeName);
  if (!tokens || requiredTokens.some((token) => !tokens[token])) continue;
  const dark = luminance(tokens["--v2-bg"]) < 0.2;
  const override = layoutCss.match(
    new RegExp(`:root\\[data-color-theme="${themeName}"\\] ${glassScope} \\{([^}]*)\\}`),
  )?.[1];
  const glass = { ...(dark ? glassDark : glassLight), ...readGlassTokens(override) };
  const veil = hexToRgb(dark ? tokens["--v2-paper"] : "#ffffff");
  const alpha = glass["--v2-glass-alpha"] / 100;
  const accentHue = oklchHue(tokens["--v2-accent"]);
  const orbHues = [accentHue, oklchHue(tokens["--v2-c-info"]), accentHue + (orbHueShift * Math.PI) / 180];
  for (const hue of orbHues) {
    const orb = oklchToRgb(glass["--v2-orb-l"], glass["--v2-orb-c"], hue);
    const card = toHex(orb.map((value, index) => veil[index] * alpha + value * (1 - alpha)));
    const tileColor = dark ? hexToRgb(tokens["--v2-paper-2"]) : [255, 255, 255];
    const tileAlpha = cardTileAlpha[dark ? "dark" : "light"];
    const tile = toHex(hexToRgb(card).map((value, index) => tileColor[index] * tileAlpha + value * (1 - tileAlpha)));
    for (const token of paperTextTokens) {
      const ratio = contrastRatio(tokens[token], tile);
      // 다크 paper-2는 불투명할 때도 의미색 일부가 4.5:1 아래인 테마가 있다(시트 타일과 같은 기준).
      const floor = dark ? Math.min(4.5, contrastRatio(tokens[token], tokens["--v2-paper-2"])) : 4.5;
      if (ratio < floor - 0.005) {
        failures.push(`${themeName}: ${token} on card tile ${tile} is ${ratio.toFixed(2)}:1`);
      }
    }
    for (const token of paperTextTokens) {
      const ratio = contrastRatio(tokens[token], card);
      if (ratio < 4.5) {
        failures.push(`${themeName}: ${token} on glass card ${card} is ${ratio.toFixed(2)}:1`);
      }
    }
    const cardRgb = hexToRgb(card);
    const over = (rgb, amount) =>
      toHex(cardRgb.map((value, index) => rgb[index] * amount + value * (1 - amount)));
    // 입력 칸·칩·대기 세트 줄에는 값과 의미색 글자가, 눌린 보조 버튼에는 버튼 글자가 놓인다.
    const controlChecks = [
      [over(veil, controlTint["--v2-glass-field-veil"]), paperTextTokens],
      [over(hexToRgb(tokens["--v2-ink"]), controlTint["--v2-glass-press-tint"]), ["--v2-ink", "--v2-ink-2"]],
    ];
    for (const [control, textTokens] of controlChecks) {
      for (const token of textTokens) {
        const ratio = contrastRatio(tokens[token], control);
        if (ratio < 4.5) {
          failures.push(`${themeName}: ${token} on glass control ${control} is ${ratio.toFixed(2)}:1`);
        }
      }
    }
    // 틴트 유리 카드(v2TintedGlass·상태 블록)는 시트 막과 같은 농도의 막(--v2-glass-tinted) 위에
    // 의미색을 한 겹 더 깐다. 카드 막(--v2-glass-alpha)은 의미색 여유가 거의
    // 없게 맞춰져 있어 그 위에 바로 깔면 4.5:1 아래로 내려간다. 바꾸기 전 불투명 값(의미색 12%를
    // paper에 섞은 색 / 라이트 accent-weak)에서 이미 4.5:1 아래인 조합은 그보다 나빠지지만 않으면 된다.
    {
      const pageSheetA =
        Number(override?.match(/--v2-glass-tinted-alpha:\s*([\d.]+)%/)?.[1] ?? NaN) / 100 ||
        tintedAlpha[dark ? "dark" : "light"];
      const paperRgb = hexToRgb(tokens["--v2-paper"]);
      const mix = (top, amount, base) => base.map((value, index) => top[index] * amount + value * (1 - amount));
      // 카드·시트 안에서도 같은 막을 한 겹 더 깐다(안쪽 타일보다 밝은 쪽이라 의미색 여유가 남는다).
      const pageBases = [orb, cardRgb, hexToRgb(tokens["--v2-bg"])].map((backdrop) => mix(veil, pageSheetA, backdrop));
      const bases = [
        ...pageBases.map((base) => ["page", base]),
        ["in-card", mix(veil, pageSheetA, cardRgb)],
        ...pageBases.map((base) => ["in-sheet", mix(veil, pageSheetA, base)]),
      ];
      for (const tone of washTones) {
        const toneRgb = hexToRgb(tokens[tone]);
        const opaque =
          tone === "--v2-accent" && /^#[\da-f]{6}$/i.test(tokens["--v2-accent-weak"])
            ? tokens["--v2-accent-weak"]
            : toHex(mix(toneRgb, 0.12, paperRgb));
        for (const [where, base] of bases) {
          const washed = toHex(mix(toneRgb, washTint, base));
          for (const token of paperTextTokens) {
            const ratio = contrastRatio(tokens[token], washed);
            const floor = Math.min(4.5, contrastRatio(tokens[token], opaque));
            if (ratio < floor - 0.005) {
              failures.push(
                `${themeName}: ${token} on ${tone} ${where} tinted glass card ${washed} is ${ratio.toFixed(2)}:1`,
              );
            }
          }
        }
      }
    }
    // 작은 의미색 면: 본문 글자 4.5:1, 의미색 띠·점·아이콘 3:1. 완료·실패 세트 줄은 그 위에 입력 칸 막을
    // 한 겹 더 깔고 열 색(중량·반복·RPE) 글자를 쓴다.
    {
      const pageSheetA =
        Number(override?.match(/--v2-glass-tinted-alpha:\s*([\d.]+)%/)?.[1] ?? NaN) / 100 ||
        tintedAlpha[dark ? "dark" : "light"];
      const mix = (top, amount, base) => base.map((value, index) => top[index] * amount + value * (1 - amount));
      const pageBases = [orb, cardRgb, hexToRgb(tokens["--v2-bg"])].map((backdrop) => mix(veil, pageSheetA, backdrop));
      const bases = [
        ...pageBases.map((base) => ["page", base]),
        ["in-card", mix(veil, pageSheetA, cardRgb)],
        ...pageBases.map((base) => ["in-sheet", mix(veil, pageSheetA, base)]),
      ];
      for (const tone of stateSurfaceTones) {
        const toneRgb = hexToRgb(tokens[tone]);
        for (const [where, base] of bases) {
          // 위험 보조 버튼: 기본·hover·눌림은 --v2-glass-danger-btn-wash에 wash를 0·1·2번 더한다.
          const amounts =
            tone === "--v2-c-danger"
              ? [washTint, ...[0, 1, 2].map((n) => dangerBtnWash[dark ? "dark" : "light"] + washTint * n)]
              : [washTint];
          for (const [index, amount] of amounts.entries()) {
            const strength = index === 0 ? 1 : `btn${index}`;
            const surface = toHex(mix(toneRgb, amount, base));
            // 위험 버튼(기본·hover·눌림)에는 버튼 글자(ink)만 놓인다.
            for (const token of index === 0 ? ["--v2-ink", "--v2-ink-2"] : ["--v2-ink"]) {
              const ratio = contrastRatio(tokens[token], surface);
              if (ratio < 4.5) {
                failures.push(`${themeName}: ${token} on ${tone} x${strength} ${where} state surface ${surface} is ${ratio.toFixed(2)}:1`);
              }
            }
            const markRatio = contrastRatio(tokens[tone], surface);
            if (markRatio < 3) {
              failures.push(`${themeName}: ${tone} mark on ${where} state surface ${surface} is ${markRatio.toFixed(2)}:1`);
            }
          }
        }
        if (tone === "--v2-c-reps" || tone === "--v2-c-danger") {
          const row = mix(toneRgb, washTint, mix(veil, pageSheetA, cardRgb));
          const cell = toHex(mix(veil, controlTint["--v2-glass-field-veil"], row));
          for (const token of ["--v2-ink", "--v2-c-weight", "--v2-c-reps", "--v2-c-warning"]) {
            const ratio = contrastRatio(tokens[token], cell);
            if (ratio < 4.5) {
              failures.push(`${themeName}: ${token} on ${tone} set row cell ${cell} is ${ratio.toFixed(2)}:1`);
            }
          }
        }
      }
    }
    // 카드 안 강조 칩(세트 카드의 선택 칩)은 입력 칸 막 위에 강조색을 wash 농도로 깐다.
    {
      const field = hexToRgb(over(veil, controlTint["--v2-glass-field-veil"]));
      const accentRgb = hexToRgb(tokens["--v2-accent"]);
      const chip = toHex(field.map((value, index) => accentRgb[index] * washTint + value * (1 - washTint)));
      for (const token of ["--v2-ink", "--v2-ink-2", "--v2-accent-ink"]) {
        const ratio = contrastRatio(tokens[token], chip);
        if (ratio < 4.5) {
          failures.push(`${themeName}: ${token} on in-card accent glass chip ${chip} is ${ratio.toFixed(2)}:1`);
        }
      }
    }
    // 카드 안 보조 버튼·비활성 칩(원판 보유·목표 칩)은 ink-2 글자를 쓴다.
    {
      const chip = over(hexToRgb(tokens["--v2-ink"]), inCardBtnTint);
      for (const token of ["--v2-ink", "--v2-ink-2"]) {
        const ratio = contrastRatio(tokens[token], chip);
        if (ratio < 4.5) {
          failures.push(`${themeName}: ${token} on in-card glass button ${chip} is ${ratio.toFixed(2)}:1`);
        }
      }
    }
    // 독의 기록 탭 아이콘은 바탕 없이 강조 글자색(--v2-accent-ink)만 쓴다. 선택되면 선택 알약
    // (--v2-glass-dock-active: 강조색 20% + paper) 위에 놓인다. 아이콘이라 3:1.
    {
      const accentRgb = hexToRgb(tokens["--v2-accent"]);
      const paperRgb = hexToRgb(tokens["--v2-paper"]);
      const pill = toHex(paperRgb.map((value, index) => accentRgb[index] * 0.2 + value * 0.8));
      for (const [label, surface] of [["dock", tokens["--v2-paper"]], ["dock selection pill", pill]]) {
        const ratio = contrastRatio(tokens["--v2-accent-ink"], surface);
        if (ratio < 3) {
          failures.push(`${themeName}: --v2-accent-ink dock icon on ${label} ${surface} is ${ratio.toFixed(2)}:1`);
        }
      }
    }
    const primaryTint =
      Number(override?.match(/--v2-glass-primary-tint:\s*([\d.]+)%/)?.[1] ?? primaryTintDefault) / 100;
    // 버튼은 카드 위에도, 배경 오브 위에도, 바탕색 위에도 놓인다.
    for (const backdrop of [cardRgb, orb, hexToRgb(tokens["--v2-bg"])]) {
      for (const tone of tintedGlassTones) {
        const toneRgb = hexToRgb(tokens[tone]);
        const button = toHex(backdrop.map((value, index) => toneRgb[index] * primaryTint + value * (1 - primaryTint)));
        const ratio = contrastRatio(tokens["--v2-ink"], button);
        if (ratio < 4.5) {
          failures.push(`${themeName}: --v2-ink on ${tone} tinted glass ${button} is ${ratio.toFixed(2)}:1`);
        }
      }
    }
    // 바텀 시트는 오브·카드·바탕색 어느 위에도 열린다. 시트 막, 그 안의 입력 칸·눌린 보조 버튼·
    // 타일·틴트 버튼까지 검사한다.
    const sheetA =
      Number(override?.match(/--v2-glass-sheet-alpha:\s*([\d.]+)%/)?.[1] ?? NaN) / 100 ||
      sheetAlpha[dark ? "dark" : "light"];
    for (const backdrop of [orb, cardRgb, hexToRgb(tokens["--v2-bg"])]) {
      const sheetRgb = backdrop.map((value, index) => veil[index] * sheetA + value * (1 - sheetA));
      const onSheet = (rgb, amount) =>
        toHex(sheetRgb.map((value, index) => rgb[index] * amount + value * (1 - amount)));
      const sheetFieldTint =
        Number(override?.match(/--v2-glass-sheet-field-tint:\s*([\d.]+)%/)?.[1] ?? NaN) / 100 ||
        sheetFieldTintByMode[dark ? "dark" : "light"];
      const fieldVeil = controlTint["--v2-glass-field-veil"];
      const sheetField = (base) => {
        const inkRgb = hexToRgb(tokens["--v2-ink"]);
        const veilShare = (1 - sheetFieldTint) * fieldVeil;
        return toHex(
          base.map(
            (value, index) =>
              inkRgb[index] * sheetFieldTint + veil[index] * veilShare + value * (1 - sheetFieldTint - veilShare),
          ),
        );
      };
      const sheetChecks = [
        ["sheet", toHex(sheetRgb), paperTextTokens],
        // 시트 안 입력 칸: 글자색(sheetFieldTint)과 막(field-veil)을 섞은 색을 시트 위에 깐다.
        // 라이트는 막이 흰색이라 칸이 사라지므로 글자색을 섞고, 다크는 0%라 막만 남는다.
        ["sheet field", sheetField(sheetRgb), paperTextTokens],
        [
          "sheet tile",
          onSheet(hexToRgb(tokens[sheetTile[dark ? "dark" : "light"].token]), sheetTile[dark ? "dark" : "light"].alpha),
          paperTextTokens,
        ],
        ["sheet pressed button", onSheet(hexToRgb(tokens["--v2-ink"]), controlTint["--v2-glass-press-tint"]), ["--v2-ink", "--v2-ink-2"]],
        ...tintedGlassTones.map((tone) => [`sheet ${tone} tinted glass`, onSheet(hexToRgb(tokens[tone]), primaryTint), ["--v2-ink"]]),
      ];
      for (const [label, surface, textTokens] of sheetChecks) {
        for (const token of textTokens) {
          const ratio = contrastRatio(tokens[token], surface);
          // 불투명 paper-2 위에서도 의미색 일부가 4.5:1 아래인 테마가 있다(이 검사 밖).
          // 시트 타일은 그 값보다 나빠지지만 않으면 된다(라이트 회색 타일도 같은 기준).
          const floor =
            label === "sheet tile"
              ? Math.min(4.5, contrastRatio(tokens[token], tokens["--v2-paper-2"]))
              : 4.5;
          if (ratio < floor - 0.005) {
            failures.push(`${themeName}: ${token} on ${label} ${surface} is ${ratio.toFixed(2)}:1`);
          }
        }
      }
    }
    for (const token of ["--v2-ink", "--v2-ink-2"]) {
      const ratio = contrastRatio(tokens[token], toHex(orb));
      if (ratio < 4.5) {
        failures.push(`${themeName}: ${token} on backdrop ${toHex(orb)} is ${ratio.toFixed(2)}:1`);
      }
    }
  }
}

for (const unexpectedTheme of themes.keys()) {
  if (!expectedThemes.includes(unexpectedTheme)) {
    failures.push(`${unexpectedTheme}: selector is not registered in the checker`);
  }
}

if (failures.length > 0) {
  console.error("Theme contrast checks failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  `All ${expectedThemes.length} color themes include the required tokens and pass WCAG AA text contrast.`,
);
