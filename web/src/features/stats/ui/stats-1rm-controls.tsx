"use client";

import { memo } from "react";

export const Stats1RMControls = memo(function Stats1RMControls({
  locale,
  selectedExerciseName,
  selectedProgramLabel,
  rangePreset,
  isControlPending,
  onOpenExerciseSheet,
  onOpenProgramSheet,
  onOpenRangeSheet,
  onSelectPreset,
}: {
  locale: "ko" | "en";
  selectedExerciseName: string | null;
  selectedProgramLabel: string;
  rangePreset: 7 | 30 | 90 | 180 | 365 | "CUSTOM";
  isControlPending: boolean;
  onOpenExerciseSheet: () => void;
  onOpenProgramSheet: () => void;
  onOpenRangeSheet: () => void;
  onSelectPreset: (preset: 7 | 30 | 90 | 365) => void;
}) {
  return (
    <>
      <div className="stats-1rm-selectors">
        <button
          type="button"
          onClick={onOpenExerciseSheet}
          className="btn v2-pressable"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
            minWidth: 0,
            minHeight: "var(--v2-touch)",
            padding: "var(--v2-s-3) var(--stats-selector-pad-x, var(--v2-s-4))",
            border: "none",
            borderRadius: "var(--v2-r-1)",
            background: "var(--v2-glass-inset, var(--v2-paper-2))",
            cursor: "pointer",
            textAlign: "left",
            boxShadow: "var(--v2-glass-inset-shadow, var(--v2-elev-1))",
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="v2-eyebrow" style={{ color: "var(--v2-ink-2)", marginBottom: 2 }}>
              {locale === "ko" ? "운동종목" : "Exercise"}
            </div>
            <div
              className="v2-body stats-1rm-selector-value"
              style={{
                fontWeight: 700,
                color: "var(--v2-accent)",
                opacity: isControlPending ? 0.72 : 1,
                // 버튼의 .btn 대문자 변환을 종목명에는 적용하지 않는다("HIGH-BAR BACK SQUAT" 방지).
                textTransform: "none",
                letterSpacing: 0,
              }}
            >
              {selectedExerciseName ?? (locale === "ko" ? "선택" : "Select")}
            </div>
          </div>
          <span
            className="material-symbols-outlined"
            aria-hidden="true"
            style={{ color: "var(--v2-ink-2)", flexShrink: 0, marginLeft: "var(--v2-s-1)", fontSize: "var(--v2-t-18)" }}
          >
            expand_more
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenProgramSheet}
          className="v2-pressable"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
            minWidth: 0,
            minHeight: "var(--v2-touch)",
            padding: "var(--v2-s-3) var(--stats-selector-pad-x, var(--v2-s-4))",
            border: "none",
            borderRadius: "var(--v2-r-1)",
            background: "var(--v2-glass-inset, var(--v2-paper-2))",
            cursor: "pointer",
            textAlign: "left",
            boxShadow: "var(--v2-glass-inset-shadow, var(--v2-elev-1))",
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="v2-eyebrow" style={{ color: "var(--v2-ink-2)", marginBottom: 2 }}>
              {locale === "ko" ? "필터링" : "Filter"}
            </div>
            <div
              className="v2-body stats-1rm-selector-value"
              style={{
                fontWeight: 600,
                color: "var(--v2-ink)",
                opacity: isControlPending ? 0.72 : 1,
              }}
            >
              {selectedProgramLabel}
            </div>
          </div>
          <span
            className="material-symbols-outlined"
            aria-hidden="true"
            style={{ color: "var(--v2-ink-2)", flexShrink: 0, marginLeft: "var(--v2-s-1)", fontSize: "var(--v2-t-18)" }}
          >
            expand_more
          </span>
        </button>
      </div>

      <div style={{ marginTop: "2px" }}>
        <div style={{ background: "var(--v2-glass-inset, var(--v2-paper-2))", borderRadius: "var(--v2-r-1)", padding: "var(--v2-s-1)" }}>
          <div style={{ display: "flex", gap: "2px" }}>
            {(locale === "ko"
              ? [
                  { label: "7일", value: 7 },
                  { label: "1개월", value: 30 },
                  { label: "3개월", value: 90 },
                  { label: "1년", value: 365 },
                ]
              : [
                  { label: "7D", value: 7 },
                  { label: "1M", value: 30 },
                  { label: "3M", value: 90 },
                  { label: "1Y", value: 365 },
                ]
            ).map((option) => {
              const isActive = rangePreset === option.value;
              return (
                <button
                  key={option.label}
                  type="button"
                  className="v2-pressable"
                  onClick={() => onSelectPreset(option.value as 7 | 30 | 90 | 365)}
                  style={{
                    flex: 1,
                    minWidth: "var(--v2-touch)",
                    minHeight: "var(--v2-touch)",
                    padding: "var(--v2-s-1) 0px",
                    border: "none",
                    borderRadius: "var(--v2-r-1)",
                    fontSize: "var(--v2-t-12)",
                    fontWeight: isActive ? 700 : 500,
                    cursor: "pointer",
                    background: isActive ? "var(--v2-glass-selected, var(--v2-paper))" : "transparent",
                    color: isActive ? "var(--v2-ink)" : "var(--v2-ink-2)",
                    boxShadow: isActive ? "inset 0 0 0 1px var(--v2-glass-edge, transparent), var(--v2-elev-1)" : "none",
                    transition: "all 0.15s ease",
                  }}
                >
                  {option.label}
                </button>
              );
            })}
            <button
              type="button"
              className="v2-pressable"
              onClick={onOpenRangeSheet}
              aria-label={locale === "ko" ? "기간 지정" : "Choose date range"}
              style={{
                width: "var(--v2-touch)",
                minWidth: "var(--v2-touch)",
                minHeight: "var(--v2-touch)",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "none",
                borderRadius: "var(--v2-r-1)",
                background: rangePreset === "CUSTOM" ? "var(--v2-glass-selected, var(--v2-paper))" : "transparent",
                color: rangePreset === "CUSTOM" ? "var(--v2-accent)" : "var(--v2-ink-2)",
                cursor: "pointer",
                boxShadow: rangePreset === "CUSTOM" ? "inset 0 0 0 1px var(--v2-glass-edge, transparent), var(--v2-elev-1)" : "none",
                transition: "all 0.15s ease",
              }}
            >
              <span
                className="material-symbols-outlined"
                style={{ fontSize: "var(--v2-t-20)", fontVariationSettings: "'wght' 400", lineHeight: 1 }}
                aria-hidden="true"
              >
                calendar_today
              </span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
});
