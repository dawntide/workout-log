"use client";

import type { CSSProperties, ReactNode } from "react";
import { V2Icon } from "./v2-icon";

type CommonProps = {
  children: ReactNode;
  icon?: string;
  full?: boolean;
  style?: CSSProperties;
  className?: string;
  tone?: "neutral" | "danger";
};

type ButtonProps = CommonProps & {
  as?: "button";
  type?: "button" | "submit";
  onClick?: () => void;
  disabled?: boolean;
  href?: never;
};

type AnchorProps = CommonProps & {
  as: "a";
  href: string;
  onClick?: never;
  type?: never;
  disabled?: never;
};

export function V2SecondaryBtn(props: ButtonProps | AnchorProps) {
  const { children, icon, full = false, style, className, tone = "neutral" } = props;
  // 위험 버튼은 유리 화면에서 본문색 글자 + 위험색 아이콘(v2-primitives.css), 그 밖에서는 기존처럼 위험색 글자.
  const fg = tone === "danger" ? "var(--v2-glass-danger-ink, var(--v2-c-danger))" : "var(--v2-ink)";
  const baseStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "var(--v2-s-1)",
    width: full ? "100%" : undefined,
    minHeight: "var(--v2-s-8)",
    padding: "var(--v2-s-3) var(--v2-s-5)",
    borderRadius: "var(--v2-r-2)",
    color: fg,
    border: "none",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "var(--v2-t-14)",
    textDecoration: "none",
    transition:
      "transform var(--v2-d-1) var(--v2-e-out), background var(--v2-d-1) var(--v2-e-out), box-shadow var(--v2-d-1) var(--v2-e-out), opacity var(--v2-d-1) var(--v2-e-out)",
    ...style,
  };
  const cls = [
    "v2-pressable",
    "v2-btn-secondary",
    "v2-font-display",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const inner = (
    <>
      {icon && (
        <V2Icon
          name={icon}
          style={{
            fontSize: "var(--v2-t-18)",
            color: tone === "danger" ? "var(--v2-c-danger)" : undefined,
          }}
        />
      )}
      {children}
    </>
  );

  if (props.as === "a") {
    return (
      <a href={props.href} data-tone={tone} className={cls} style={baseStyle}>
        {inner}
      </a>
    );
  }
  return (
    <button
      type={props.type ?? "button"}
      data-tone={tone}
      onClick={props.onClick}
      disabled={props.disabled}
      className={cls}
      style={{
        ...baseStyle,
        cursor: props.disabled ? "not-allowed" : "pointer",
      }}
    >
      {inner}
    </button>
  );
}
