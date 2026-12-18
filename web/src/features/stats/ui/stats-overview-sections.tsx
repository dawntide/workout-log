"use client";

import Link from "next/link";
import { memo } from "react";
import { useLocale } from "@/components/locale-provider";
import { SectionHeading, StateBlock } from "@/components/ui/page-layout";
import { V2SectionHeader } from "@/components/v2/primitives";
import { APP_ROUTES } from "@/lib/app-routes";
import type { StatsBundleResult } from "@workout/core/stats/bundle-service";

export function StatsPageHeader() {
  const { locale } = useLocale();

  return (
    <V2SectionHeader
      level="h1"
      eyebrow={locale === "ko" ? "퍼포먼스" : "Performance"}
      title={locale === "ko" ? "통계" : "Stats"}
      description={
        locale === "ko"
          ? "훈련 성과, 볼륨 추이, 종목별 최고 기록을 분석합니다."
          : "Analyze training performance, volume trends, and exercise-specific records."
      }
    />
  );
}

export function StatsSectionHeading({
  label,
  title,
  description,
}: {
  label: string;
  title: string;
  description?: string;
}) {
  return (
    <SectionHeading eyebrow={label} title={title} description={description} />
  );
}

const PrRow = memo(function PrRow({
  row,
}: {
  row: StatsBundleResult["prs90d"][number];
}) {
  const { locale } = useLocale();
  const improvement = row.improvement;
  const improvementColor =
    improvement > 0 ? "var(--v2-c-success)" : "var(--v2-ink-3)";

  return (
    <Link
      href={`${APP_ROUTES.statsHome}&exerciseId=${encodeURIComponent(row.exerciseId ?? "")}`}
      className="v2-pressable"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "var(--v2-s-2)",
        padding: "var(--v2-s-3) var(--v2-s-3)",
        borderRadius: "var(--v2-r-2)",
        background: "var(--v2-glass-card, var(--v2-paper))",
        boxShadow: "var(--v2-glass-card-shadow, var(--v2-elev-1))",
        textDecoration: "none",
        transition: "background 0.12s ease",
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <p
          className="v2-body v2-font-num"
          style={{
            fontSize: "var(--v2-t-small)",
            fontWeight: 700,
            marginBottom: "var(--v2-s-1)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {row.exerciseName}
        </p>
        <div
          style={{
            display: "flex",
            gap: "var(--v2-s-3)",
            fontSize: "var(--v2-t-label)",
            color: "var(--v2-ink-3)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <span>
            {locale === "ko" ? "최신" : "Latest"}{" "}
            <span
              style={{
                color: "var(--v2-ink)",
                fontWeight: 600,
              }}
            >
              {row.latest?.e1rm ?? "—"}kg
            </span>
          </span>
          <span>
            {locale === "ko" ? "최고" : "Best"}{" "}
            <span
              style={{
                color: "var(--v2-ink)",
                fontWeight: 600,
              }}
            >
              {row.best?.e1rm ?? "—"}kg
            </span>
          </span>
        </div>
      </div>
      <div style={{ textAlign: "right", flexShrink: 0 }}>
        <p
          className="v2-num-sm"
          style={{
            color: improvementColor,
            letterSpacing: "-0.3px",
          }}
        >
          {improvement > 0
            ? `+${improvement}`
            : improvement === 0
              ? "0.0"
              : improvement}
        </p>
        <p
          className="v2-eyebrow"
          style={{
            letterSpacing: "0.08em",
          }}
        >
          {/* 90일 안 첫 기록 대비 e1RM 향상폭(kg). 기록이 한 번뿐이면 0.0이 맞는 값이다. */}
          {locale === "ko" ? "향상 kg" : "IMPROVED KG"}
        </p>
      </div>
      <span
        className="material-symbols-outlined"
        style={{
          fontSize: "var(--v2-t-16)",
          color: "var(--v2-ink-3)",
          opacity: 0.5,
          flexShrink: 0,
          fontVariationSettings: "'FILL' 0, 'wght' 300",
        }}
        aria-hidden="true"
      >
        chevron_right
      </span>
    </Link>
  );
});

export function StatsPrSection({
  items,
}: {
  items: StatsBundleResult["prs90d"];
}) {
  const { locale } = useLocale();

  return (
    <div style={{ marginBottom: "var(--v2-s-7)" }}>
      <StatsSectionHeading
        label={locale === "ko" ? "개인 최고 기록" : "Personal Records"}
        title={locale === "ko" ? "PR 기록 추적" : "PR Tracking"}
        description={
          locale === "ko"
            ? "종목별 최고 기록과 기간 내 향상도"
            : "Review best lifts by exercise and improvement across the selected period."
        }
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--v2-s-1)",
        }}
      >
        {items.length > 0 ? (
          items.map((row) => (
            <PrRow key={row.exerciseId ?? row.exerciseName} row={row} />
          ))
        ) : (
          <StateBlock
            title={
              locale === "ko" ? "표시할 PR 데이터가 없습니다" : "No PR data yet"
            }
            description={
              locale === "ko"
                ? "현재 선택한 기간에 개인 최고 기록 추이를 계산할 데이터가 없습니다."
                : "There is not enough data in the selected range to calculate personal record changes."
            }
            tone="accent"
          />
        )}
      </div>
    </div>
  );
}
