"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { V2Icon } from "./v2-icon";
import { V2IconBtn } from "./icon-btn";

type V2SectionHeaderProps = {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  level?: "h1" | "h2" | "h3";
  onTitleClick?: () => void;
  titleDisabled?: boolean;
  titleAriaLabel?: string;
  titleAriaExpanded?: boolean;
  titleAriaHasPopup?: ButtonHTMLAttributes<HTMLButtonElement>["aria-haspopup"];
  titleId?: string;
  /**
   * 하위 화면의 뒤로 가기. 윗줄(eyebrow) 왼쪽에 두고 위아래로 겹쳐 그려 제목 위치를 밀지 않는다.
   * 그래서 하위 화면도 최상위 화면과 같은 높이에서 제목이 시작한다. 탭 영역은 v2-tap-44가 보장한다.
   */
  back?: { label: string; onClick: () => void };
};

export function V2SectionHeader({
  eyebrow,
  title,
  description,
  action,
  level = "h2",
  onTitleClick,
  titleDisabled = false,
  titleAriaLabel,
  titleAriaExpanded,
  titleAriaHasPopup,
  titleId,
  back,
}: V2SectionHeaderProps) {
  const titleClass =
    level === "h1" ? "v2-h1" : level === "h3" ? "v2-h3" : "v2-h2";
  const TitleTag = level;

  const showIndicator = Boolean(onTitleClick) && !titleDisabled;

  const titleInner = onTitleClick ? (
    <button
      type="button"
      onClick={titleDisabled ? undefined : onTitleClick}
      disabled={titleDisabled}
      aria-label={titleAriaLabel}
      aria-expanded={titleAriaExpanded}
      aria-haspopup={titleAriaHasPopup}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "var(--v2-s-2)",
        width: "100%",
        background: "transparent",
        border: 0,
        padding: 0,
        margin: 0,
        font: "inherit",
        color: "inherit",
        letterSpacing: "inherit",
        textAlign: "left",
        cursor: titleDisabled ? "default" : "pointer",
      }}
    >
      <span style={{ minWidth: 0, flex: 1 }}>{title}</span>
      {showIndicator ? (
        <V2Icon
          name="unfold_more"
          style={{
            fontSize: "var(--v2-t-h3)",
            color: "var(--v2-ink-3)",
            flexShrink: 0,
          }}
        />
      ) : null}
    </button>
  ) : (
    title
  );

  return (
    <div
      className="v2-section-header"
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: "var(--v2-s-3)",
        // 화면 제목(h1)은 모든 화면에서 같은 높이에서 시작한다. 앱 셸은 상태바 높이만 비우므로
        // 그 아래 여백을 여기서 한 번만 둔다. 화면마다 paddingTop을 따로 두지 말 것.
        paddingTop: level === "h1" ? "var(--v2-s-4)" : undefined,
        marginBottom: "var(--v2-s-4)",
      }}
    >
      <div style={{ minWidth: 0, flex: 1 }}>
        {back ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--v2-s-2)",
              // 윗줄 글자 한 줄 높이(12px)와 같게 둬야 제목이 최상위 화면과 같은 높이에 온다.
              height: "var(--v2-s-3)",
              marginBottom: "var(--v2-s-1)",
            }}
          >
            <V2IconBtn
              icon="arrow_back"
              onClick={back.onClick}
              label={back.label}
              size={32}
              style={{
                marginBlock: "calc((var(--v2-s-3) - 32px) / 2)",
                marginLeft: "calc(var(--v2-s-1) * -1)",
              }}
            />
            {eyebrow ? <p className="v2-eyebrow">{eyebrow}</p> : null}
          </div>
        ) : eyebrow ? (
          <p className="v2-eyebrow" style={{ marginBottom: 4 }}>
            {eyebrow}
          </p>
        ) : null}
        <TitleTag id={titleId} className={titleClass}>{titleInner}</TitleTag>
        {description ? (
          // div: 설명 자리에 칩 같은 블록 요소도 둘 수 있다(운동 상세의 분류 칩).
          <div
            className="v2-small"
            style={{
              marginTop: "var(--v2-s-2)",
              color: "var(--v2-ink-2)",
            }}
          >
            {description}
          </div>
        ) : null}
      </div>
      {action ? <div style={{ flexShrink: 0 }}>{action}</div> : null}
    </div>
  );
}
