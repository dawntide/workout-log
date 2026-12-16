import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

// iOS Safari(홈 화면 앱 포함)는 상단 안전영역까지 덮는 `position: fixed` 레이어를,
// 투명하더라도 상태바 색의 원천으로 잡아 상태바에 단색 띠를 칠한다.
// web/docs/safari-status-bar-guide.md "피해야 할 패턴" 첫 줄이고, 바텀시트·스플래시·PTR에서
// 한 번씩 고친 뒤 글래스 배경 오브(#797 `.app-shell::before { position: fixed; inset: 0 }`)로
// 다시 생겼다(2026-12-16). 같은 실수가 CSS로 다시 들어오면 여기서 막는다.
//
// 상단 안전영역을 덮는 fixed 레이어는 `top: env(safe-area-inset-top, ...)` 아래부터 그린다
// (스플래시·바텀시트와 같은 방식). 아래 화면 하단 독처럼 top이 없는 fixed는 대상이 아니다.

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const stylesDir = path.join(webDir, "src", "styles");

function cssFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) cssFiles(full, out);
    else if (entry.name.endsWith(".css")) out.push(full);
  }
  return out;
}

/** 선언 블록(가장 안쪽 `{...}`)과 그 선택자를 뽑는다. @media 안의 규칙도 안쪽 블록으로 잡힌다. */
function rules(css) {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({
    selector: match[1].trim(),
    body: match[2],
  }));
}

/** 상단 가장자리가 0인지: `inset`의 첫 값 또는 `top`이 0/0px. */
function touchesTopEdge(body) {
  const inset = body.match(/(?:^|;|\s)inset\s*:\s*([^;]+)/)?.[1]?.trim();
  const top = body.match(/(?:^|;|\s)top\s*:\s*([^;]+)/)?.[1]?.trim();
  const isZero = (value) => /^0(px)?$/.test(value);
  if (top !== undefined) return isZero(top);
  if (inset !== undefined) return isZero(inset.split(/\s+/)[0]);
  return false;
}

export function findTopFixedLayers(files = cssFiles(stylesDir)) {
  const hits = [];
  for (const file of files) {
    for (const rule of rules(fs.readFileSync(file, "utf8"))) {
      if (/position\s*:\s*fixed/.test(rule.body) && touchesTopEdge(rule.body)) {
        hits.push(`${path.relative(webDir, file)}: ${rule.selector}`);
      }
    }
  }
  return hits;
}

test("상단 안전영역까지 덮는 position: fixed 레이어가 CSS에 없다", () => {
  assert.deepEqual(
    findTopFixedLayers(),
    [],
    "상태바에 단색 띠가 생긴다. top을 env(safe-area-inset-top, 0px)로 내린다 (web/docs/safari-status-bar-guide.md).",
  );
});

test("가드가 금지 패턴을 실제로 잡는다", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "status-bar-guard-"));
  try {
    const bad = path.join(tmp, "bad.css");
    fs.writeFileSync(
      bad,
      [
        ".a::before { position: fixed; inset: 0; }",
        "@media (min-width: 1px) { .b { position: fixed; top: 0px; left: 0; } }",
        ".ok { position: fixed; inset: env(safe-area-inset-top, 0px) 0 0 0; }",
        ".dock { position: fixed; bottom: 12px; }",
      ].join("\n"),
    );
    assert.deepEqual(
      findTopFixedLayers([bad]).map((hit) => hit.split(": ")[1]),
      [".a::before", ".b"],
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
