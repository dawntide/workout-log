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

// 오브 명도·채도는 :root에, 유리 농도는 .app-shell에 있다(body 배경도 오브를 쓰기 때문).
const glassLight = readGlassTokens(
  [
    layoutCss.match(/^:root \{([\s\S]*?)\}/m)?.[1],
    layoutCss.match(/^\.app-shell \{([\s\S]*?)\}/m)?.[1],
  ].join("\n"),
);
const glassDark = readGlassTokens(
  [
    layoutCss.match(/^:root:is\([^{]*?\) \{([\s\S]*?)\}/m)?.[1],
    layoutCss.match(/^:root:is\([^{]*?\) \.app-shell \{([\s\S]*?)\}/m)?.[1],
  ].join("\n"),
);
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

// 유리 화면의 body 배경: 바탕색에 맨 위 오브(accent hue)를 섞는다. 배경 위 글자를 검사한다.
const bodyOrbMatch = layoutCss.match(/--v2-body-orb-mix:\s*([\d.]+)%/);
const bodyOrbMix = bodyOrbMatch ? Number(bodyOrbMatch[1]) / 100 : undefined;
if (bodyOrbMix === undefined) failures.push("--v2-body-orb-mix not found in layout.css");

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
  const override = [
    layoutCss.match(new RegExp(`:root\\[data-color-theme="${themeName}"\\] \\{([^}]*)\\}`))?.[1],
    layoutCss.match(
      new RegExp(`:root\\[data-color-theme="${themeName}"\\] \\.app-shell \\{([^}]*)\\}`),
    )?.[1],
  ].join("\n");
  const glass = { ...(dark ? glassDark : glassLight), ...readGlassTokens(override) };
  const veil = hexToRgb(dark ? tokens["--v2-paper"] : "#ffffff");
  const alpha = glass["--v2-glass-alpha"] / 100;
  const accentHue = oklchHue(tokens["--v2-accent"]);
  const orbHues = [accentHue, oklchHue(tokens["--v2-c-info"]), accentHue + (69 * Math.PI) / 180];
  const bodyOrb = oklchToRgb(glass["--v2-orb-l"], glass["--v2-orb-c"], accentHue);
  const bg = hexToRgb(tokens["--v2-bg"]);
  const bodyBase = toHex(bg.map((value, index) => bodyOrb[index] * bodyOrbMix + value * (1 - bodyOrbMix)));
  for (const token of ["--v2-ink", "--v2-ink-2"]) {
    const ratio = contrastRatio(tokens[token], bodyBase);
    if (ratio < 4.5) {
      failures.push(`${themeName}: ${token} on body backdrop ${bodyBase} is ${ratio.toFixed(2)}:1`);
    }
  }
  for (const hue of orbHues) {
    const orb = oklchToRgb(glass["--v2-orb-l"], glass["--v2-orb-c"], hue);
    const card = toHex(orb.map((value, index) => veil[index] * alpha + value * (1 - alpha)));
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
