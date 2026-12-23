"use client";

import { isWorkoutSetCompleted } from "@/lib/workout-record/entry-state";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useAtomValue } from "jotai";
import { useLocale } from "@/components/locale-provider";
import {
  V2Card,
  V2Chip,
  V2Hairline,
  V2Textarea,
} from "@/components/v2/primitives";
import {
  PerformedHistoryInline,
  PrescriptionInline,
} from "@/lib/workout-notation";
import {
  makeExerciseCardAtom,
  recentLogItemsAtom,
  workoutPreferencesAtom,
} from "@/features/workout-log/store/workout-log-atoms";
import {
  isBodyweightExerciseName,
  resolveLoggedTotalLoadKg,
} from "@workout/core/bodyweight-load";
import type { ExerciseRowAction } from "@/features/workout-log/model/editor-actions";
import { formatDateFriendly } from "@/lib/workout-record/last-session-summary";
import { supportsPlateBreakdown } from "@workout/core/exercise/catalog";
import { useSetRowFocusChain } from "@/features/workout-log/model/use-set-row-focus-chain";
import { useStartRestTimer } from "@/features/workout-log/model/use-rest-timer";
import { PlateBreakdownSheet } from "@/features/workout-log/ui/plate-breakdown-sheet";
import { SET_ROW_GRID } from "@/features/workout-log/ui/set-row-grid";
import { WorkoutSetRow } from "@/features/workout-log/ui/workout-set-row";
import { OapRungDiagram } from "@/features/workout-log/ui/oap-rung-diagram";
import { AppSelect } from "@/components/ui/form-controls";
import type { Ref5TerminationReason } from "@/entities/workout-record";
import {
  deriveRef5ExerciseOutcomeView,
  resolveRef5OapDisplay,
  resolveRef5PullDisplayLoad,
} from "@/lib/workout-record/ref5-outcome";
import { v2TintedGlass } from "@/components/v2/primitives/glass-surface";

type Props = {
  exerciseId: string;
  onExerciseAction: (exerciseId: string, action: ExerciseRowAction) => void;
};

// texas 주간(v2) 요일 역할 라벨. 처방이 흘린 exercise.texasRole을 배지로 표시한다.
const TEXAS_ROLE_LABEL: Record<string, { ko: string; en: string }> = {
  volume: { ko: "볼륨일", en: "Volume" },
  recovery: { ko: "회복일", en: "Recovery" },
  intensity: { ko: "강도일", en: "Intensity" },
};

