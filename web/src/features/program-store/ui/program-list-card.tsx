"use client";

import {
  V2Chip,
  V2PrimaryBtn,
  V2SecondaryBtn,
} from "@/components/v2/primitives";
import { V2Icon } from "@/components/v2/primitives/v2-icon";
import { formatProgramDisplayName } from "@/features/program-store/model/view";
import {
  deriveProgramFacets,
  programFacetValueLabel,
} from "@workout/core/program-store/facets";
import {
  getProgramDetailInfo,
  type ProgramListItem,
} from "@workout/core/program-store/model";

function programCardBadge(item: ProgramListItem, locale: "ko" | "en") {
  const tags = (item.template.tags ?? []).map((tag) => tag.toLowerCase());
  const isBeginnerProgram = tags.some((tag) =>
    ["novice", "beginner", "입문", "초보"].includes(tag),
  );

  if (item.source === "CUSTOM") {
    return {
      label: locale === "ko" ? "커스텀" : "Custom",
      color: "var(--v2-c-info)",
    };
  }

  if (isBeginnerProgram) {
    return {
      label: locale === "ko" ? "입문 추천" : "Beginner Pick",
      color: "var(--v2-c-success)",
    };
  }

  return {
    label: locale === "ko" ? "공식" : "Official",
    color: "var(--v2-accent)",
  };
}

type ProgramListCardProps = {
  item: ProgramListItem;
  locale: "ko" | "en";
  /** Card body — opens the program detail. */
  onOpenDetail: () => void;
  /** Trailing button — runs the labelled action directly (start / edit). */
  onPrimaryAction: () => void;
};

