"use client";

import type { ReactNode } from "react";
import { V2Icon } from "./v2-icon";
import { v2TintedGlass } from "./glass-surface";

export type V2ChipTone =
  | "neutral"
  | "accent"
  | "weight"
  | "reps"
  | "volume"
  | "onerm"
  | "pr"
  | "success"
  | "warning"
  | "danger"
  | "info";

const CHIP_TONES: Record<V2ChipTone, { fg: string; bg: string }> = {
  neutral: { fg: "var(--v2-ink-2)", bg: "var(--v2-glass-btn, var(--v2-paper-2))" },
  accent: { fg: "var(--v2-accent-ink)", bg: "var(--v2-accent-weak)" },
  weight: {
    fg: "var(--v2-c-weight)",
    bg: "color-mix(in srgb, var(--v2-c-weight) 12%, var(--v2-paper))",
  },
  reps: {
    fg: "var(--v2-c-reps)",
    bg: "color-mix(in srgb, var(--v2-c-reps) 12%, var(--v2-paper))",
  },
  volume: {
    fg: "var(--v2-c-volume)",
    bg: "color-mix(in srgb, var(--v2-c-volume) 12%, var(--v2-paper))",
  },
  onerm: {
    fg: "var(--v2-c-onerm)",
    bg: "color-mix(in srgb, var(--v2-c-onerm) 12%, var(--v2-paper))",
  },
  pr: {
    fg: "var(--v2-c-pr)",
    bg: "color-mix(in srgb, var(--v2-c-pr) 14%, var(--v2-paper))",
  },
  success: {
    fg: "var(--v2-c-success)",
    bg: "color-mix(in srgb, var(--v2-c-success) 12%, var(--v2-paper))",
  },
  warning: {
    fg: "var(--v2-c-warning)",
    bg: "color-mix(in srgb, var(--v2-c-warning) 14%, var(--v2-paper))",
  },
  danger: {
    fg: "var(--v2-c-danger)",
    bg: "color-mix(in srgb, var(--v2-c-danger) 12%, var(--v2-paper))",
  },
  info: {
    fg: "var(--v2-c-info)",
    bg: "color-mix(in srgb, var(--v2-c-info) 12%, var(--v2-paper))",
  },
};

export function V2Chip({
  tone = "neutral",
  solid = false,
  icon,
  children,
}: {
  tone?: V2ChipTone;
  solid?: boolean;
  icon?: string;
  children: ReactNode;
}) {
  const t = CHIP_TONES[tone];
  // 의미색 칩(neutral·accent 밖)은 유리 화면에서 의미색 유리(짙은 막 + 의미색 덧칠) 위에 본문색 글자를 쓰고,
  // 의미색은 앞의 점이나 아이콘이 맡는다. accent는 선택 표시로도 쓰여 그대로 둔다(#810 결정).
  // 유리 변수가 없는 화면에서는 기존 색(의미색 글자 + 불투명 바탕)이다.
  const glassTone = !solid && tone !== "neutral" && tone !== "accent";
  const markColor = glassTone ? t.fg : undefined;
  return (
    <span
      className="v2-chip v2-font-display"
      data-tone={tone}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "var(--v2-s-1)",
        padding: "var(--v2-s-1) var(--v2-s-3)",
        borderRadius: "var(--v2-r-pill)",
        fontSize: "var(--v2-t-label)",
        fontWeight: 700,
        letterSpacing: "0.04em",
        background: solid ? t.fg : glassTone ? v2TintedGlass(t.fg, t.bg) : t.bg,
        color: solid
          ? "var(--v2-ink-on-accent)"
          : glassTone
            ? `var(--v2-glass-chip-ink, ${t.fg})`
            : t.fg,
      }}
    >
      {icon ? (
        <V2Icon name={icon} style={{ fontSize: "var(--v2-t-small)", color: markColor }} />
      ) : glassTone ? (
        <span
          aria-hidden
          className="v2-chip-dot"
          style={{
            width: "var(--v2-s-2)",
            height: "var(--v2-s-2)",
            borderRadius: "var(--v2-r-pill)",
            background: markColor,
            flexShrink: 0,
          }}
        />
      ) : null}
      {children}
    </span>
  );
}
