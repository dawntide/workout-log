import type { CSSProperties, ReactNode } from "react";
import { v2TintedGlass } from "./glass-surface";

export type V2CardTone =
  | "paper"
  | "inset"
  | "strong"
  | "accent"
  | "danger"
  | "success";

const CARD_BG: Record<V2CardTone, string> = {
  paper: "var(--v2-glass-card, var(--v2-paper))",
  inset: "var(--v2-glass-inset, var(--v2-paper-2))",
  strong: "var(--v2-paper-3)",
  // 의미색 카드도 유리 화면에서는 유리 막 위에 의미색을 옅게 비친다(glass-surface.ts).
  accent: v2TintedGlass("var(--v2-accent)", "var(--v2-accent-weak)"),
  danger: v2TintedGlass("var(--v2-c-danger)", "color-mix(in srgb, var(--v2-c-danger) 10%, var(--v2-paper))"),
  success: v2TintedGlass("var(--v2-c-success)", "color-mix(in srgb, var(--v2-c-success) 10%, var(--v2-paper))"),
};

const TINTED_TONES: ReadonlySet<V2CardTone> = new Set(["accent", "danger", "success"]);

export function V2Card({
  tone = "paper",
  surface = "default",
  padding = "var(--v2-s-5)",
  radius = "var(--v2-r-3)",
  style,
  className,
  children,
  onClick,
}: {
  tone?: V2CardTone;
  /** 긴 목록에서 반복되는 카드는 "list"로 블러를 끈다(스크롤 비용). */
  surface?: "default" | "list";
  padding?: string | number;
  radius?: string | number;
  style?: CSSProperties;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  const isBlurred =
    surface !== "list" && (tone === "paper" || tone === "inset" || TINTED_TONES.has(tone));
  return (
    <div
      data-tone={tone}
      onClick={onClick}
      className={["v2-card", isBlurred ? "v2-card--glass" : null, className]
        .filter(Boolean)
        .join(" ")}
      style={{
        background: CARD_BG[tone],
        boxShadow:
          tone === "paper" || TINTED_TONES.has(tone)
            ? "var(--v2-glass-card-shadow, var(--v2-elev-1))"
            : tone === "inset"
              ? "var(--v2-glass-inset-shadow, none)"
              : "var(--v2-elev-1)",
        borderRadius: radius,
        padding,
        cursor: onClick ? "pointer" : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
