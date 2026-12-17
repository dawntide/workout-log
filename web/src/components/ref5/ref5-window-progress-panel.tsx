"use client";

import { Fragment, useId, useState } from "react";
import type { Ref5Status } from "@workout/core/program-engine/ref5-status";
import { V2Card, V2Hairline } from "@/components/v2/primitives";
import {
  buildRef5OapProgressRows,
  buildRef5WindowProgressRows,
  getRef5OapProgressDescription,
  getRef5WindowProgressDescription,
} from "@/features/ref5/model/window-progress";

type Props = {
  status: Ref5Status | null;
  locale: "ko" | "en";
  loading?: boolean;
  /**
   * 기록 중처럼 공간이 아까운 화면: 다섯 종목 막대를 한 줄에 놓고 기준 무게·OAP는 펼침 안에 둔다.
   * 판정 규칙 설명과 획득률은 두 형태 모두 "기준 보기"로 펼쳐야 나온다.
   */
  collapsible?: boolean;
};

export function Ref5WindowProgressPanel({
  status,
  locale,
  loading = false,
  collapsible = false,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const title = locale === "ko" ? "기본 판정창" : "Base judgment windows";
  const description = getRef5WindowProgressDescription(locale);
  const oapTitle = locale === "ko" ? "OAP 스킬 슬롯" : "OAP skill slot";
  const oapDescription = getRef5OapProgressDescription(locale);

  if (!status) {
    return (
      <V2Card
        tone="inset"
        padding="var(--v2-s-3)"
        radius="var(--v2-r-3)"
      >
        <div className="v2-mono-label" style={{ color: "var(--v2-ink-3)" }}>
          {loading
            ? locale === "ko" ? "기본 판정창을 불러오는 중..." : "Loading judgment windows..."
            : locale === "ko" ? "기본 판정창을 불러오지 못했습니다." : "Judgment windows are unavailable."}
        </div>
      </V2Card>
    );
  }

  const rows = buildRef5WindowProgressRows(status, locale);

  const oapRows = buildRef5OapProgressRows(status, locale);

  const bar = (row: (typeof rows)[number]) => (
    <div
      role="progressbar"
      aria-label={`${row.label} ${row.current}/${row.threshold}`}
      aria-valuemin={0}
      aria-valuemax={row.threshold}
      aria-valuenow={row.current}
      style={{
        height: 6,
        overflow: "hidden",
        borderRadius: "var(--v2-r-pill)",
        background: "var(--v2-glass-track, var(--v2-paper-3))",
      }}
    >
      <div
        style={{
          width: `${row.ratio * 100}%`,
          height: "100%",
          borderRadius: "var(--v2-r-pill)",
          background: "var(--v2-accent)",
          transition: "width 180ms ease",
        }}
      />
    </div>
  );

  return (
    <V2Card
      tone="inset"
      padding={
        collapsible
          ? "var(--v2-s-2) var(--v2-s-4) var(--v2-s-3)"
          : "var(--v2-s-3) var(--v2-s-5) var(--v2-s-4)"
      }
      radius="var(--v2-r-4)"
    >
      <section aria-label={title}>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded((open) => !open)}
          className="v2-pressable"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--v2-s-2)",
            width: "100%",
            minHeight: "var(--v2-touch)",
            padding: 0,
            background: "transparent",
            border: "none",
            textAlign: "left",
            cursor: "pointer",
            color: "var(--v2-ink)",
          }}
        >
          <strong
            className={collapsible ? "v2-label" : "v2-h3"}
            style={{ flex: 1, minWidth: 0, color: "var(--v2-ink)" }}
          >
            {title}
          </strong>
          <span className="v2-mono-label" style={{ color: "var(--v2-ink-3)", whiteSpace: "nowrap" }}>
            {expanded
              ? locale === "ko" ? "접기" : "Hide"
              : locale === "ko" ? "기준 보기" : "Details"}
          </span>
          <span
            className="material-symbols-outlined"
            aria-hidden
            style={{ color: "var(--v2-ink-3)", fontSize: "var(--v2-t-18)" }}
          >
            {expanded ? "expand_less" : "expand_more"}
          </span>
        </button>

        {collapsible ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
              gap: "var(--v2-s-3)",
              alignItems: "end",
            }}
          >
            {rows.map((row) => (
              <div key={row.key} style={{ display: "grid", gap: "var(--v2-s-1)", minWidth: 0 }}>
                <div
                  className="v2-mono-label"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    columnGap: "var(--v2-s-1)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  <span style={{ color: "var(--v2-ink-2)" }}>{row.key}</span>
                  <span style={{ color: "var(--v2-ink)", fontWeight: 700 }}>
                    {row.current}/{row.threshold}
                  </span>
                </div>
                {bar(row)}
              </div>
            ))}
          </div>
        ) : (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "auto minmax(0, 1fr) auto auto",
                alignItems: "center",
                gap: "var(--v2-s-3)",
                marginTop: "var(--v2-s-1)",
                fontVariantNumeric: "tabular-nums",
                whiteSpace: "nowrap",
              }}
            >
              {rows.map((row) => (
                <Fragment key={row.key}>
                  <span className="v2-small" style={{ fontWeight: 700, color: "var(--v2-ink)" }}>
                    {row.shortLabel}
                  </span>
                  {bar(row)}
                  <span className="v2-mono-label" style={{ color: "var(--v2-ink-2)" }}>
                    {row.current}/{row.threshold}
                  </span>
                  <span className="v2-body" style={{ fontWeight: 700, textAlign: "right" }}>
                    {row.standardKg}{" "}
                    <span className="v2-mono-label" style={{ color: "var(--v2-ink-3)" }}>
                      kg
                    </span>
                  </span>
                </Fragment>
              ))}
            </div>
            {/* 사다리는 kg 진행이 아니므로 판정창 표와 섞지 않고 별도 블록으로 둔다(§7.5). */}
            <div style={{ margin: "var(--v2-s-4) 0 var(--v2-s-3)" }}>
              <V2Hairline />
            </div>
            <div style={{ display: "grid", gap: "var(--v2-s-2)" }}>
              {oapRows.map((row) => (
                <div
                  key={row.key}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    gap: "var(--v2-s-1) var(--v2-s-2)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  <span className="v2-small" style={{ fontWeight: 700, color: "var(--v2-ink)" }}>
                    {row.label}
                  </span>
                  <span className="v2-mono-label" style={{ color: "var(--v2-ink-2)" }}>
                    {row.rungText} · {row.streakText}
                    {row.badges.length > 0 ? ` · ${row.badges.join(" · ")}` : ""}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        <div id={detailsId} hidden={!expanded} style={{ paddingTop: "var(--v2-s-4)" }}>
          <div style={{ display: "grid", gap: "var(--v2-s-2)" }}>
            {rows.map((row) => (
              <div
                key={row.key}
                className="v2-mono-label"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: "var(--v2-s-1) var(--v2-s-2)",
                  color: "var(--v2-ink-2)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                <span style={{ color: "var(--v2-ink)", fontWeight: 700 }}>{row.label}</span>
                <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "0 var(--v2-s-2)" }}>
                  <span>
                    {locale === "ko" ? `판정 완료 ${row.completed}회` : `${row.completed} judged`}
                  </span>
                  {row.gainRatePercent !== null ? (
                    <span>
                      {locale === "ko" ? "획득률" : "gain"} {row.gainRatePercent}%
                      {row.flow ? ` ${row.flow}` : ""}
                    </span>
                  ) : null}
                </span>
              </div>
            ))}
          </div>
          <p className="v2-small" style={{ margin: "var(--v2-s-3) 0 0", color: "var(--v2-ink-2)" }}>
            {description}
          </p>
          <strong
            className="v2-label"
            style={{ display: "block", marginTop: "var(--v2-s-4)", color: "var(--v2-ink)" }}
          >
            {oapTitle}
          </strong>
          {collapsible
            ? oapRows.map((row) => (
                <div
                  key={row.key}
                  className="v2-mono-label"
                  style={{ marginTop: "var(--v2-s-1)", color: "var(--v2-ink-2)" }}
                >
                  {row.label} · {row.rungText} · {row.streakText}
                  {row.badges.length > 0 ? ` · ${row.badges.join(" · ")}` : ""}
                </div>
              ))
            : null}
          <p className="v2-small" style={{ margin: "var(--v2-s-1) 0 0", color: "var(--v2-ink-2)" }}>
            {oapDescription}
          </p>
        </div>
      </section>
    </V2Card>
  );
}