export function WorkoutExerciseCard({ exerciseId, onExerciseAction }: Props) {
  const { locale, copy } = useLocale();
  const startRestTimer = useStartRestTimer();
  const [plateSheetOpen, setPlateSheetOpen] = useState(false);
  const exerciseCardAtom = useMemo(
    () => makeExerciseCardAtom(exerciseId),
    [exerciseId],
  );
  const exerciseCard = useAtomValue(exerciseCardAtom);
  const recentLogItems = useAtomValue(recentLogItemsAtom);
  const workoutPreferences = useAtomValue(workoutPreferencesAtom);
  const intensityMode = workoutPreferences.intensityInput;
  const focusChain = useSetRowFocusChain();
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    focusChain.registerCard(exerciseId, cardRef.current);
    return () => focusChain.unregisterCard(exerciseId);
  }, [exerciseId, focusChain]);

  const [memoVisibleManual, setMemoVisibleManual] = useState<boolean | null>(
    null,
  );

  if (!exerciseCard) return null;
  const { exercise } = exerciseCard;
  if (exercise.deleted) return null;

  const dispatchAction = (action: ExerciseRowAction) =>
    onExerciseAction(exerciseId, action);
  // 바벨 종목에서만 노출한다. 자중·덤벨·케이블·머신은 원판 분해가 무의미하고,
  // 카탈로그 밖 사용자 운동은 바벨일 수 있으므로 노출 쪽으로 처리한다.
  const showPlateBreakdown = supportsPlateBreakdown(exercise.exerciseName);
  const handleSetCompleted = (setIndex: number, fromEntry = false) =>
    startRestTimer({
      exerciseId: exercise.exerciseId ?? exerciseId,
      exerciseName: exercise.exerciseName,
      setIndex,
      // 프로그램 처방이 있으면 사용자 설정보다 우선한다.
      prescribedSeconds: exercise.plannedSetMeta?.restSecondsPerSet?.[setIndex] ?? null,
      fromEntry,
    });
  const handleSetRepsEntered = (setIndex: number) => handleSetCompleted(setIndex, true);
  const ref5Outcome = deriveRef5ExerciseOutcomeView(
    exercise,
    exerciseCard.programEntryState,
  );
  const ref5PullLoad = resolveRef5PullDisplayLoad(exercise);
  const ref5Oap = resolveRef5OapDisplay(exercise);

  const isUser = exercise.source === "USER";
  const totalSets = exercise.set.repsPerSet.length;
  const isProgramAuto =
    exercise.source === "PROGRAM" && exercise.badge !== "CUSTOM";
  const plannedSetCount = isProgramAuto
    ? (exercise.plannedSetMeta?.repsPerSet.length ?? 0)
    : 0;
  const hasAmrapSet = exercise.plannedSetMeta?.amrapPerSet.some(Boolean) === true;
  const minSetCount = Math.max(1, plannedSetCount);
  const canRemoveSet = totalSets > minSetCount;

  const targetName = exercise.exerciseName.trim().toLowerCase();
  let previousSession: {
    performedAt: string;
    sets: { weightKg: number; reps: number; isAmrap: boolean }[];
  } | null = null;
  if (targetName) {
    for (const log of recentLogItems) {
      const matched = log.sets.filter(
        (s) => s.exerciseName.trim().toLowerCase() === targetName,
      );
      const usableSets = matched
        .map((s) => ({
          // 맨몸 운동은 저장된 추가중량 대신 총부하(체중+추가)로 환산해 표시한다.
          weightKg:
            resolveLoggedTotalLoadKg({
              exerciseName: exercise.exerciseName,
              weightKg: s.weightKg,
              meta: s.meta as Record<string, unknown> | null | undefined,
            }) ??
            s.weightKg ??
            0,
          reps: s.reps ?? 0,
          isAmrap: (s.meta as { amrap?: unknown })?.amrap === true,
        }))
        .filter((s) => s.reps > 0);
      if (usableSets.length > 0) {
        previousSession = { performedAt: log.performedAt, sets: usableSets };
        break;
      }
    }
  }

  let recommendedWeightKg: number | null = null;
  if (
    typeof exercise.prescribedWeightKg === "number" &&
    exercise.prescribedWeightKg > 0
  ) {
    recommendedWeightKg = exercise.prescribedWeightKg;
  } else {
    const targetArr = exercise.plannedSetMeta?.targetWeightKgPerSet;
    if (targetArr) {
      for (const t of targetArr) {
        if (typeof t === "number" && t > 0) {
          recommendedWeightKg = t;
          break;
        }
      }
    }
  }

  let filledSets = 0;
  if (exercise.source === "PROGRAM") {
    // 하단 진행률(completedSetsCountAtom)과 같은 판정을 쓴다 — 프로그램 처방은 직접 친
    // 0회도 수행 기록이다. 카드만 0을 빼서 "0/3"과 "1/9"가 어긋났다(2026-12-23 검수).
    const inputs = exerciseCard.programEntryState?.repsInputs ?? [];
    for (let i = 0; i < totalSets; i++) {
      if (
        isWorkoutSetCompleted({
          source: exercise.source,
          isRef5: Boolean(exercise.ref5),
          isProgramPrescription: Boolean(exercise.plannedSetMeta),
          repsInput: inputs[i] ?? "",
          recordedReps: exercise.set.repsPerSet[i],
        })
      ) {
        filledSets++;
      }
    }
  } else {
    filledSets = exercise.ref5
      ? exercise.set.repsPerSet.length
      : exercise.set.repsPerSet.filter((r) => r > 0).length;
  }
  const cardComplete =
    totalSets > 0 &&
    filledSets >= totalSets &&
    (!exercise.ref5 || Boolean(exercise.ref5.terminationReason));

  // 처방 요약("3 × 5+")은 입력에 따라 바뀌면 안 된다 — 프로그램 처방은 입력 상태에 고정된
  // 목표 반복을 쓴다(set.repsPerSet은 입력한 실제 반복으로 덮인다).
  const prescriptionReps = exercise.ref5
    ? (exercise.plannedSetMeta?.repsPerSet ?? exercise.set.repsPerSet)
    : exercise.source === "PROGRAM"
      ? (exerciseCard.programEntryState?.plannedRepsPerSet ?? exercise.set.repsPerSet)
      : exercise.set.repsPerSet;
  const allSame =
    prescriptionReps.length > 0 &&
    prescriptionReps.every((r) => r === prescriptionReps[0]);
  const setsLabel = locale === "ko" ? "세트" : "sets";
  const firstReps = prescriptionReps[0] ?? 0;
  const planUniform = allSame && firstReps > 0;
  const firstPercent = exercise.plannedSetMeta?.percentPerSet?.[0];
  const weightPerSet = exercise.set.weightKgPerSet ?? [];
  const firstWeight = weightPerSet[0] ?? 0;
  // 무게가 세트마다 다르면(예: 5/3/1 램핑) 처방 칩에 단일 무게를 보여주지 않는다.
  const weightUniform =
    weightPerSet.length > 0 && weightPerSet.every((w) => w === firstWeight);

  // 처방 강도 표기. 맨몸 운동(풀업/친업 등)은 권장 총부하(TM×%)를 총무게 기준으로
  // 보여주고 추가중량(총무게-체중)을 병기한다. 그 외에는 단일 무게 또는 percent.
  const isBodyweight = isBodyweightExerciseName(exercise.exerciseName);
  const bodyweightKg = workoutPreferences.bodyweightKg;
  let presWeightKg: number | undefined;
  let presWeightSuffix: string | undefined;
  let presPercent: number | undefined;
  let presIntensityLabel: string | undefined;
  if (ref5Oap) {
    // 스킬 슬롯은 무게가 없다 — 단이 강도 좌표다(§7.5.2). 무게 자리에 0을 찍는 대신
    // 팔과 단을 보여준다. 그러지 않으면 좌/우가 "0 kg" 두 줄로만 보인다.
    const armLabel =
      locale === "ko"
        ? ref5Oap.arm === "left"
          ? "좌"
          : "우"
        : ref5Oap.arm === "left"
          ? "L"
          : "R";
    const rungLabel =
      locale === "ko"
        ? `${ref5Oap.rung}단 ${ref5Oap.rungNameKo}`
        : `rung ${ref5Oap.rung} ${ref5Oap.rungName}`;
    const kindLabel =
      ref5Oap.kind === "NEGATIVE"
        ? locale === "ko"
          ? " · 네거티브"
          : " · negative"
        : ref5Oap.kind === "FREE"
          ? locale === "ko"
            ? " · 프리"
            : " · free"
          : "";
    presIntensityLabel = `${armLabel} · ${rungLabel}${kindLabel}`;
  } else if (exercise.ref5 && weightUniform) {
    presWeightKg = firstWeight;
    if (isBodyweight) {
      presWeightSuffix = ref5PullLoad
        ? locale === "ko"
          ? `(추가중량 · 총 ${ref5PullLoad.actualTotalKg}kg)`
          : `(added · ${ref5PullLoad.actualTotalKg}kg total)`
        : locale === "ko"
          ? "(추가중량)"
          : "(added)";
    }
  } else if (
    isBodyweight &&
    typeof recommendedWeightKg === "number" &&
    recommendedWeightKg > 0 &&
    typeof bodyweightKg === "number" &&
    bodyweightKg > 0
  ) {
    // 권장 총부하(TM×%)에서 추가중량 = max(0, 총부하 - 체중).
    // 총부하가 체중보다 가벼우면(밴드 보조 영역, 추후 과제) 추가중량을 0으로 보고
    // 체중만 표기한다. 실제 권장값 적용(APPLY_TARGET_WEIGHTS)도 음수 추가중량을
    // 0으로 클램프하므로, 유효 총무게 = 체중 + 추가중량으로 환산해 표기한다.
    const added = Math.max(
      0,
      Math.round((recommendedWeightKg - bodyweightKg) * 10) / 10,
    );
    presWeightKg = Math.round((bodyweightKg + added) * 10) / 10;
    presWeightSuffix =
      added > 0 ? `(+${added})` : locale === "ko" ? "(체중)" : "(BW)";
  } else if (weightUniform && firstWeight > 0) {
    presWeightKg = firstWeight;
  } else if (typeof firstPercent === "number" && firstPercent > 0) {
    // percentPerSet은 0-1 비율로 저장된다(0.7 = 70%). 표기 시 100을 곱한다.
    presPercent = Math.round(firstPercent * 100);
  }
  const planAmrapPerSet = exercise.plannedSetMeta?.amrapPerSet;
  const lastSetAmrap = planAmrapPerSet?.at(-1) === true;
  const planRpePerSet = exercise.plannedSetMeta?.rpePerSet;
  const firstPlanRpe = planRpePerSet?.[0];
  const planRpeUniform =
    typeof firstPlanRpe === "number" &&
    firstPlanRpe > 0 &&
    planRpePerSet?.every((r) => r === firstPlanRpe) === true;

  const memoValue =
    exercise.source === "PROGRAM"
      ? (exerciseCard.programEntryState?.memoInput ?? "")
      : (exercise.note?.memo ?? "");

  const memoVisible =
    memoVisibleManual ?? !!(memoValue && memoValue.trim().length > 0);

  const handleApplyRecommendedWeight = () => {
    if (recommendedWeightKg == null) return;
    dispatchAction({ type: "APPLY_TARGET_WEIGHTS" });
  };

  const handleAddSet = () => {
    dispatchAction({ type: "ADD_SET" });
  };

  const handleRemoveLastSet = () => {
    if (totalSets <= minSetCount) return;
    dispatchAction({ type: "REMOVE_SET", index: totalSets - 1 });
  };

  const handleDelete = () => {
    dispatchAction({ type: "DELETE" });
  };

  const handleMemoChange = (value: string) => {
    dispatchAction({ type: "CHANGE_MEMO", value });
  };

  const toggleMemo = () => {
    setMemoVisibleManual((prev) => {
      const current = prev ?? !!(memoValue && memoValue.trim().length > 0);
      return !current;
    });
  };

  return (
    <V2Card
      tone="paper"
      surface="list"
      padding="var(--v2-s-4)"
      style={{
        scrollMarginTop: "var(--v2-s-4)",
        scrollMarginBottom: "var(--v2-s-9)",
      }}
    >
      <article
        ref={cardRef}
        aria-label={exercise.exerciseName}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--v2-s-3)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--v2-s-2)",
          }}
        >
          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              // 이름이 길면 배지가 아래 줄로 내려간다. 종목 이름은 줄이지 않는다.
              flexWrap: "wrap",
              alignItems: "center",
              gap: "var(--v2-s-1) var(--v2-s-2)",
            }}
          >
            <span className="v2-h3" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
              {exercise.exerciseName}
            </span>
            {isUser ? (
              <V2Chip tone="neutral">USER</V2Chip>
            ) : exercise.badge === "CUSTOM" ? (
              <V2Chip tone="accent" icon="tune">
                {locale === "ko" ? "수동" : "CUSTOM"}
              </V2Chip>
            ) : null}
            {hasAmrapSet ? <V2Chip tone="accent">AMRAP</V2Chip> : null}
            {/* gzclp 정석(v2): 슬롯 계층(T1/T2/T3)과 현재 강등 단계. stage>0이면 무게를 유지한 채
                rep 스킴이 하향(5×3→6×2→10×1)됐음을 알려, 유저가 세트 변화를 납득하게 한다. */}
            {exercise.tier ? (
              <V2Chip tone="neutral">{exercise.tier}</V2Chip>
            ) : null}
            {typeof exercise.stage === "number" && exercise.stage > 0 ? (
              <V2Chip tone="warning" icon="trending_down">
                {locale === "ko" ? `강등 ${exercise.stage}` : `Stage ${exercise.stage}`}
              </V2Chip>
            ) : null}
            {/* texas 주간(v2): 요일 역할 배지. 강도일은 PR 시도일이라 강조(accent), 볼륨·회복일은 neutral. */}
            {exercise.texasRole && TEXAS_ROLE_LABEL[exercise.texasRole] ? (
              <V2Chip tone={exercise.texasRole === "intensity" ? "accent" : "neutral"}>
                {TEXAS_ROLE_LABEL[exercise.texasRole][locale]}
              </V2Chip>
            ) : null}
            {ref5Outcome?.status === "classified" ? (
              <V2Chip
                tone={
                  ref5Outcome.value.outcome === "PASS"
                    ? "success"
                    : ref5Outcome.value.outcome === "HOLD"
                      ? "warning"
                      : ref5Outcome.value.outcome === "FAIL"
                        ? "danger"
                        : "neutral"
                }
              >
                {ref5Outcome.value.outcome}
              </V2Chip>
            ) : ref5Outcome?.status === "invalid-input" ? (
              <V2Chip tone="danger">CHECK</V2Chip>
            ) : null}
          </div>
          {/* 완료 배지는 의미색 유리 위 본문색 숫자 + 초록 체크(상태색은 아이콘이 맡는다).
              미완료는 카드 안 보조 버튼 막이라 ink-3이 4.5:1 아래인 테마가 있어 ink-2를 쓴다. */}
          <span
            className="v2-mono-label"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "var(--v2-s-1)",
              padding: "var(--v2-s-1) var(--v2-s-2)",
              borderRadius: "var(--v2-r-pill)",
              background: cardComplete
                ? v2TintedGlass(
                    "var(--v2-c-success)",
                    "color-mix(in srgb, var(--v2-c-success) 18%, var(--v2-paper))",
                  )
                : "var(--v2-glass-btn, var(--v2-paper-2))",
              color: cardComplete ? "var(--v2-ink)" : "var(--v2-ink-2)",
              minWidth: "var(--v2-s-7)",
              textAlign: "center",
            }}
          >
            {cardComplete ? (
              <span
                className="material-symbols-outlined"
                aria-hidden
                style={{ fontSize: "var(--v2-t-small)", color: "var(--v2-c-success)" }}
              >
                check
              </span>
            ) : null}
            {filledSets}/{totalSets}
          </span>
        </div>

        {/* 처방 + 권장 무게 적용. 무게·횟수는 처방에만 표시하고 버튼은 액션 라벨로
            축약해 중복을 없앤다. 좁은 화면에서는 버튼이 다음 줄로 wrap되어 잘리지 않는다. */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "var(--v2-s-2)",
            minWidth: 0,
          }}
        >
          {planUniform ? (
            <PrescriptionInline
              sets={totalSets}
              reps={firstReps}
              weightKg={presWeightKg}
              weightSuffix={presWeightSuffix}
              percent={presPercent}
              intensityLabel={presIntensityLabel}
              rpe={planRpeUniform ? firstPlanRpe : undefined}
              lastSetAmrap={lastSetAmrap}
            />
          ) : (
            <span
              className="v2-mono-label"
              style={{ color: "var(--v2-ink-3)" }}
            >
              {totalSets} {setsLabel}
            </span>
          )}
          <div style={{ display: "flex", gap: "var(--v2-s-2)", marginLeft: "auto" }}>
            {recommendedWeightKg != null && !exercise.ref5 && (
              <ChipButton
                onClick={handleApplyRecommendedWeight}
                icon="restart_alt"
                tone="accent"
                size="sm"
              >
                {locale === "ko" ? "권장값" : "Target"}
              </ChipButton>
            )}
            {showPlateBreakdown && (
              <ChipButton
                onClick={() => setPlateSheetOpen(true)}
                icon="fitness_center"
                size="sm"
              >
                {locale === "ko" ? "원판" : "Plates"}
              </ChipButton>
            )}
          </div>
        </div>

        {/* 사다리 처방에만 보조손 위치를 그린다. 네거티브·프리는 단 위치로 수행하지 않는다. */}
        {ref5Oap?.kind === "LADDER" && (
          <OapRungDiagram
            rung={ref5Oap.rung}
            rungName={ref5Oap.rungName}
            rungNameKo={ref5Oap.rungNameKo}
          />
        )}

        {previousSession && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--v2-s-2)",
              overflow: "hidden",
            }}
          >
            <span
              className="material-symbols-outlined"
              style={{
                fontSize: "var(--v2-t-14)",
                color: "var(--v2-ink-3)",
              }}
              aria-hidden
            >
              history
            </span>
            <span
              className="v2-mono-label"
              style={{
                color: "var(--v2-ink-3)",
                flexShrink: 0,
              }}
            >
              {locale === "ko" ? "지난" : "PREV"}{" "}
              {formatDateFriendly(previousSession.performedAt, locale)}
            </span>
            <PerformedHistoryInline
              sets={previousSession.sets}
              load={{
                exerciseName: exercise.exerciseName,
                bodyweightKg,
                locale,
              }}
              chipStyle={{
                padding: "var(--v2-s-1) var(--v2-s-2)",
                borderRadius: "var(--v2-r-0)",
                background: "var(--v2-glass-btn, var(--v2-paper-2))",
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
              compactWrapperStyle={{ marginRight: "auto" }}
              containerStyle={{ flex: 1, minWidth: 0 }}
            />
          </div>
        )}

        <V2Hairline />

        {exercise.ref5 ? (
          <AppSelect
            label={locale === "ko" ? "종료 사유" : "Termination reason"}
            chrome="row"
            value={exercise.ref5.terminationReason ?? ""}
            onChange={(event) =>
              dispatchAction({
                type: "CHANGE_REF5_TERMINATION_REASON",
                value: event.target.value as Ref5TerminationReason,
              })
            }
            aria-label={locale === "ko" ? "REF5 종료 사유" : "REF5 termination reason"}
          >
            <option value="" disabled>
              {locale === "ko" ? "선택" : "Select"}
            </option>
            <option value="NORMAL">NORMAL</option>
            <option value="CLEAR_SLOWDOWN">
              {locale === "ko" ? "뚜렷한 감속" : "CLEAR SLOWDOWN"}
            </option>
            <option value="FORCE_OR_TECHNIQUE">
              {locale === "ko" ? "힘 부족/기술 붕괴" : "FORCE / TECHNIQUE"}
            </option>
            <option value="SAFETY">{locale === "ko" ? "안전" : "SAFETY"}</option>
            <option value="EXTERNAL">{locale === "ko" ? "외부 사유" : "EXTERNAL"}</option>
          </AppSelect>
        ) : null}

        <div
          className="v2-mono-label"
          style={{
            display: "grid",
            gridTemplateColumns: SET_ROW_GRID,
            gap: "var(--v2-s-2)",
            padding: "0 var(--v2-s-2)",
            color: "var(--v2-ink-3)",
          }}
        >
          <span style={{ textAlign: "center" }}>#</span>
          <span
            style={{ textAlign: "center", color: "var(--v2-c-weight)" }}
          >
            {locale === "ko" ? "중량 kg" : "WT kg"}
          </span>
          <span style={{ textAlign: "center", color: "var(--v2-c-reps)" }}>
            {locale === "ko" ? "반복" : "REPS"}
          </span>
          <span style={{ textAlign: "center", color: "var(--v2-c-warning)" }}>
            {intensityMode === "RIR"
              ? copy.workoutLog.intensity.rirHeader
              : copy.workoutLog.intensity.rpeHeader}
          </span>
          <span style={{ textAlign: "center" }}>✓</span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--v2-s-1)",
          }}
        >
          {Array.from({ length: totalSets }).map((_, i) => (
            <WorkoutSetRow
              key={i}
              exercise={exercise}
              setIndex={i}
              onExerciseAction={dispatchAction}
              previousReps={previousSession?.sets[i]?.reps ?? null}
              onSetCompleted={handleSetCompleted}
              onSetRepsEntered={handleSetRepsEntered}
            />
          ))}
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "nowrap",
            gap: "var(--v2-s-1)",
          }}
        >
          <ChipButton
            onClick={toggleMemo}
            icon="edit_note"
            style={{ flex: 1, justifyContent: "center", minWidth: 0 }}
          >
            {locale === "ko" ? "메모" : "Memo"}
          </ChipButton>
          {!exercise.ref5 ? (
            <>
              <ChipButton
                onClick={handleAddSet}
                icon="add"
                style={{ flex: 1, justifyContent: "center", minWidth: 0 }}
              >
                {locale === "ko" ? "세트 추가" : "Add set"}
              </ChipButton>
              <ChipButton
                onClick={handleRemoveLastSet}
                icon="remove"
                disabled={!canRemoveSet}
                style={{ flex: 1, justifyContent: "center", minWidth: 0 }}
              >
                {locale === "ko" ? "세트 삭제" : "Remove set"}
              </ChipButton>
            </>
          ) : null}
          {!exercise.ref5 && !isProgramAuto && (
            <ChipButton
              onClick={handleDelete}
              icon="delete"
              tone="danger"
              style={{ flex: 1, justifyContent: "center", minWidth: 0 }}
            >
              {locale === "ko" ? "운동 삭제" : "Delete"}
            </ChipButton>
          )}
        </div>

        {memoVisible && (
          <V2Textarea
            size="sm"
            value={memoValue}
            onChange={(e) => handleMemoChange(e.target.value)}
            placeholder={locale === "ko" ? "메모" : "Memo"}
            rows={2}
            style={{ resize: "none" }}
          />
        )}
      </article>
      {showPlateBreakdown ? (
        <PlateBreakdownSheet
          open={plateSheetOpen}
          onClose={() => setPlateSheetOpen(false)}
          exercise={exercise}
        />
      ) : null}
    </V2Card>
  );
}

