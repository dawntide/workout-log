"use client";

import type { ChangeEvent } from "react";
import { useLocale } from "@/components/locale-provider";
import { V2Card } from "@/components/v2/primitives";
import { V2Icon } from "@/components/v2/primitives/v2-icon";

type SearchInputRowProps = {
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
  placeholder?: string;
  ariaLabel: string;
  clearAriaLabel?: string;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
};

/**
 * SearchInputRow — card 없이 아이콘 + input + clear 버튼만 렌더링.
 * Card 안에 삽입할 때 사용.
 */
export function SearchInputRow({
  value,
  onChange,
  onClear,
  placeholder,
  ariaLabel,
  clearAriaLabel,
  onKeyDown,
}: SearchInputRowProps) {
  const { locale } = useLocale();
  const resolvedPlaceholder = placeholder ?? (locale === "ko" ? "검색" : "Search");
  const resolvedClearAriaLabel = clearAriaLabel ?? (locale === "ko" ? "검색어 지우기" : "Clear search");
  const hasQuery = value.trim().length > 0;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "var(--v2-s-2)",
        minHeight: "var(--v2-touch)",
      }}
    >
      {/* magnifier icon */}
      <span
        aria-hidden="true"
        className="search-magnifier-icon"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 18,
          height: 18,
          flexShrink: 0,
          color: "var(--v2-ink-2)",
        }}
      >
        <V2Icon name="search" weight={400} style={{ fontSize: "var(--v2-t-18)" }} />
      </span>

      {/* bare input — card provides the visual container */}
      <input
        type="search"
        inputMode="search"
        value={value}
        onChange={onChange}
        placeholder={resolvedPlaceholder}
        aria-label={ariaLabel}
        className="search-card-input v2-body"
        onKeyDown={onKeyDown}
        style={{
          flex: 1,
          border: "none",
          outline: "none",
          background: "transparent",
          color: "var(--v2-ink)",
          minWidth: 0,
          minHeight: "var(--v2-touch)",
          // iOS Safari auto-zoom 방지 — .v2-body(15px) 오버라이드.
          fontSize: "var(--v2-t-16)",
        }}
      />

      {/* clear button */}
      {hasQuery ? (
        <button
          type="button"
          aria-label={resolvedClearAriaLabel}
          onClick={onClear}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: "var(--v2-s-1)",
            minWidth: "var(--v2-touch)",
            minHeight: "var(--v2-touch)",
            color: "var(--v2-ink-2)",
            flexShrink: 0,
          }}
        >
          <V2Icon name="close" weight={500} style={{ fontSize: "var(--v2-t-16)" }} />
        </button>
      ) : null}
    </div>
  );
}

type SearchInputProps = {
  value: string;
  onChange: (value: string) => void;
  /** 제공 시 기본 onChange("") 대신 호출됨 */
  onClear?: () => void;
  placeholder?: string;
  ariaLabel: string;
  clearAriaLabel?: string;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  /**
   * bare=true: 카드 없이 input 형태로 렌더링.
   * 포커스 링은 .search-bare-focus-ring CSS로 처리.
   */
  bare?: boolean;
};

/**
 * SearchInput — 독립형 검색 컴포넌트.
 * - 기본(bare=false): Card(inset) 기반, .search-card-focus-ring으로 포커스 링 처리.
 * - bare=true: 일반 input 형태, .search-bare-focus-ring으로 포커스 링 처리.
 */
export function SearchInput({
  value,
  onChange,
  onClear,
  placeholder,
  ariaLabel,
  clearAriaLabel,
  onKeyDown,
  bare = false,
}: SearchInputProps) {
  const row = (
    <SearchInputRow
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onClear={onClear ?? (() => onChange(""))}
      placeholder={placeholder}
      ariaLabel={ariaLabel}
      clearAriaLabel={clearAriaLabel}
      onKeyDown={onKeyDown}
    />
  );

  if (bare) {
    return (
      <div
        className="search-bare-focus-ring"
        style={{
          display: "flex",
          alignItems: "center",
          width: "100%",
          padding: "0 var(--v2-s-4)",
          // 카드형 검색창(V2Card 기본 radius)과 같은 모서리.
          borderRadius: "var(--v2-r-3)",
          background: "var(--v2-glass-field, var(--v2-paper-2))",
          boxShadow: "var(--v2-glass-field-shadow, none)",
          boxSizing: "border-box",
        }}
      >
        {row}
      </div>
    );
  }

  return (
    <div className="search-card-focus-ring">
      <V2Card padding="0 var(--v2-s-3)" tone="inset">
        {row}
      </V2Card>
    </div>
  );
}
