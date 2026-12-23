"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { APP_ROUTES } from "@/lib/app-routes";
import { V2Hairline, V2SectionHeader, v2TintedGlass } from "@/components/v2/primitives";
import { resolveStartHref } from "@/lib/workout/start-href";
import { useLocale } from "@/components/locale-provider";
import type { AppCopy, AppLocale } from "@/lib/i18n/messages";
import type {
  HomeData,
  HomeStrengthItem,
  HomeTodaySummary,
  HomeWeeklySummary,
} from "@/lib/home/home-data-source";
import {
  homeCardExercises,
  homeSetCountLabel,
  isHomeWorkoutComplete,
  splitPlannedSummary,
} from "./home-status";
import {
  V2Card,
  V2PrimaryBtn,
} from "@/components/v2/primitives";
import { useV2BottomDockTabs } from "@/components/v2/v2-bottom-dock-context";
import { HomeGoalSection } from "@/widgets/goal-aware/home-goal-section";
import { PendingWorkoutDrafts } from "./pending-workout-drafts";
import { deriveRef5SessionTitle } from "@/features/workout-log/model/session-labels";
import { Ref5WindowProgressPanel } from "@/components/ref5/ref5-window-progress-panel";

const StatsContainer = dynamic(
  () =>
    import("@/widgets/stats-screen/stats-container").then((module) => ({
      default: module.StatsContainer,
    })),
  {
    loading: () => (
      <div
        // 모듈 수준 로더라 로케일을 모른다. 영어 고정 라벨 대신 라벨 없이 busy만 알린다.
        aria-busy="true"
        style={{ minHeight: "50dvh" }}
      />
    ),
  },
);

/* ─────────────────────────── helpers ────────────────────────────── */

function formatDateEyebrow(locale: AppLocale): string {
  const now = new Date();
  const opts: Intl.DateTimeFormatOptions =
    locale === "ko"
      ? { weekday: "long", month: "long", day: "numeric" }
      : { weekday: "long", month: "short", day: "numeric" };
  return now
    .toLocaleDateString(locale === "ko" ? "ko-KR" : "en-US", opts)
    .toUpperCase();
}

/* ─────────────────────────── Today Deck ─────────────────────────── */

