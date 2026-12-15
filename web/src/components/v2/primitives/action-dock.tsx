"use client";

import type { CSSProperties } from "react";

export type V2ActionDockItem = {
  key: string;
  icon: string;
  label: string;
  href?: string;
  onClick?: () => void;
  primary?: boolean;
  active?: boolean;
  expanded?: boolean;
  controls?: string;
};

export function V2ActionDock({
  items,
  className,
  compact = false,
}: {
  items: V2ActionDockItem[];
  className?: string;
  /** 모바일 스크롤 상태에 따라 독을 축소한다. */
  compact?: boolean;
}) {
  const activeIndex = items.findIndex((item) => item.active);
  const geometry = {
    "--v2-dock-item-count": items.length,
    "--v2-dock-active-index": Math.max(activeIndex, 0),
  } as CSSProperties;

  if (items.length === 0) return null;

  return (
    <nav
      className={className ? `v2-action-dock ${className}` : "v2-action-dock"}
      data-compact={compact ? "" : undefined}
      aria-label="Main navigation"
      style={geometry}
    >
      <div className="v2-action-dock__items">
        <span
          className="v2-action-dock__selection"
          data-visible={activeIndex >= 0 ? "" : undefined}
          aria-hidden="true"
        />
        {items.map((item) => {
          const itemProps = {
            className: "v2-font-display v2-action-dock__item",
            "aria-label": item.label,
            "data-active": item.active ? "" : undefined,
            "data-primary": item.primary ? "" : undefined,
          };
          const content = (
            <>
              <span className="v2-action-dock__icon-box" aria-hidden="true">
                <span className="material-symbols-outlined">{item.icon}</span>
              </span>
              <span className="v2-action-dock__label" aria-hidden="true">
                {item.label}
              </span>
            </>
          );

          if (item.href) {
            return (
              <a
                key={item.key}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                {...itemProps}
              >
                {content}
              </a>
            );
          }
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              aria-pressed={item.controls ? undefined : Boolean(item.active)}
              aria-expanded={
                item.controls != null || item.expanded != null
                  ? Boolean(item.expanded)
                  : undefined
              }
              aria-controls={item.controls}
              {...itemProps}
            >
              {content}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