export function ProgramListCard({
  item,
  locale,
  onOpenDetail,
  onPrimaryAction,
}: ProgramListCardProps) {
  const info = getProgramDetailInfo(item.template, locale);
  // The card used to chip the first two raw tags, which is "strength barbell"
  // for nearly every seeded program — identical on every card, untranslated, and
  // pushing the tags that actually distinguish a program (linear, block,
  // adaptive) past the two-chip cut. Only the progression style earns a chip
  // now; a program without one simply shows none.
  const styleLabels = deriveProgramFacets(item.template).style.map((value) =>
    programFacetValueLabel("style", value, locale),
  );
  const isMarket = item.source === "MARKET";
  const badge = programCardBadge(item, locale);

  const difficultyStat = info.stats.find((stat) => stat.key === "difficulty");
  const frequencyStat = info.stats.find((stat) => stat.key === "frequency");
  const cycleStat = info.stats.find((stat) => stat.key === "cycle");
  const splitStat = info.stats.find((stat) => stat.key === "split");
  const periodStat = info.stats.find((stat) => stat.key === "duration");

  const levelLabel =
    difficultyStat?.value ?? (locale === "ko" ? "일반" : "Standard");
  const frequencyLabel = frequencyStat?.value ?? splitStat?.value ?? null;
  const durationLabel = cycleStat?.value ?? periodStat?.value ?? null;

  const intensityMap: Record<string, number> = {
    Beginner: 2,
    Intermediate: 3,
    Advanced: 4,
    Standard: 3,
    초급: 2,
    중급: 3,
    고급: 4,
    일반: 3,
  };
  const intensityFill = intensityMap[levelLabel] ?? 3;

  const metaItems = [
    durationLabel
      ? {
          icon: "calendar_today",
          label: locale === "ko" ? "기간" : "Duration",
          value: durationLabel,
        }
      : null,
    frequencyLabel
      ? {
          icon: "event_repeat",
          label: locale === "ko" ? "빈도" : "Frequency",
          value: frequencyLabel,
        }
      : null,
    {
      icon: "leaderboard",
      label: locale === "ko" ? "난이도" : "Difficulty",
      value: levelLabel,
    },
  ].filter(
    (meta): meta is { icon: string; label: string; value: string } =>
      meta !== null,
  );

  return (
    // Stretched-link card: the title is the real control for the detail view and
    // its ::after overlay covers the card, so a press anywhere on the body opens
    // the detail while the trailing button keeps its own action. Making the
    // <article> itself the button would nest an interactive child inside a button
    // and add a duplicate tab stop.
    <article
      aria-label={item.name}
      className="program-list-card"
      style={{
        background: "var(--v2-glass-card, var(--v2-paper))",
        borderRadius: "var(--v2-r-3)",
        padding: "var(--v2-s-4)",
        marginBottom: "var(--v2-s-3)",
        boxShadow: "var(--v2-glass-card-shadow, var(--v2-elev-1))",
        contentVisibility: "auto",
        containIntrinsicSize: "0 230px",
        cursor: "pointer",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: "var(--v2-s-2)",
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <span
            className="v2-mono-label"
            style={{
              fontSize: "var(--v2-t-eyebrow)",
              letterSpacing: "var(--v2-caps-tracking, 0.1em)",
              padding: "2px var(--v2-s-2)",
              borderRadius: "var(--v2-r-0)",
              display: "inline-block",
              textTransform: "var(--v2-caps, uppercase)",
              color: badge.color,
              background: `color-mix(in srgb, ${badge.color} 15%, transparent)`,
              boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${badge.color} 20%, transparent)`,
            }}
          >
            {badge.label}
          </span>
          <h2
            className="v2-h2"
            style={{
              fontSize: "var(--v2-t-20)",
              margin: "var(--v2-s-1) 0 2px",
              lineHeight: 1.2,
            }}
          >
            <button
              type="button"
              className="program-card-title-btn"
              onClick={onOpenDetail}
            >
              {formatProgramDisplayName(item.name)}
            </button>
          </h2>
          {item.subtitle ? (
            <p
              className="v2-small"
              style={{ color: "var(--v2-ink-2)", margin: 0 }}
            >
              {item.subtitle}
            </p>
          ) : null}
        </div>
        {styleLabels.length > 0 ? (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "var(--v2-s-1)",
              justifyContent: "flex-end",
              flexShrink: 0,
              marginLeft: "var(--v2-s-2)",
            }}
          >
            {styleLabels.map((label) => (
              <V2Chip key={label} tone="weight">
                {label}
              </V2Chip>
            ))}
          </div>
        ) : null}
      </div>

      {item.description ? (
        <p
          className="v2-small"
          style={{
            color: "var(--v2-ink-2)",
            margin: "0 0 var(--v2-s-2)",
            lineHeight: 1.5,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {item.description}
        </p>
      ) : null}

      {metaItems.length > 0 ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--v2-s-4)",
            marginBottom: "var(--v2-s-4)",
            background: "var(--v2-glass-inset, var(--v2-paper-2))",
            padding: "var(--v2-s-2) var(--v2-s-4)",
            borderRadius: "var(--v2-r-2)",
          }}
        >
          {metaItems.map((meta) => (
            <div
              key={meta.label}
              style={{ display: "flex", flexDirection: "column", gap: 2 }}
            >
              <span className="v2-eyebrow" style={{ color: "var(--v2-ink-2)" }}>
                {meta.label}
              </span>
              <span
                className="v2-small"
                style={{
                  color: "var(--v2-ink)",
                  display: "flex",
                  alignItems: "center",
                  gap: "var(--v2-s-1)",
                }}
              >
                <V2Icon
                  name={meta.icon}
                  style={{ fontSize: "var(--v2-t-14)" }}
                />
                {meta.value}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--v2-s-2)",
        }}
      >
        <div style={{ flex: 1 }}>
          <span
            className="v2-eyebrow"
            style={{ display: "block", marginBottom: "var(--v2-s-1)" }}
          >
            {locale === "ko" ? "강도" : "Intensity"}
          </span>
          <div style={{ display: "flex", gap: "var(--v2-s-1)" }}>
            {[1, 2, 3, 4, 5].map((index) => (
              <div
                key={index}
                style={{
                  height: 6,
                  flex: 1,
                  borderRadius: "var(--v2-r-pill)",
                  background:
                    index <= intensityFill
                      ? "var(--v2-accent)"
                      : "var(--v2-glass-track, var(--v2-paper-4))",
                }}
              />
            ))}
          </div>
        </div>
        <span
          className="program-card-action"
          onClick={(event) => event.stopPropagation()}
          style={{ flexShrink: 0 }}
        >
          {isMarket ? (
            <V2PrimaryBtn
              onClick={onPrimaryAction}
              style={{
                padding: "var(--v2-s-3) var(--v2-s-5)",
                minHeight: "var(--v2-s-8)",
                fontSize: "var(--v2-t-small)",
              }}
            >
              {locale === "ko" ? "시작하기" : "Start"}
            </V2PrimaryBtn>
          ) : (
            <V2SecondaryBtn
              onClick={onPrimaryAction}
              style={{
                padding: "var(--v2-s-3) var(--v2-s-5)",
                minHeight: "var(--v2-s-8)",
                fontSize: "var(--v2-t-small)",
              }}
            >
              {locale === "ko" ? "편집" : "Edit"}
            </V2SecondaryBtn>
          )}
        </span>
      </div>
    </article>
  );
}