function ChipButton({
  onClick,
  icon,
  children,
  disabled,
  tone,
  size = "md",
  style,
}: {
  onClick: () => void;
  icon?: string;
  children: ReactNode;
  disabled?: boolean;
  tone?: "danger" | "accent";
  size?: "sm" | "md";
  style?: CSSProperties;
}) {
  const compact = size === "sm";
  const fg =
    tone === "danger"
      ? "var(--v2-c-danger)"
      : tone === "accent"
        ? "var(--v2-accent-ink)"
        : compact
          ? "var(--v2-ink)"
          : "var(--v2-ink-2)";
  // 유리 화면: 보조 칩은 카드 안 버튼 막, 강조 칩은 입력 칸 막 위에 강조색을 옅게 깐다.
  // 카드 아래쪽 동작(메모·세트 추가 등)은 입력 칸보다 눈에 띄지 않게 바탕 없이 둔다.
  const bg = !compact
    ? "transparent"
    : tone === "accent"
      ? "color-mix(in srgb, var(--v2-accent) var(--v2-glass-wash-tint, 0%), var(--v2-glass-field, var(--v2-accent-weak)))"
      : "var(--v2-glass-btn, var(--v2-paper-2))";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="v2-font-display"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "var(--v2-s-1)",
        padding: compact ? "var(--v2-s-1) var(--v2-s-3)" : "var(--v2-s-1) var(--v2-s-2)",
        borderRadius: compact ? "var(--v2-r-pill)" : "var(--v2-r-2)",
        background: bg,
        color: disabled ? "var(--v2-ink-3)" : fg,
        border: "none",
        cursor: disabled ? "not-allowed" : "pointer",
        minHeight: "var(--v2-touch)",
        fontWeight: 600,
        ...style,
      }}
    >
      {icon && (
        <span
          className="material-symbols-outlined"
          style={{ fontSize: compact ? "var(--v2-t-14)" : "var(--v2-t-16)" }}
          aria-hidden
        >
          {icon}
        </span>
      )}
      <span className="v2-mono-label">{children}</span>
    </button>
  );
}