function TodayDeck({
  today,
  weekly,
  strength,
  copy,
  locale,
  isComplete,
  hasPlan,
  ref5Status,
}: {
  today: HomeTodaySummary;
  weekly: HomeWeeklySummary;
  strength: HomeStrengthItem[];
  copy: AppCopy;
  locale: AppLocale;
  isComplete: boolean;
  hasPlan: boolean;
  ref5Status: HomeData["ref5Status"];
}) {
  const setCountLabel = homeSetCountLabel({ ...today, hasPlan }, isComplete, locale === "ko" ? "ko" : "en");
  const cardExercises = homeCardExercises(today);

  // REF5는 프로그램 이름보다 오늘 무엇을 하는지(하드/볼륨, 집중 종목)가 먼저다.
  const ref5Session = isComplete ? null : today.ref5Session ?? null;
  const ref5Title = ref5Session
    ? deriveRef5SessionTitle({ decision: ref5Session }, locale === "ko" ? "ko" : "en")
    : null;
  const inProgress = !isComplete && (today.completedSets > 0 || ref5Session?.source === "started");
  const ref5Basis =
    ref5Session?.source === "started"
      ? locale === "ko" ? "진행 중" : "In progress"
      : locale === "ko" ? "지금 시작 기준" : "If started now";

  const ctaLabel = isComplete
    ? copy.home.protocol.logMore
    : inProgress
      ? copy.home.protocol.continue
      : hasPlan
        ? copy.home.protocol.start
        : copy.home.protocol.chooseProgram;

  const weekText =
    locale === "ko"
      // 요일 줄은 달력 주가 아니라 오늘까지 최근 7일이다 — "이번 주"라 쓰면 지난주 기록이
      // 이번 주로 세어져 보였다(2026-12-23 검수).
      ? `최근 7일 중 ${weekly.activeDays}일 운동했어요`
      : `${weekly.activeDays} day${weekly.activeDays === 1 ? "" : "s"} trained in the last 7 days`;

  const statusLine = !hasPlan
    ? locale === "ko"
      ? "프로그램을 선택하고 오늘 운동을 시작하세요"
      : "Pick a program to start today's workout"
    : isComplete
      ? locale === "ko"
        ? `오늘 운동 완료 · ${weekText}`
        : `Workout done · ${weekText}`
      : inProgress
        ? locale === "ko"
          ? `운동 진행 중 · ${weekText}`
          : `Workout in progress · ${weekText}`
        : weekly.activeDays > 0
          ? weekText
          : locale === "ko"
            ? "오늘 첫 세트를 시작해보세요"
            : "Start your first set today";

  return (
    <div style={{ paddingBottom: "var(--v2-s-6)" }}>
      <V2SectionHeader
        level="h1"
        eyebrow={formatDateEyebrow(locale)}
        title={locale === "ko" ? "오늘의 운동" : "Today's Workout"}
        description={statusLine}
      />

      {/* hero card — 오늘의 세션 */}
      <div style={{ paddingTop: "var(--v2-s-2)" }}>
        <V2Card padding={0} radius="var(--v2-r-4)">
          {ref5Title ? (
            <p
              className="v2-mono-label"
              style={{
                margin: 0,
                padding: "var(--v2-s-5) var(--v2-s-5) 0",
                color: "var(--v2-ink-3)",
              }}
            >
              {today.programName} · <span style={{ whiteSpace: "nowrap" }}>{ref5Basis}</span>
            </p>
          ) : null}
          {/* 자리가 모자라면 세트 수만 제목 아래로 내려간다. 세션 이름은 한 줄을 지킨다(320px). */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "baseline",
              justifyContent: "space-between",
              rowGap: "var(--v2-s-1)",
              columnGap: "var(--v2-s-3)",
              padding: `var(${ref5Title ? "--v2-s-1" : "--v2-s-5"}) var(--v2-s-5) var(--v2-s-2)`,
            }}
          >
            <h2 className="v2-h2" style={{ flex: "0 1 auto", margin: 0, minWidth: 0, overflowWrap: "anywhere" }}>
              {ref5Title ?? (hasPlan ? today.programName : copy.home.protocol.selectProgram)}
            </h2>
            {setCountLabel ? (
              <span
                className="v2-mono-label"
                style={{ flexShrink: 0, marginLeft: "auto", color: "var(--v2-ink-3)" }}
              >
                {setCountLabel}
              </span>
            ) : null}
          </div>

          {/* 운동 목록 */}
          {hasPlan && cardExercises.length > 0 && (
            <div style={{ padding: "0 var(--v2-s-5)" }}>
              {cardExercises.map((ex, i, arr) => {
                const { scheme, weightKg } = splitPlannedSummary(ex.summary);
                const detail = [
                  ex.role === "MAIN" ? (locale === "ko" ? "메인" : "MAIN") : null,
                  scheme || `${ex.totalSets ?? 0} ${locale === "ko" ? "세트" : "sets"}`,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <Fragment key={`${ex.name}-${i}`}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "var(--v2-s-3)",
                        padding: "var(--v2-s-3) 0",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          className="v2-body"
                          style={{
                            fontWeight: 700,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {ex.name}
                        </div>
                        <div
                          className="v2-mono-label"
                          style={{ color: "var(--v2-ink-3)", marginTop: 2 }}
                        >
                          {detail}
                        </div>
                      </div>
                      {weightKg ? (
                        <span style={{ flexShrink: 0, whiteSpace: "nowrap" }}>
                          <span className="v2-num-md" style={{ fontSize: "var(--v2-t-h2)" }}>
                            {weightKg}
                          </span>{" "}
                          <span className="v2-small" style={{ color: "var(--v2-ink-3)" }}>
                            kg
                          </span>
                        </span>
                      ) : null}
                    </div>
                    {i < arr.length - 1 ? <V2Hairline /> : null}
                  </Fragment>
                );
              })}
            </div>
          )}

          {/* CTA — bottom-nav "시작" 버튼과 동일한 핸들러를 공유 */}
          <div style={{ padding: "var(--v2-s-4) var(--v2-s-4) var(--v2-s-4)" }}>
            <Link
              href={resolveStartHref({ hasPlan, todayHref: today.href })}
              style={{ textDecoration: "none", display: "block" }}
            >
              <V2PrimaryBtn full icon={isComplete ? "add" : "play_arrow"}>
                {ctaLabel}
              </V2PrimaryBtn>
            </Link>
          </div>
        </V2Card>
      </div>

      {ref5Status ? (
        <div style={{ padding: "var(--v2-s-4) 0 0" }}>
          <Ref5WindowProgressPanel
            status={ref5Status}
            locale={locale}
          />
        </div>
      ) : null}

      {/* 최근 7일 — 요일별 운동 여부와 세션·세트 합계 */}
      <div style={{ padding: "var(--v2-s-4) 0 0" }}>
        <V2Card radius="var(--v2-r-4)">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: "var(--v2-s-1) var(--v2-s-2)",
            }}
          >
            <h2 className="v2-h3" style={{ margin: 0 }}>
              {locale === "ko" ? "최근 7일" : "Last 7 days"}
            </h2>
            <span className="v2-mono-label" style={{ color: "var(--v2-ink-3)" }}>
              {locale === "ko"
                ? `${weekly.sessionCount}회 · ${weekly.completedSets}세트 완료`
                : `${weekly.sessionCount} session${weekly.sessionCount === 1 ? "" : "s"} · ${weekly.completedSets} sets done`}
            </span>
          </div>
          <div
            role="list"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              gap: "var(--v2-s-1)",
              marginTop: "var(--v2-s-4)",
            }}
          >
            {weekly.days.map((day) => (
              <div
                key={day.key}
                role="listitem"
                aria-label={`${day.dateLabel} ${
                  day.hasWorkout
                    ? locale === "ko" ? "운동함" : "trained"
                    : locale === "ko" ? "기록 없음" : "no workout"
                }`}
                style={{ display: "grid", justifyItems: "center", gap: "var(--v2-s-2)" }}
              >
                <span
                  className="v2-mono-label"
                  style={{
                    color: day.isToday ? "var(--v2-ink)" : "var(--v2-ink-3)",
                    fontWeight: day.isToday ? 700 : undefined,
                  }}
                >
                  {day.shortLabel}
                </span>
                <span
                  style={{
                    display: "grid",
                    placeItems: "center",
                    width: "var(--v2-s-6)",
                    height: "var(--v2-s-6)",
                    borderRadius: "var(--v2-r-pill)",
                    background: day.hasWorkout
                      ? "var(--v2-accent)"
                      : "var(--v2-glass-btn, var(--v2-paper-3))",
                    boxShadow:
                      day.isToday && !day.hasWorkout
                        ? "inset 0 0 0 2px var(--v2-accent)"
                        : undefined,
                  }}
                >
                  {day.hasWorkout ? (
                    <span
                      className="material-symbols-outlined"
                      aria-hidden
                      style={{ fontSize: "var(--v2-t-16)", color: "var(--v2-ink-on-accent)" }}
                    >
                      check
                    </span>
                  ) : null}
                </span>
              </div>
            ))}
          </div>
        </V2Card>
      </div>

      {/* 메인 리프트 — 현재 플랜 메인 운동의 1RM */}
      {strength.length > 0 && (
        <>
          <div style={{ padding: "var(--v2-s-6) 0px var(--v2-s-2)" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
              }}
            >
              <div className="v2-label">
                {locale === "ko" ? "메인 리프트" : "Main Lifts"}
              </div>
              <Link
                href={APP_ROUTES.statsHome}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  minHeight: "var(--v2-touch)",
                  textDecoration: "none",
                }}
              >
                <span
                  className="v2-mono-label"
                  style={{ color: "var(--v2-accent)" }}
                >
                  {locale === "ko" ? "모두 보기 →" : "View all →"}
                </span>
              </Link>
            </div>
          </div>
          <div style={{ padding: 0 }}>
            {strength.map((s) => {
              const isPr = s.trend === "up" && s.improvement > 0;
              return (
                <V2Card
                  key={s.exerciseName}
                  tone="inset"
                  style={{ marginBottom: "var(--v2-s-2)" }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "var(--v2-s-4)",
                    }}
                  >
                    <div
                      style={{
                        width: "var(--v2-s-8)",
                        height: "var(--v2-s-8)",
                        borderRadius: "var(--v2-r-2)",
                        // 아이콘 타일: 의미색 유리 + 의미색 아이콘(글자가 아니라 3:1 기준).
                        background: isPr
                          ? v2TintedGlass(
                              "var(--v2-c-pr)",
                              "color-mix(in srgb, var(--v2-c-pr) 16%, var(--v2-paper))",
                            )
                          : v2TintedGlass(
                              "var(--v2-c-weight)",
                              "color-mix(in srgb, var(--v2-c-weight) 16%, var(--v2-paper))",
                            ),
                        color: isPr
                          ? "var(--v2-c-pr)"
                          : "var(--v2-c-weight)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <span
                        className="material-symbols-outlined"
                        style={{
                          fontSize: "var(--v2-t-h2)",
                          fontVariationSettings:
                            "'FILL' 1, 'wght' 500",
                        }}
                        aria-hidden
                      >
                        {isPr ? "workspace_premium" : "fitness_center"}
                      </span>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        className="v2-body"
                        style={{
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {s.exerciseName}
                      </div>
                      <div
                        className="v2-mono-label"
                        style={{
                          color: "var(--v2-ink-3)",
                          marginTop: 2,
                        }}
                      >
                        {locale === "ko" ? "추정 1RM" : "e1RM"} {s.bestE1rm.toFixed(1)} kg
                        {s.improvement > 0
                          ? ` · +${s.improvement.toFixed(1)}`
                          : ""}
                      </div>
                    </div>
                  </div>
                </V2Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ─────────────────────────── Deck container ─────────────────────── */

const DECKS: { key: string; icon: string; label: string; labelEn: string }[] = [
  { key: "today", icon: "home", label: "오늘", labelEn: "Today" },
  { key: "stats", icon: "bar_chart", label: "통계", labelEn: "Stats" },
];

/* ─────────────────────────── Public API ─────────────────────────── */

export function V2HomeDashboard({ data }: { data: HomeData }) {
  const { copy, locale } = useLocale();
  const searchParams = useSearchParams();
  const requestedDeck = searchParams.get("deck");
  const [deck, setDeck] = useState(0);

  const handleSetDeck = useCallback(
    (i: number) => {
      setDeck(i);
    },
    [],
  );

  useEffect(() => {
    if (!requestedDeck) return;
    const normalized = requestedDeck === "progress" ? "stats" : requestedDeck;
    const nextDeck = DECKS.findIndex((d) => d.key === normalized);
    if (nextDeck >= 0) setDeck(nextDeck);
  }, [requestedDeck]);

  const hasPlan = data.planOverview.totalPlans > 0;
  const isComplete = isHomeWorkoutComplete(data.today);

  const bottomDockTabs = useMemo(
    () => ({
      id: "home-decks",
      items: DECKS.map((d, i) => ({
        key: `home-${d.key}`,
        icon: d.icon,
        label: locale === "ko" ? d.label : d.labelEn,
        onClick: () => handleSetDeck(i),
        active: i === deck,
      })),
    }),
    [deck, handleSetDeck, locale],
  );

  useV2BottomDockTabs(bottomDockTabs);

  return (
    <div style={{ width: "100%" }}>
      {deck === 0 && (
        <>
          <PendingWorkoutDrafts />
          <TodayDeck
            today={data.today}
            weekly={data.weeklySummary}
            strength={data.strengthProgress}
            copy={copy}
            locale={locale}
            isComplete={isComplete}
            hasPlan={hasPlan}
            ref5Status={data.ref5Status}
          />
          <HomeGoalSection data={data} />
        </>
      )}
      {deck === 1 && <StatsContainer />}
    </div>
  );
}
