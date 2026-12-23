import { mapExerciseNameToTarget } from "../strength-engine/target-mapping";
import { EXERCISE_NAMES } from "../exercise/catalog";
import type { ManualSession, ManualSet, ManualDefinition } from "../program-dsl/schema";
import {
  ASYMPTOTE_HYBRID_TM_PERCENT,
  ASYMPTOTE_SESSIONS,
  ASYMPTOTE_SESSION_LABELS,
} from "./asymptote-blueprint";

export { ASYMPTOTE_HYBRID_TM_PERCENT };
import {
  SLOT_START_PERCENT,
  lookupProgramFamily,
  slotStartPercent,
  usesLinearStartWeight,
  usesPercentDerivedSets,
} from "./program-registry";
import { isCoachProgramDefinition } from "../program-engine/coach-prescription";
import {
  tacticalBarbellCluster,
  tacticalBarbellSessionKeys,
} from "./tactical-barbell-blueprint";

export type ProgramTemplate = {
  id: string;
  slug: string;
  name: string;
  type: "LOGIC" | "MANUAL";
  visibility: "PUBLIC" | "PRIVATE";
  description: string | null;
  tags: string[] | null;
  latestVersion: {
    id: string;
    version: number;
    // 저장된 jsonb 원본. kind마다 골격이 달라 여기서 구조를 단정하지 않는다(seed 밖 형태 —
    // 유저 fork·import 유입 — 가 실재한다). 읽기는 toJsonRecord로 좁혀서 하고, 정식 파싱이
    // 필요하면 program-dsl의 parseProgramDefinition을 쓴다.
    definition: unknown;
    defaults: unknown;
  } | null;
};

/**
 * jsonb 값을 "키를 읽어도 되는 객체"로만 좁힌다. 배열·null·원시값은 null로 떨어져
 * `?.` 체인이 종전 `any` 때와 똑같이 undefined를 낸다(동작 불변).
 */
export function toJsonRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export type ProgramListItem = {
  key: string;
  source: "MARKET" | "CUSTOM";
  name: string;
  subtitle: string;
  description: string;
  template: ProgramTemplate;
};

export type OneRmTarget = {
  key: string;
  label: string;
  fallbackKey?: string | null;
  /** 이 1RM에서 첫 처방 무게가 나오는 자리(tier는 gzclp 계층·texas 요일). 저장되는 기준 무게(1RM×tmPercent)에
   *  percent를 곱한 값이 첫 처방이다. 없으면 이 1RM이 첫 처방을 직접 정하지 않는다. */
  firstLoads?: Array<{ tier: string | null; percent: number }>;
};

export type ProgramExerciseMode = "MARKET" | "MANUAL";
export type ProgramRowType = "AUTO" | "CUSTOM";
export type ProgramProgressionTarget = "SQUAT" | "BENCH" | "DEADLIFT" | "OHP" | "PULL";
export type ProgramSetRepDefaults = { sets: number; reps: number };

// 슬롯형 프로그램(asymptote 등)에서 이 행이 차지하는 슬롯의 흐름 메타.
// 운동명은 유저가 교체해도, 슬롯의 흐름(coef·amrap)과 역할 설명은 슬롯에 종속된다.
export type ProgramSlotMeta = {
  role: { ko: string; en: string }; // 슬롯 역할 라벨(중강도/볼륨/폭발/메인/보조/T1…) — 유저에게 노출
  sessionKey: string; // 어느 세션 슬롯인지
  coef?: number; // TM 대비 슬롯 계수(asymptote 등 흐름 강도)
  amrap?: boolean; // 검증(AMRAP) 슬롯 여부
  assistance?: "main" | "fsl" | "bbb"; // 531 메인/보조(FSL·BBB) 슬롯 구분
  tier?: "T1" | "T2" | "T3"; // gzclp 계층
  texasRole?: "volume" | "recovery" | "intensity"; // texas 요일 역할
  progressionKey?: string; // 슬롯 독립 진행 키(gzclp/texas per-slot LP). 운동명 교체에 면역.
  startWeightKg?: number; // 슬롯 시작 워킹 무게(reducer workKg가 생기기 전 첫 세션 폴백)
  // 이 슬롯이 진행 판정을 주도하는지(madcow/nsuns). 한 운동의 workKg를 여러 요일이 공유할 때
  // 판정은 한 슬롯만 맡아야 중복 증량을 막는다 — 비-driver 행은 무게만 파생하고 reducer에서 제외된다.
  // 미지정(undefined)은 기존 family(gzclp/texas 등)의 슬롯-독립 LP를 그대로 뜻한다.
  driver?: boolean;
};

// 세트별 처방 행. draft는 원래 운동당 (세트 수, reps) 두 숫자만 들고 있어서, 세트마다 퍼센트와
// reps가 다른 프로그램(Madcow 램프 50/62.5/75/87.5/100%, nSuns T1 75/85/95→65%)을 fork하면
// 구조가 균일 세트로 뭉개졌다. 그런 프로그램만 이 행을 함께 들고 다닌다.
export type ProgramSetRowDraft = {
  reps: number;
  percent?: number;
  note?: string;
  amrap?: boolean;
};

export type ProgramExerciseDraft = {
  id: string;
  exerciseName: string;
  mode: ProgramExerciseMode;
  marketTemplateSlug: string | null;
  rowType?: ProgramRowType | null;
  progressionTarget?: ProgramProgressionTarget | null;
  sets: number;
  reps: number;
  note: string;
  slot?: ProgramSlotMeta | null; // 슬롯형 프로그램에서만 채워진다
  // 퍼센트 파생 프로그램의 세트별 구조. 편집기에서 세트 수나 reps를 바꾸면 균일 처방으로
  // 되돌아간다(toManualDefinition의 일치 검사) — 사용자가 명시적으로 손댄 결과이므로 의도된 동작.
  setRows?: ProgramSetRowDraft[] | null;
};

export type ProgramSessionDraft = {
  id: string;
  key: string;
  exercises: ProgramExerciseDraft[];
};

export type SessionRuleType = "NUMERIC";

export type SessionRule = {
  type: SessionRuleType;
  count: number;
};

type ManualDefinitionSession = {
  key: string;
  name: string;
  items: Array<{
    exerciseName: string;
    role: "MAIN" | "ASSIST";
    rowType?: ProgramRowType;
    progressionTarget?: ProgramProgressionTarget;
    slotRole?: "ANCHOR" | "FLEX" | "CUSTOM";
    slot?: ProgramSlotMeta | null;
    sets: Array<{
      setNumber: number;
      reps: number;
      targetWeightKg: number;
      note?: string;
      // 퍼센트 파생 프로그램(madcow/nsuns)의 세트별 처방. 무게는 슬롯 기준무게×percent로
      // 계산되고, amrap은 nSuns T1의 판정 세트를 가리킨다.
      percent?: number;
      amrap?: boolean;
    }>;
  }>;
};

function isProgramRowType(value: unknown): value is ProgramRowType {
  return value === "AUTO" || value === "CUSTOM";
}

function normalizeProgramRowType(value: unknown): ProgramRowType | null {
  if (isProgramRowType(value)) return value;
  if (value === "ANCHOR" || value === "FLEX") return "AUTO";
  if (value === "CUSTOM") return "CUSTOM";
  return null;
}

export function isOperatorAutoRowType(rowType: ProgramRowType | null | undefined) {
  return rowType === "AUTO";
}

function isProgramProgressionTarget(value: unknown): value is ProgramProgressionTarget {
  return value === "SQUAT" || value === "BENCH" || value === "DEADLIFT" || value === "OHP" || value === "PULL";
}

function uid(prefix: string) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function defaultExerciseNameForTarget(targetRaw: string) {
  const target = String(targetRaw).trim().toUpperCase();
  if (target === "SQUAT") return EXERCISE_NAMES.highBarBackSquat;
  if (target === "BENCH") return "Bench Press";
  if (target === "DEADLIFT") return "Deadlift";
  if (target === "OHP") return "Overhead Press";
  if (target === "PULL") return "Pull-Up";
  return targetRaw || "Exercise";
}

// 정규 매퍼 재노출(audit §3.6). ProgramProgressionTarget ≡ StrengthTarget(동일 유니온).
export const inferProgressionTargetFromExerciseName = mapExerciseNameToTarget;

function normalizeProgressionTarget(value: unknown): ProgramProgressionTarget | null {
  if (isProgramProgressionTarget(value)) return value;
  return inferProgressionTargetFromExerciseName(String(value ?? ""));
}

export type ProgramStatItem = {
  key: "difficulty" | "frequency" | "cycle" | "type" | "split" | "duration";
  label: string;
  value: string;
};

export type ProgramSessionBreakdown = {
  key: string;
  exercises: Array<{ name: string; setsReps: string; hasAmrap: boolean }>;
};

export type ProgramDetailInfo = {
  scheduleLabel: string;
  stats: ProgramStatItem[];
  sessions: ProgramSessionBreakdown[] | null;
  modules: string[] | null;
  progressionNote: string | null;
};

export type ProgramStoreLocale = "ko" | "en";

// 마켓 템플릿 소개글은 코드 사전(appCopyByLocale 패턴)을 정본으로 ko/en을 함께 둔다.
// 사용자 커스텀 프로그램은 이 맵에 slug가 없으므로 DB의 template.description으로 폴백한다.
const PROGRAM_DESCRIPTIONS: Record<ProgramStoreLocale, Partial<Record<string, string>>> = {
  ko: {
    operator:
      "전술 운동선수와 현장 요원을 위한 서브맥시멀 스트렝스 프로그램입니다. 실제 1RM의 90%를 훈련 최대 중량(TM)으로 사용해 스쿼트·벤치·데드리프트를 6주 파동으로 운영하며, 실패 직전까지 갈아 넣기보다 반복 가능한 고중량 훈련을 우선합니다. 매 사이클이 끝나면 TM을 조금씩 올려 장기적인 점진적 과부하를 유지합니다.",
    manual:
      "모든 운동·세트·횟수를 직접 설계하고 싶은 리프터를 위한 완전 개방형 수동 템플릿입니다. 자동 진행 엔진이 없어 각 세션을 작성한 그대로 기록합니다. 미리 짜인 시스템에 맞추기보다 전적인 통제권을 원할 때 잘 맞습니다.",
    "starting-strength-lp":
      "마크 리피토의 고전적인 초보자 선형 진행 프로그램입니다. 주 3회 A/B 전신 분할로 스쿼트·프레스·데드리프트·파워클린을 훈련하며, 작업 세트를 완료할 때마다 2.5~5kg을 더합니다. 군더더기를 걷어내고 복합 바벨 운동에 집중해 초보자 효과를 극대화합니다.",
    "stronglifts-5x5":
      "Mehdi가 대중화한 초보자 선형 진행 프로그램입니다. 스타팅 스트렝스와 비슷하지만 대부분의 메인 리프트를 5×5로 수행하고 데드리프트는 볼륨을 낮게 유지합니다. 중량은 작고 예측 가능한 폭으로 증가하며, 리셋 규칙이 단순해 초보자도 거의 마찰 없이 운영할 수 있습니다.",
    "texas-method":
      "세션마다 중량을 올리는 선형 성장을 졸업한 중급 리프터를 위한 주간 비선형(undulating) 진행 프로그램입니다. 한 주 안에 볼륨일·회복일·강도일을 배치해 스트레스·회복·최대 출력을 함께 순환시킵니다. 벤치 프레스와 오버헤드프레스는 매주 자리를 맞바꿔, 한 주는 볼륨·강도일에 무겁게 하고 다음 주는 회복일에 가볍게 합니다. 초보자 수준의 회복 속도는 지났지만 여전히 예측 가능한 진행을 원하는 사람에게 좋은 다리 역할을 합니다.",
    gzclp:
      "Cody LeFever가 만든 T1·T2·T3 계층 구조의 선형 진행 프로그램입니다. T1은 고중량 스트렝스 훈련, T2는 추가 볼륨, T3는 고반복 작업 능력과 근비대를 담당합니다. 고전적인 초보 LP보다 다양한 종목을 원하는 초보자와 초기 중급자에게 잘 맞습니다.",
    "wendler-531":
      "짐 웬들러의 5/3/1 기본 템플릿으로, 추가 보조 운동이 없습니다. 훈련 최대 중량(TM)의 90%를 기준으로 4주 사이클을 운영하고, 서브맥시멀 톱세트를 중심으로 구성하며, 각 메인 주차를 AMRAP 세트로 마무리해 장기적인 성장을 끌어냅니다. 메인 운동과 진행 엔진만 남긴 깔끔하고 미니멀한 버전입니다.",
    "wendler-531-fsl":
      "메인 세트 뒤에 First Set Last(FSL) 작업을 더한 5/3/1 변형입니다. 첫 작업 세트 중량을 5×5로 반복해, 원래 프로그램의 성격을 유지하면서 추가적인 기술 연습과 유용한 볼륨을 확보합니다. 5/3/1을 주차마다 더 알차게 만드는 가장 실용적인 방법 중 하나입니다.",
    "wendler-531-bbb":
      "메인 운동 뒤에 Boring But Big(BBB) 보조 운동을 더한 5/3/1 변형입니다. 이어지는 5×10 세트가 훨씬 큰 근비대·작업 능력 자극을 만들고, 핵심 진행은 여전히 5/3/1 톱세트에서 나옵니다. 스트렝스와 함께 더 큰 사이즈를 원하는 리프터를 위한 고볼륨 옵션입니다.",
    "greyskull-lp":
      "고전적인 바벨 기본기에 AMRAP 마지막 세트를 더한 초보자 선형 진행 프로그램입니다. 처음 두 작업 세트 뒤, 마지막 세트에서 최대한 많은 횟수를 시도해 그날 컨디션에 따라 볼륨이 자동으로 조절되도록 합니다. 진행은 단순하게 유지하면서도 초보자에게 더 많은 유연성과 선택적 보조 운동을 추가할 명확한 경로를 제공합니다.",
    "tb-fighter":
      "주 3~4일을 낼 수 없는 사람을 위한 2일짜리 Tactical Barbell 템플릿입니다. 매 세션에서 4대 리프트를 모두 다루고, 실제 1RM의 90%를 훈련 최대 중량(TM)으로 잡아 70~95% 구간을 Operator와 똑같은 6주 파형으로 돌립니다. 컨디셔닝·교대 근무·생활이 주중 대부분을 가져가는 상황에서도 근력을 계속 밀어올리기 위한 선택지입니다.",
    "tb-zulu":
      "두 가지 세션을 번갈아 도는 4일짜리 Tactical Barbell 템플릿입니다. 모든 메인 리프트를 주 2회 훈련하므로 Operator보다 스쿼트·벤치 빈도는 낮지만 데드리프트와 오버헤드 프레스는 훨씬 많아집니다. 주 4일을 낼 수 있고, 강도를 올리지 않으면서 더 여러 종목에 볼륨을 나누고 싶은 리프터에게 맞습니다.",
    "reddit-ppl-6day":
      "u/Metallicadpa가 만들어 r/Fitness 위키의 표준 추천이 된 푸시/풀/레그 루틴입니다. 6일 동안 푸시·풀·레그를 두 번 돌고, 각 세션은 바벨 메인 리프트 하나가 중심을 잡으며 단순 선형 증량으로 굴러갑니다. 나머지는 8~15회 구간의 보디빌딩 보조 운동이라, 초보자식 근력 진행을 유지하면서 사이즈를 위한 볼륨을 훨씬 많이 가져가고 싶은 사람에게 맞습니다.",
    phul:
      "무거운 훈련과 볼륨 훈련을 분리한 4일 상·하체 분할입니다. 파워데이 이틀은 메인 바벨 리프트를 3~5회 구간에서 밀어 근력을 올리고, 근비대일 이틀은 중간 강도 8~12회로 사이즈를 노립니다. 파워데이에서 쌓은 근력이 근비대일에 다룰 수 있는 무게를 끌어올리기 때문에, 근력과 사이즈를 동시에 원하는 중급자에게 꾸준히 인기 있는 구성입니다.",
    "madcow-5x5":
      "초보자 5×5를 졸업한 중급 리프터를 위한 고전적인 후속 프로그램입니다. 각 리프트는 12.5% 간격으로 램프해 5회 탑세트 하나에 도달하고, 한 주 전체가 그 무게 하나에 묶입니다. 월요일은 볼륨을 쌓고, 수요일은 가볍게 넘기며, 금요일은 월요일 탑세트를 넘어서는 새 트리플에 도전합니다. 증량이 세션마다가 아니라 주 1회로 느려지는 것이 바로 세션 단위 선형 증량이 끝난 뒤에도 이 프로그램이 굴러가는 이유입니다.",
    "nsuns-lp-5day":
      "5/3/1의 구조 위에 훨씬 많은 볼륨을 얹어 r/Fitness에서 태어난 고볼륨 선형 진행 프로그램입니다. 메인 리프트는 훈련 최대 중량(TM)의 퍼센트로 9세트를 수행하고, 95% AMRAP 세트에서 뽑아낸 횟수가 다음 주 TM 상승폭을 결정합니다 — 많이 할수록 크게 오릅니다. 각 요일마다 보조 리프트 8세트가 따라붙어 세션은 길지만, 후기 초보자와 초기 중급자에게는 그만큼 빠르게 진행됩니다.",
    "asymptote-protocol":
      "회복·영양·수면이 불안정한 중급 리프터를 위한 성과 기반(performance-gated) 스트렝스 프로그램입니다. 3개 세션(A/B/C)이 블록마다 적응·빌드·검증·디로드 네 단계를 순환하며, 훈련 최대 중량(TM)은 자동으로 오르지 않고 사이클 3의 AMRAP 검증을 통과해야만 갱신됩니다. 스쿼트·벤치·중량 풀업·데드리프트·오버헤드 프레스 5개 종목으로 구성되고, 보조 TM은 메인 종목에서 파생되며, 캘린더에 묶이지 않는 세션 기반 로테이션으로 진행됩니다.",
    "coach-prescribed":
      "고정된 프로그램 없이, 코치가 세션마다 넣어 주는 처방을 그대로 받아 수행하는 플랜입니다. 처방은 공개 API(개인 액세스 토큰)로 날짜별로 들어오고, 앱은 무게를 계산하지 않고 검증·저장만 합니다. 처방이 없는 날은 빈 세션으로 열려 자유롭게 기록할 수 있으며, 자동 진행은 없습니다.",
    "ref5-adaptive-strength":
      "불규칙한 주 2–4회 일정에 맞춰 다음 처방을 자동 결정하는 세션 기반 스트렝스 프로그램입니다. 하이바 스쿼트를 최우선으로 다섯 종목만 사용하며, 시작할 때 최근 기록이나 e1RM으로 첫 작업중량을 추천할 수 있습니다. 이후에는 실측 1RM 테스트나 AMRAP 없이 유효 반복과 종료 사유를 PASS·HOLD·FAIL·INVALID로 분류하고, 직접 작업 기준과 보조 상한을 독립 상태 머신이 조정합니다.",
  },
  en: {
    operator:
      "A submaximal strength program built for tactical athletes and field operators. It uses 90% of true 1RM as the training max, runs squat, bench, and deadlift through a 6-week wave, and prioritizes repeatable heavy practice without grinding failures. After each cycle, the training max is nudged upward to sustain long-term progressive overload.",
    manual:
      "A fully open manual template for lifters who want to design every exercise, set, and rep themselves. There is no automatic progression engine, so each session can be logged exactly as written. It works well when you want full control instead of adapting to a prebuilt system.",
    "starting-strength-lp":
      "Mark Rippetoe's classic novice linear progression. Train an A/B full-body split three days per week with squats, presses, deadlifts, and power cleans, adding 2.5 to 5 kg whenever the work sets are completed. The program strips away distractions and leans hard into compound barbell lifts to maximize the novice effect.",
    "stronglifts-5x5":
      "A novice linear progression popularized by Mehdi. It resembles Starting Strength, but most main lifts are performed for 5x5 while deadlift stays lower in volume. Weight increases happen in small, predictable jumps, and the reset rules are simple enough that new lifters can run it with very little friction.",
    "texas-method":
      "A weekly undulating progression for intermediate lifters who have outgrown session-to-session linear gains. The standard flow is volume day, recovery day, and intensity day within the same week, letting stress, recovery, and peak output cycle together. Bench press and overhead press swap places every week: heavy on the volume and intensity days one week, light on the recovery day the next. It is a strong bridge for athletes who still want predictable progression without novice-level recovery speed.",
    gzclp:
      "Cody LeFever's tiered linear progression built around T1, T2, and T3 work. T1 lifts emphasize heavy strength practice, T2 movements drive additional volume, and T3 slots add high-rep work capacity and hypertrophy. It is a good fit for beginners and early intermediates who want more exercise variety than classic novice LPs.",
    "wendler-531":
      "Jim Wendler's 5/3/1 base template with no additional assistance work. It runs a 4-week cycle using a 90% training max, builds around submaximal top sets, and finishes each main week with an AMRAP set to drive long-term progress. This version is clean and minimal: just the main work and the progression engine.",
    "wendler-531-fsl":
      "A 5/3/1 variant that adds First Set Last work after the main sets. The first working-set load is repeated for 5x5, giving you extra technical practice and useful volume without losing the character of the original program. It is one of the most practical ways to make 5/3/1 feel more productive week to week.",
    "wendler-531-bbb":
      "A 5/3/1 variant that adds Boring But Big assistance after the main work. The follow-up 5x10 sets create a much larger hypertrophy and work-capacity stimulus while the core progression still comes from the 5/3/1 top sets. It is the volume-heavy option for lifters who want more size alongside strength.",
    "greyskull-lp":
      "A novice LP built on classic barbell basics with an AMRAP final set. After the first two work sets, the last set pushes for extra reps, letting volume auto-regulate based on how the athlete feels that day. It keeps progression simple while giving beginners more flexibility and a clearer path to adding optional assistance work.",
    "tb-fighter":
      "The two-day Tactical Barbell template for people whose schedule cannot absorb three or four lifting sessions. Every session covers all four main lifts at 70 to 95 percent of a 90 percent training max, running the same six-week wave as Operator. It is the option that keeps strength moving when conditioning, shift work, or life takes most of the week.",
    "tb-zulu":
      "The four-day Tactical Barbell template built on two alternating sessions. Every main lift is trained twice a week, which means less squatting and benching than Operator but considerably more deadlifting and overhead pressing. It suits lifters who can train four days and want the work spread across more lifts without raising the intensity.",
    "reddit-ppl-6day":
      "The r/Fitness push/pull/legs routine by u/Metallicadpa, run twice through in a six-day week. One barbell lift anchors each session and moves on plain linear progression, while the rest of the day is bodybuilding accessory work in the 8 to 15 rep range. It is the standard recommendation for lifters who want novice-style strength progress with far more volume for size.",
    phul:
      "A four-day upper/lower split that separates heavy work from volume work. Two power days drive the main barbell lifts in the 3 to 5 rep range, and two hypertrophy days chase size with moderate loads in the 8 to 12 range. Strength built on the power days raises what you can handle on the hypertrophy days, which is why it stays popular with intermediates who want both at once.",
    "madcow-5x5":
      "The classic intermediate successor to novice 5x5 programs. Each lift ramps in 12.5% steps to a single top set of five, and the whole week is anchored to that one number: Monday builds volume, Wednesday stays light, and Friday pushes past Monday's top set for a new weekly triple. Progression moves once per week instead of every session, which is exactly what makes it survivable once session-to-session linear gains are gone.",
    "nsuns-lp-5day":
      "A high-volume linear progression born on r/Fitness that rebuilt 5/3/1 around far more work per session. Every main lift runs nine sets off a 90% training max, and the 95% AMRAP set decides how much the training max moves next week: more reps, bigger jump. Each day pairs that main lift with a second lift for another eight sets, so sessions are long but progress is fast for late novices and early intermediates.",
    "asymptote-protocol":
      "A performance-gated strength program for intermediates whose recovery, nutrition, or sleep is inconsistent. Three rotating sessions (A/B/C) cycle through four phases per block — acclimation, build, validation, deload — and the training max only moves when a cycle-3 AMRAP earns it. Five lifts (Squat, Bench, Weighted Pull-Up, Deadlift, Overhead Press) with auxiliary TMs derived from the mains, on a session-based rotation that ignores the calendar.",
    "coach-prescribed":
      "A plan with no fixed program: a coach supplies each session's prescription and you perform it as written. Prescriptions arrive per date through the public API (personal access token); the app validates and stores them and never computes loads. A date without a prescription opens as an empty session for free logging, and there is no automatic progression.",
    "ref5-adaptive-strength":
      "A session-based strength program for an irregular 2–4 day training schedule. High-bar squat stays first priority across exactly five lifts. Recent records or e1RM can suggest the first work loads; after start, there is no 1RM test or AMRAP. Valid reps and stop reasons produce PASS, HOLD, FAIL, or INVALID while an independent state machine manages direct work baselines and auxiliary caps without finite weeks or blocks.",
  },
};

function t(locale: ProgramStoreLocale, ko: string, en: string) {
  return locale === "ko" ? ko : en;
}

export function getProgramDescription(
  template: ProgramTemplate,
  locale: ProgramStoreLocale = "ko",
) {
  const override = PROGRAM_DESCRIPTIONS[locale]?.[template.slug];
  if (override) return override;
  return template.description ?? null;
}

function statLabel(
  key: ProgramStatItem["key"],
  locale: ProgramStoreLocale,
) {
  if (key === "difficulty") return t(locale, "난이도", "Difficulty");
  if (key === "frequency") return t(locale, "주간 빈도", "Frequency");
  if (key === "cycle") return t(locale, "사이클", "Cycle");
  if (key === "type") return t(locale, "방식", "Type");
  if (key === "split") return t(locale, "분할", "Split");
  return t(locale, "기간", "Duration");
}

function difficultyText(tags: string[], locale: ProgramStoreLocale) {
  if (tags.some((t) => t === "novice" || t === "beginner")) return t(locale, "초급", "Beginner");
  if (tags.some((t) => t === "intermediate")) return t(locale, "중급", "Intermediate");
  if (tags.some((t) => t === "advanced")) return t(locale, "고급", "Advanced");
  return t(locale, "일반", "Standard");
}

/**
 * 자동 증량이 붙은 템플릿인가. LOGIC 타입만 보면 Greyskull·StrongLifts처럼 MANUAL 정의에
 * 진행 규칙(레지스트리 family)이 붙은 프로그램이 "세션 고정·직접 조절"로 소개됐다
 * (2026-12-23 검수). REF5·LOGIC 또는 진행 레지스트리에 걸리는 정의면 자동이다.
 */
export function templateHasAutoProgression(template: ProgramTemplate): boolean {
  if (template.type === "LOGIC" || isRef5Template(template)) return true;
  const def = toJsonRecord(template.latestVersion?.definition);
  return (
    lookupProgramFamily({
      slug: template.slug,
      kind: typeof def?.kind === "string" ? def.kind : null,
      family: typeof def?.programFamily === "string" ? def.programFamily : null,
    }) !== null
  );
}

function typeText(template: ProgramTemplate, locale: ProgramStoreLocale) {
  return templateHasAutoProgression(template)
    ? t(locale, "자동 진행", "Auto Progression")
    : t(locale, "세션 고정", "Fixed Sessions");
}

/** 앱이 직접 만든 공개 템플릿 — "시중 프로그램"이 아니다. */
const IN_HOUSE_TEMPLATE_SLUGS = new Set([
  "manual",
  "coach-prescribed",
  "asymptote-protocol",
]);

function frequencyText(sessionsPerWeek: number | undefined, locale: ProgramStoreLocale) {
  if (!sessionsPerWeek) return "-";
  return locale === "ko" ? `주 ${sessionsPerWeek}회` : `${sessionsPerWeek} days/wk`;
}

function cycleText(weeks: number | undefined, locale: ProgramStoreLocale) {
  if (!weeks) return "-";
  return locale === "ko" ? `${weeks}주` : `${weeks} wk`;
}

function cycleDetailText(weeks: number | undefined, locale: ProgramStoreLocale) {
  if (!weeks) return "";
  return locale === "ko" ? `${weeks}주 사이클` : `${weeks}-week cycle`;
}

function asymptoteCycleText(cycles: number | undefined, locale: ProgramStoreLocale) {
  if (!cycles) return "-";
  return locale === "ko" ? `${cycles}사이클/블록` : `${cycles}-cycle block`;
}

function asymptoteCycleDetailText(
  cycles: number | undefined,
  locale: ProgramStoreLocale,
) {
  if (!cycles) return "";
  return locale === "ko" ? `${cycles}사이클 블록` : `${cycles}-cycle block`;
}

function splitText(count: number, locale: ProgramStoreLocale) {
  return locale === "ko" ? `${count}분할` : `${count}-day split`;
}

/**
 * 주기가 여러 주인 세션 고정 정의(Texas Method 격주: 6세션, 주 3회)의 주당 횟수와 주기 길이.
 * 한 주 주기면 null — 세션 수를 그대로 분할 수로 보여 준다.
 */
function multiWeekRotation(def: Record<string, unknown>): { sessionsPerWeek: number; weeks: number } | null {
  const count = Array.isArray(def.sessions) ? def.sessions.length : 0;
  const sessionsPerWeek = Number(toJsonRecord(def.schedule)?.sessionsPerWeek);
  if (!(sessionsPerWeek > 0) || count <= sessionsPerWeek || count % sessionsPerWeek !== 0) return null;
  return { sessionsPerWeek, weeks: count / sessionsPerWeek };
}

function durationText(locale: ProgramStoreLocale) {
  return t(locale, "무제한", "Open Ended");
}

function setsFallbackText(count: number, locale: ProgramStoreLocale) {
  return locale === "ko" ? `${count}세트` : `${count} sets`;
}

export function toProgramListItems(
  templates: ProgramTemplate[],
  locale: ProgramStoreLocale = "ko",
): ProgramListItem[] {
  return templates
    .map((template) => {
      const source: ProgramListItem["source"] = template.visibility === "PUBLIC" ? "MARKET" : "CUSTOM";
      const inHouse =
        source === "MARKET" &&
        (IN_HOUSE_TEMPLATE_SLUGS.has(template.slug) || isRef5Template(template));
      const subtitle = source === "MARKET"
        ? inHouse
          ? t(locale, "앱 자체 프로그램", "Built for this app")
          : t(locale, "시중 프로그램", "Official Library")
        : t(locale, "사용자 커스터마이징", "Custom Build");
      const fallbackDesc =
        source === "MARKET"
          ? t(locale, "시중 프로그램 라이브러리에서 제공되는 기본 템플릿입니다.", "A curated template from the public program library.")
          : t(locale, "사용자가 생성/커스터마이징한 프로그램입니다.", "A user-created or customized training program.");
      // 설명에는 소개 문장만 둔다. 예전에는 "/ 태그: manual, … / v1"을 덧붙여 카드에 내부 키가
      // 그대로 보였다(2026-12-23 검수). 태그는 검색어(programListItemSearchText)에 따로 들어간다.
      const description = getProgramDescription(template, locale) || fallbackDesc;

      return {
        key: `${source.toLowerCase()}-${template.id}`,
        source,
        name: template.name,
        subtitle,
        description,
        template,
      };
    })
    .sort((a, b) => {
      if (a.source !== b.source) return a.source === "MARKET" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

export function getProgramScheduleLabel(
  template: ProgramTemplate,
  locale: ProgramStoreLocale = "ko",
): string {
  const def = toJsonRecord(template.latestVersion?.definition);
  if (!def) return "";

  if (isRef5Template(template)) {
    return t(
      locale,
      "주 2–4회 · 세션 기반 · 블록 없음",
      "2–4 days/wk · Session-based · No blocks",
    );
  }

  const schedule = toJsonRecord(def.schedule);

  if (def.kind === "operator") {
    const parts: string[] = [];
    const sessionsPerWeek = schedule?.sessionsPerWeek as number | undefined;
    const weeks = schedule?.weeks as number | undefined;
    if (sessionsPerWeek) parts.push(frequencyText(sessionsPerWeek, locale));
    if (weeks) parts.push(cycleDetailText(weeks, locale));
    return parts.join(" · ");
  }

  if (def.kind === "asymptote") {
    const parts: string[] = [];
    const sessionsPerCycle = schedule?.sessionsPerWeek as number | undefined;
    const cyclesPerBlock = schedule?.weeks as number | undefined;
    if (sessionsPerCycle) parts.push(frequencyText(sessionsPerCycle, locale));
    if (cyclesPerBlock) parts.push(asymptoteCycleDetailText(cyclesPerBlock, locale));
    return parts.join(" · ");
  }

  if (def.kind === "531") {
    const rawModules: string[] = Array.isArray(def.modules) ? (def.modules as string[]) : ["SQUAT", "BENCH", "DEADLIFT", "OHP"];
    const count = Math.min(rawModules.length, 4);
    const dayLabels = ["D1", "D2", "D3", "D4"].slice(0, count);
    return `${splitText(count, locale)} · ${dayLabels.join("/")}`;
  }

  if (def.kind === "manual" && Array.isArray(def.sessions) && def.sessions.length > 0) {
    const rotation = multiWeekRotation(def);
    if (rotation) {
      return `${frequencyText(rotation.sessionsPerWeek, locale)} · ${cycleDetailText(rotation.weeks, locale)}`;
    }
    const sessions = def.sessions as Array<{ key: string }>;
    const keys = sessions.map((s) => s.key).join("/");
    return `${splitText(sessions.length, locale)} · ${keys}`;
  }

  return "";
}

export function getProgramDetailInfo(
  template: ProgramTemplate,
  locale: ProgramStoreLocale = "ko",
): ProgramDetailInfo {
  const def = toJsonRecord(template.latestVersion?.definition);
  const defaults = toJsonRecord(template.latestVersion?.defaults);
  const tags = Array.isArray(template.tags) ? template.tags : [];

  const difficultyValue = difficultyText(tags, locale);
  const typeValue = typeText(template, locale);

  if (!def) {
    return {
      scheduleLabel: "",
      stats: [
        { key: "difficulty", label: statLabel("difficulty", locale), value: difficultyValue },
        { key: "type", label: statLabel("type", locale), value: typeValue },
      ],
      sessions: null,
      modules: null,
      progressionNote: null,
    };
  }

  if (isRef5Template(template)) {
    const modules = Array.isArray(def.modules)
      ? (def.modules as string[])
      : ["SQUAT", "PULL", "BENCH", "DEADLIFT", "OHP"];
    return {
      scheduleLabel: t(
        locale,
        "주 2–4회 · 세션 기반 · 블록 없음",
        "2–4 days/wk · Session-based · No blocks",
      ),
      stats: [
        { key: "difficulty", label: statLabel("difficulty", locale), value: difficultyValue },
        { key: "frequency", label: statLabel("frequency", locale), value: t(locale, "주 2–4회", "2–4 days/wk") },
        { key: "cycle", label: statLabel("cycle", locale), value: t(locale, "블록 없음", "No blocks") },
        { key: "type", label: statLabel("type", locale), value: typeValue },
      ],
      // REF5는 런타임 상태가 다음 처방을 선택하므로 유한 A/B나 week/day 그리드를 만들지 않는다.
      sessions: null,
      modules,
      progressionNote: t(
        locale,
        "최근 기록/e1RM 첫 처방 · 직접 kg PASS/HOLD/FAIL/INVALID",
        "Recent records/e1RM first Rx · Direct kg PASS/HOLD/FAIL/INVALID",
      ),
    };
  }

  const schedule = toJsonRecord(def.schedule);

  if (def.kind === "operator") {
    const sessionsPerWeek = schedule?.sessionsPerWeek as number | undefined;
    const weeks = schedule?.weeks as number | undefined;
    const parts: string[] = [];
    if (sessionsPerWeek) parts.push(frequencyText(sessionsPerWeek, locale));
    if (weeks) parts.push(cycleDetailText(weeks, locale));

    const stats: ProgramStatItem[] = [
      { key: "difficulty", label: statLabel("difficulty", locale), value: difficultyValue },
      { key: "frequency", label: statLabel("frequency", locale), value: frequencyText(sessionsPerWeek, locale) },
      { key: "cycle", label: statLabel("cycle", locale), value: cycleText(weeks, locale) },
      { key: "type", label: statLabel("type", locale), value: typeValue },
    ];

    const modules = Array.isArray(def.modules) ? (def.modules as string[]) : null;

    const mainSets = (toJsonRecord(def.progression)?.mainSets as number | undefined) ?? 3;
    const mainReps = 5;
    const setsRepsLabel = `${mainSets}×${mainReps}`;
    const sessions: ProgramSessionBreakdown[] = [
      {
        key: "D1",
        exercises: [
          { name: targetLabel("SQUAT"), setsReps: setsRepsLabel, hasAmrap: false },
          { name: targetLabel("BENCH"), setsReps: setsRepsLabel, hasAmrap: false },
          { name: "Pull-Up", setsReps: setsRepsLabel, hasAmrap: false },
        ],
      },
      {
        key: "D2",
        exercises: [
          { name: targetLabel("SQUAT"), setsReps: setsRepsLabel, hasAmrap: false },
          { name: targetLabel("BENCH"), setsReps: setsRepsLabel, hasAmrap: false },
          { name: "Pull-Up", setsReps: setsRepsLabel, hasAmrap: false },
        ],
      },
      {
        key: "D3",
        exercises: [
          { name: targetLabel("SQUAT"), setsReps: setsRepsLabel, hasAmrap: false },
          { name: targetLabel("BENCH"), setsReps: setsRepsLabel, hasAmrap: false },
          { name: targetLabel("DEADLIFT"), setsReps: setsRepsLabel, hasAmrap: false },
        ],
      },
    ];

    const tmPercent = typeof defaults?.tmPercent === "number" ? Math.round(defaults.tmPercent * 100) : null;
    const progressionParts: string[] = [];
    if (tmPercent) progressionParts.push(`TM ${tmPercent}%`);
    progressionParts.push(locale === "ko" ? `메인 ${mainSets}세트` : `Main ${mainSets} sets`);

    return {
      scheduleLabel: parts.join(" · "),
      stats,
      sessions,
      modules,
      progressionNote: progressionParts.join(" · ") || null,
    };
  }

  if (def.kind === "asymptote") {
    const sessionsPerCycle = schedule?.sessionsPerWeek as number | undefined;
    const cyclesPerBlock = schedule?.weeks as number | undefined;
    const parts: string[] = [];
    if (sessionsPerCycle) parts.push(frequencyText(sessionsPerCycle, locale));
    if (cyclesPerBlock) parts.push(asymptoteCycleDetailText(cyclesPerBlock, locale));

    const stats: ProgramStatItem[] = [
      { key: "difficulty", label: statLabel("difficulty", locale), value: difficultyValue },
      { key: "frequency", label: statLabel("frequency", locale), value: frequencyText(sessionsPerCycle, locale) },
      { key: "cycle", label: statLabel("cycle", locale), value: asymptoteCycleText(cyclesPerBlock, locale) },
      { key: "type", label: statLabel("type", locale), value: typeValue },
    ];

    const modules = Array.isArray(def.modules) ? (def.modules as string[]) : ["SQUAT", "BENCH", "DEADLIFT", "OHP", "PULL"];

    const sessions: ProgramSessionBreakdown[] = [
      {
        key: "A",
        exercises: [
          { name: EXERCISE_NAMES.highBarBackSquat, setsReps: "4×3+", hasAmrap: true },
          { name: "Bench Press", setsReps: "4×5", hasAmrap: false },
          { name: "Weighted Pull-Up", setsReps: "4×3+", hasAmrap: true },
        ],
      },
      {
        key: "B",
        exercises: [
          { name: EXERCISE_NAMES.highBarBackSquat, setsReps: "5×5", hasAmrap: false },
          { name: "Deadlift", setsReps: "3×3", hasAmrap: false },
          { name: "Weighted Pull-Up", setsReps: "3×8", hasAmrap: false },
        ],
      },
      {
        key: "C",
        exercises: [
          { name: EXERCISE_NAMES.highBarBackSquat, setsReps: "6×3", hasAmrap: false },
          { name: "Bench Press", setsReps: "4×3+", hasAmrap: true },
          { name: "Overhead Press", setsReps: "4×5", hasAmrap: false },
        ],
      },
    ];

    const tmPercent = typeof defaults?.tmPercent === "number" ? Math.round(defaults.tmPercent * 100) : null;
    const progressionParts: string[] = [];
    if (tmPercent) progressionParts.push(`TM ${tmPercent}%`);
    progressionParts.push(
      locale === "ko" ? "사이클 3 AMRAP 게이팅" : "Cycle 3 AMRAP gating",
    );

    return {
      scheduleLabel: parts.join(" · "),
      stats,
      sessions,
      modules,
      progressionNote: progressionParts.join(" · ") || null,
    };
  }

  if (def.kind === "531") {
    const sessionsPerWeek = schedule?.sessionsPerWeek as number | undefined;
    const weeks = schedule?.weeks as number | undefined;
    const parts: string[] = [];
    if (sessionsPerWeek) parts.push(frequencyText(sessionsPerWeek, locale));
    if (weeks) parts.push(cycleDetailText(weeks, locale));

    const stats: ProgramStatItem[] = [
      { key: "difficulty", label: statLabel("difficulty", locale), value: difficultyValue },
      { key: "frequency", label: statLabel("frequency", locale), value: frequencyText(sessionsPerWeek, locale) },
      { key: "cycle", label: statLabel("cycle", locale), value: cycleText(weeks, locale) },
      { key: "type", label: statLabel("type", locale), value: typeValue },
    ];

    const rawModules: string[] = Array.isArray(def.modules) ? (def.modules as string[]) : ["SQUAT", "BENCH", "DEADLIFT", "OHP"];
    const dayLabels = ["D1", "D2", "D3", "D4"];
    const assistance = String(def.assistance ?? "NONE").toUpperCase();

    const sessions: ProgramSessionBreakdown[] = rawModules.slice(0, 4).map((mod, i) => {
      const exercises: Array<{ name: string; setsReps: string; hasAmrap: boolean }> = [
        {
          name: targetLabel(mod),
          setsReps: locale === "ko" ? "3세트 (주차별 %)" : "3 sets (% by week)",
          hasAmrap: true,
        },
      ];
      if (assistance === "FSL") {
        exercises.push({ name: `${targetLabel(mod)} FSL`, setsReps: "5×5", hasAmrap: false });
      } else if (assistance === "BBB") {
        exercises.push({ name: `${targetLabel(mod)} BBB`, setsReps: "5×10", hasAmrap: false });
      }
      return { key: dayLabels[i] ?? `D${i + 1}`, exercises };
    });

    const tmPercent = typeof defaults?.tmPercent === "number" ? Math.round(defaults.tmPercent * 100) : null;
    const progressionParts: string[] = [];
    if (tmPercent) progressionParts.push(`TM ${tmPercent}%`);
    if (assistance === "FSL") progressionParts.push(locale === "ko" ? "FSL 보조" : "FSL assistance");
    else if (assistance === "BBB") progressionParts.push(locale === "ko" ? "BBB 보조" : "BBB assistance");
    else progressionParts.push(locale === "ko" ? "보조 없음" : "No assistance");

    return {
      scheduleLabel: parts.join(" · "),
      stats,
      sessions,
      modules: null,
      progressionNote: progressionParts.join(" · ") || null,
    };
  }

  if (def.kind === "manual" && Array.isArray(def.sessions)) {
    type RawSet = { reps?: number; note?: string };
    type RawItem = { exerciseName: string; sets?: RawSet[] };
    type RawSession = { key: string; items?: RawItem[] };

    const rawSessions = def.sessions as RawSession[];
    const sessions: ProgramSessionBreakdown[] = rawSessions.map((session) => ({
      key: session.key,
      exercises: (session.items ?? []).map((item) => {
        const sets = item.sets ?? [];
        const setCount = sets.length;
        const firstReps = sets[0]?.reps;
        const hasAmrap = sets.some((s) => String(s.note ?? "").toUpperCase().includes("AMRAP"));
        const setsReps =
          setCount > 0 && firstReps != null
            ? `${setCount}×${firstReps}${hasAmrap ? "+" : ""}`
            : setCount > 0
              ? setsFallbackText(setCount, locale)
              : "";
        return { name: item.exerciseName, setsReps, hasAmrap };
      }),
    }));

    const rotation = multiWeekRotation(def);
    if (rotation) {
      return {
        scheduleLabel: getProgramScheduleLabel(template, locale),
        stats: [
          { key: "difficulty", label: statLabel("difficulty", locale), value: difficultyValue },
          { key: "frequency", label: statLabel("frequency", locale), value: frequencyText(rotation.sessionsPerWeek, locale) },
          { key: "cycle", label: statLabel("cycle", locale), value: cycleText(rotation.weeks, locale) },
          { key: "type", label: statLabel("type", locale), value: typeValue },
        ],
        sessions,
        modules: null,
        progressionNote: null,
      };
    }

    const sessionCount = sessions.length;
    const scheduleLabel =
      sessionCount > 0 ? `${splitText(sessionCount, locale)} · ${sessions.map((s) => s.key).join("/")}` : "";

    const stats: ProgramStatItem[] = [
      { key: "difficulty", label: statLabel("difficulty", locale), value: difficultyValue },
      { key: "split", label: statLabel("split", locale), value: sessionCount > 0 ? splitText(sessionCount, locale) : "-" },
      { key: "duration", label: statLabel("duration", locale), value: durationText(locale) },
      { key: "type", label: statLabel("type", locale), value: typeValue },
    ];

    return { scheduleLabel, stats, sessions, modules: null, progressionNote: null };
  }

  return {
    scheduleLabel: "",
    stats: [
      { key: "difficulty", label: statLabel("difficulty", locale), value: difficultyValue },
      { key: "type", label: statLabel("type", locale), value: typeValue },
    ],
    sessions: null,
    modules: null,
    progressionNote: null,
  };
}

function normalizeTargets(rawDefinition: unknown): string[] {
  const definition = toJsonRecord(rawDefinition);
  const dayMap = toJsonRecord(definition?.progression)?.dayMap;
  const raw: string[] = [
    ...(Array.isArray(definition?.lifts) ? definition.lifts : []),
    ...(Array.isArray(definition?.modules) ? definition.modules : []),
    ...(Array.isArray(definition?.mainLifts) ? definition.mainLifts : []),
    ...(Array.isArray(definition?.cluster) ? definition.cluster : []),
    ...(Array.isArray(dayMap) ? dayMap : []),
  ]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);

  const unique: string[] = [];
  for (const target of raw) {
    if (!unique.includes(target)) unique.push(target);
  }
  return unique;
}

function canonicalTarget(raw: string) {
  const normalized = String(raw).trim().toUpperCase();
  if (!normalized) return "";
  if (normalized.includes("SQUAT")) return "SQUAT";
  if (normalized.includes("BENCH")) return "BENCH";
  if (normalized.includes("DEADLIFT") || normalized === "DEAD") return "DEADLIFT";
  if (normalized.includes("OHP") || normalized.includes("OVERHEAD") || normalized.includes("PRESS")) return "OHP";
  if (normalized.includes("PULL") || normalized.includes("ROW")) return "PULL";
  return normalized;
}

function targetLabel(target: string) {
  const canonical = canonicalTarget(target);
  if (canonical === "SQUAT") return EXERCISE_NAMES.highBarBackSquat;
  if (canonical === "BENCH") return "Bench Press";
  if (canonical === "DEADLIFT") return "Deadlift";
  if (canonical === "OHP") return "Overhead Press";
  if (canonical === "PULL") return "Pull-Up / Row";
  return defaultExerciseNameForTarget(canonical || target);
}

export function isOperatorTemplate(template: ProgramTemplate | null | undefined) {
  if (!template) return false;
  const definition = toJsonRecord(template.latestVersion?.definition);
  const slug = String(template.slug ?? "").trim().toLowerCase();
  const kind = String(definition?.kind ?? "").trim().toLowerCase();
  return (
    slug === "operator" ||
    kind === "operator" ||
    definition?.operatorStyle === true ||
    String(definition?.programFamily ?? "").trim().toLowerCase() === "operator"
  );
}

// 앱의 asymptote 프로그램(= Asymptote × Async 하이브리드 엔진). slug/kind/family로 판별.
export function isAsymptoteTemplate(template: ProgramTemplate | null | undefined) {
  if (!template) return false;
  const definition = toJsonRecord(template.latestVersion?.definition);
  const slug = String(template.slug ?? "").trim().toLowerCase();
  const kind = String(definition?.kind ?? "").trim().toLowerCase();
  return (
    slug === "asymptote-protocol" ||
    slug === "asymptote" ||
    kind === "asymptote" ||
    String(definition?.programFamily ?? "").trim().toLowerCase() === "asymptote"
  );
}

// REF5는 일반 LOGIC fork family가 아니라 독립 엔진이다. 공개 식별자인 slug/kind/family만
// 판별하되 program-registry에는 등록하지 않아 일반 manual 커스터마이즈 의미로 변환되지 않게 한다.
export function isRef5Template(template: ProgramTemplate | null | undefined) {
  if (!template) return false;
  const definition = toJsonRecord(template.latestVersion?.definition);
  const slug = String(template.slug ?? "").trim().toLowerCase();
  const kind = String(definition?.kind ?? "").trim().toLowerCase();
  const family = String(definition?.family ?? "").trim().toLowerCase();
  return slug === "ref5-adaptive-strength" || kind === "ref5" || family === "ref5";
}

/** 코치 처방 플랜의 템플릿인가. 시작 화면이 1RM 입력을 묻지 않게 하는 데 쓴다. */
export function isCoachTemplate(template: ProgramTemplate | null | undefined) {
  if (!template) return false;
  const definition = toJsonRecord(template.latestVersion?.definition);
  return isCoachProgramDefinition(template.slug, definition);
}

export type ProgramFlowStyle = "uniform" | "slotted";

// 프로그램의 자동진행 "무게 흐름"이 모든 운동에 균일한가(uniform), 세션마다 슬롯별로 다른가(slotted).
//  - uniform(operator 등): 운동 구성 자유. 각 AUTO 운동이 같은 주차 스킴을 따른다.
//  - slotted(asymptote 등): 슬롯마다 흐름이 달라, 운동을 슬롯에 끼워넣어야 흐름이 유지된다.
export function programFlowStyle(
  template: ProgramTemplate | null | undefined,
): ProgramFlowStyle {
  if (!template) return "uniform";
  const definition = toJsonRecord(template.latestVersion?.definition);
  const familyHint =
    String(definition?.programFamily ?? "").trim().toLowerCase() ||
    (definition?.operatorStyle === true ? "operator" : "");
  const entry = lookupProgramFamily({
    slug: template.slug,
    kind: String(definition?.kind ?? ""),
    family: familyHint,
  });
  return entry?.flowStyle ?? "uniform";
}

// 커스터마이즈 fork를 저장할 때 보존할 자동진행 family. 처방 엔진(generateSession)과 진행 리듀서가
// 이 값으로 해당 프로그램의 무게 흐름을 되살린다. 미지원 family는 null(=수동 manual로 저장).
export function resolveProgramFamily(
  template: ProgramTemplate | null | undefined,
): string | null {
  if (!template) return null;
  const definition = toJsonRecord(template.latestVersion?.definition);
  const familyHint =
    String(definition?.programFamily ?? "").trim().toLowerCase() ||
    (definition?.operatorStyle === true ? "operator" : "");
  const entry = lookupProgramFamily({
    slug: template.slug,
    kind: String(definition?.kind ?? ""),
    family: familyHint,
  });
  return entry?.family ?? null;
}

function manualExerciseKey(exerciseName: string) {
  return `EX_${exerciseName
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48)}`;
}

/**
 * manualExerciseKey의 역연산. per-exercise 키(`EX_BENCH_PRESS`)를 family 매핑에 쓸 수 있는
 * 운동명 형태(`"BENCH PRESS"`)로 되돌린다. 원본 운동명을 정확히 복원하는 것이 목적이 아니라
 * mapExerciseNameToTarget이 substring으로 family를 찾을 수 있는 형태면 충분하다. 비-EX_ 키는 그대로 반환.
 */
export function decodeExerciseKey(key: string): string {
  const raw = String(key ?? "").trim();
  return raw.startsWith("EX_") ? raw.slice(3).replace(/_/g, " ").trim() : raw;
}

/**
 * per-exercise(EX_) baseline 키가 묶이는 family canonical 키(SQUAT/BENCH/...)를 반환한다.
 * 프로그램 시작 시 fallbackKey를 만드는 것과 동일한 정규 매퍼(mapExerciseNameToTarget)를 사용하므로,
 * "시작 시 펼친 family 그림자 키"를 표시 단계에서 그대로 되접을 수 있다. canonical/비-EX_/미매핑 키는 null.
 */
export function familyFallbackKeyForBaselineKey(key: string): string | null {
  const raw = String(key ?? "").trim();
  if (!raw.startsWith("EX_")) return null;
  return mapExerciseNameToTarget(decodeExerciseKey(raw));
}

/**
 * 평면 strength baseline 키 집합에서, per-exercise(EX_) 키와 짝을 이루는 family canonical 키
 * (예: `EX_BENCH_PRESS` ↔ `BENCH`)를 "그림자"로 보고 표시 대상에서 제외한 키 목록을 반환한다.
 * 입력 순서는 보존한다. 짝이 없는 canonical 키(EX_ 키를 안 쓰는 LOGIC 프로그램 등)나
 * family로 매핑되지 않는 EX_ 키는 그대로 유지된다.
 */
export function selectDisplayStrengthBaselineKeys(keys: string[]): string[] {
  const present = keys.map((key) => String(key ?? "").trim()).filter(Boolean);
  const presentSet = new Set(present);
  const shadowed = new Set<string>();
  for (const key of presentSet) {
    const family = familyFallbackKeyForBaselineKey(key);
    if (family && presentSet.has(family)) shadowed.add(family);
  }
  return present.filter((key, index) => present.indexOf(key) === index && !shadowed.has(key));
}

function oneRmTargetsFromManualDefinition(rawDefinition: unknown, family: string | null): OneRmTarget[] {
  const definition = rawDefinition as ManualDefinition;
  if (definition?.kind !== "manual" || !Array.isArray(definition.sessions)) return [];
  const operatorStyle = definition?.operatorStyle === true || String(definition?.programFamily ?? "").trim().toLowerCase() === "operator";
  // madcow/nsuns도 운동별 슬롯 프로그램이라 1RM을 family(SQUAT/BENCH/…)로 뭉치면 안 된다.
  // 뭉치면 nSuns의 프론트 스쿼트가 백스쿼트 TM을, 클로즈그립이 벤치 TM을 그대로 물려받아
  // 보조 리프트 처방이 과하게 무거워진다(원전 스프레드시트도 리프트별 TM을 따로 받는다).
  const perExerciseBaselines =
    operatorStyle || usesPercentDerivedSets(String(definition?.programFamily ?? ""));
  const out: OneRmTarget[] = [];
  for (const session of definition.sessions) {
    const items = Array.isArray(session?.items) ? session.items : [];
    for (const [index, item] of items.entries()) {
      const rowType =
        normalizeProgramRowType(item?.rowType) ??
        normalizeProgramRowType(item?.slotRole) ??
        normalizeProgramRowType(item?.meta?.rowType) ??
        normalizeProgramRowType(item?.meta?.slotRole);
      if (operatorStyle && !isOperatorAutoRowType(rowType)) continue;
      const exerciseName = String(item?.exerciseName ?? item?.name ?? "").trim();
      if (!exerciseName) continue;
      if (perExerciseBaselines) {
        const key = manualExerciseKey(exerciseName);
        if (!out.some((entry) => entry.key === key)) {
          out.push({
            key,
            label: exerciseName,
            fallbackKey: normalizeProgressionTarget(item?.progressionTarget) ?? inferProgressionTargetFromExerciseName(exerciseName),
          });
        }
        continue;
      }
      let inferred = inferProgressionTargetFromExerciseName(exerciseName);
      let firstLoad: { tier: string | null; percent: number } | null = null;
      const slotRoles = family ? SLOT_START_PERCENT[family] : undefined;
      if (family && slotRoles) {
        // 첫 처방에 쓰이지 않는 행(gzclp T3, texas 풀업, CUSTOM)의 1RM은 물어봐도 쓰이지 않으므로 묻지 않는다.
        const note = String(item?.sets?.[0]?.note ?? "");
        const savedSlot = item?.slot as ProgramSlotMeta | null | undefined;
        const slot = savedSlot?.progressionKey
          ? savedSlot
          : buildSlottedLpSlot(note, family, String(session?.key ?? ""), index, 0);
        const percent = slotStartPercent(family, slot, exerciseName);
        if (rowType === "CUSTOM" || !percent) continue;
        inferred = normalizeProgressionTarget(item?.progressionTarget) ?? inferred;
        firstLoad = { tier: slot.tier ?? slot.texasRole ?? null, percent };
      } else if (usesLinearStartWeight(family) && inferred && item?.role !== "ASSIST") {
        // 보조 운동과 진행 대상이 아닌 운동(파워 클린 등)은 시드 예시 무게로 처방된다.
        firstLoad = { tier: null, percent: 1 };
      }
      const key = inferred ? inferred : manualExerciseKey(exerciseName);
      let entry = out.find((candidate) => candidate.key === key);
      if (!entry) {
        entry = { key, label: inferred ? targetLabel(inferred) : exerciseName };
        out.push(entry);
      }
      if (firstLoad && !entry.firstLoads?.some((load) => load.tier === firstLoad.tier)) {
        const order = Object.keys(slotRoles ?? {});
        entry.firstLoads = [...(entry.firstLoads ?? []), firstLoad].sort(
          (a, b) => order.indexOf(String(a.tier)) - order.indexOf(String(b.tier)),
        );
      }
    }
  }
  return out;
}

export function extractOneRmTargetsFromTemplate(template: ProgramTemplate): OneRmTarget[] {
  if (isRef5Template(template)) return [];
  // 코치 플랜은 앱이 무게를 계산하지 않는다. 물어볼 1RM이 없다.
  if (isCoachTemplate(template)) return [];
  const definition = toJsonRecord(template.latestVersion?.definition);
  const fromLogic: OneRmTarget[] = normalizeTargets(definition)
    .map(canonicalTarget)
    .filter(Boolean)
    .map((key) => ({ key, label: targetLabel(key) }));
  const fromManual = oneRmTargetsFromManualDefinition(definition, resolveProgramFamily(template));
  const merged: OneRmTarget[] = [];
  for (const target of [...fromLogic, ...fromManual]) {
    if (!merged.some((entry) => entry.key === target.key)) {
      merged.push(target);
    }
  }

  if (String(definition?.kind ?? "").trim().toLowerCase() === "operator") {
    const hasPull = merged.some((entry) => entry.key === "PULL");
    if (!hasPull) {
      merged.push({ key: "PULL", label: targetLabel("PULL") });
    }
  }

  if (merged.length > 0) return merged;
  const fallback = template.type === "LOGIC" ? ["SQUAT", "BENCH", "DEADLIFT"] : ["SQUAT"];
  return fallback.map((key) => ({ key, label: targetLabel(key) }));
}

function sessionDraftFromManual(session: ManualSession): ProgramSessionDraft {
  const key = String(session?.key ?? "").trim() || "A";
  const items = Array.isArray(session?.items) ? session.items : [];
  return {
    id: uid("session"),
    key,
    exercises: items.map((item, index: number) => {
      const sets = Array.isArray(item?.sets) ? item.sets : [];
      const first = sets[0] ?? {};
      return {
        id: uid(`exercise-${index + 1}`),
        exerciseName: String(item?.exerciseName ?? item?.name ?? "").trim() || `Exercise ${index + 1}`,
        mode: "MANUAL" as const,
        marketTemplateSlug: null,
        rowType:
          normalizeProgramRowType(item?.rowType) ??
          normalizeProgramRowType(item?.slotRole) ??
          normalizeProgramRowType(item?.meta?.rowType) ??
          normalizeProgramRowType(item?.meta?.slotRole),
        progressionTarget:
          normalizeProgressionTarget(item?.progressionTarget) ??
          normalizeProgressionTarget(item?.meta?.progressionTarget) ??
          inferProgressionTargetFromExerciseName(String(item?.exerciseName ?? item?.name ?? "")),
        sets: Math.max(1, sets.length || Number(item?.setsCount) || 1),
        reps: Math.max(1, Number(first?.reps) || Number(item?.reps) || 5),
        note: typeof first?.note === "string" ? first.note : "",
        slot: (item?.slot as ProgramSlotMeta | null | undefined) ?? null,
      };
    }),
  };
}

function createFixedExerciseDraft(
  exerciseName: string,
  rowType: ProgramRowType,
  progressionTarget: ProgramProgressionTarget | null,
  sets = 3,
  reps = 5,
  slot: ProgramSlotMeta | null = null,
  setRows: ProgramSetRowDraft[] | null = null,
): ProgramExerciseDraft {
  return {
    id: uid("exercise"),
    exerciseName,
    mode: "MANUAL",
    marketTemplateSlug: null,
    rowType,
    progressionTarget,
    sets,
    reps,
    note: "",
    slot,
    setRows,
  };
}

export function resolveOperatorExerciseDefaults(
  rowType: ProgramRowType | null | undefined,
): ProgramSetRepDefaults {
  if (rowType === "CUSTOM") {
    return { sets: 3, reps: 8 };
  }

  return { sets: 3, reps: 5 };
}

function asymptoteSessionDrafts(): ProgramSessionDraft[] {
  // 슬롯 구성은 asymptote-blueprint(단일 진실원)에서 가져온다. 각 슬롯의 흐름 메타(coef·amrap·
  // 역할 라벨)를 draft에 실어, 커스터마이즈 시트가 슬롯 역할을 표시하고 저장 시 보존할 수 있게 한다.
  return Object.entries(ASYMPTOTE_SESSIONS).map(([sessionNum, rows]) => {
    const sessionKey = ASYMPTOTE_SESSION_LABELS[Number(sessionNum)] ?? sessionNum;
    return {
      id: uid("session"),
      key: sessionKey,
      exercises: rows.map((row) =>
        createFixedExerciseDraft(row.name, "AUTO", row.target, row.sets, row.reps, {
          role: row.role,
          coef: row.coef,
          amrap: row.amrap,
          sessionKey,
        }),
      ),
    };
  });
}

// gzclp/texas note("T1 main"/"volume day"…)에서 슬롯 역할·시작무게를 만든다.
// 진행키는 sessionKey+슬롯인덱스 기반(`{sessionKey}_s{index}`) 고정 ID — 운동명/note가 바뀌어도
// 진행 정체성이 유지된다(note 리워딩 표류 면역). server의 원본(미-fork) 동적 추론도 이 함수를 재사용한다.
export function buildSlottedLpSlot(
  note: string,
  family: string,
  sessionKey: string,
  index: number,
  startWeightKg: number,
): ProgramSlotMeta {
  const progressionKey = `${sessionKey}_s${index}`;
  const startW = startWeightKg > 0 ? startWeightKg : undefined;
  const n = note.toLowerCase();
  if (family === "gzclp") {
    const tier: "T1" | "T2" | "T3" = n.includes("t1")
      ? "T1"
      : n.includes("t2")
        ? "T2"
        : n.includes("t3")
          ? "T3"
          : index === 0
            ? "T1"
            : index === 1
              ? "T2"
              : "T3";
    const label = tier === "T1" ? "T1 · 메인" : tier === "T2" ? "T2 · 볼륨" : "T3 · 보조";
    return { role: { ko: label, en: tier }, sessionKey, tier, progressionKey, startWeightKg: startW };
  }
  // texas: 요일 역할(볼륨/회복/강도)
  const texasRole: "volume" | "recovery" | "intensity" | undefined = n.includes("volume")
    ? "volume"
    : n.includes("recovery")
      ? "recovery"
      : n.includes("intensity")
        ? "intensity"
        : undefined;
  const label =
    texasRole === "volume"
      ? "볼륨일"
      : texasRole === "recovery"
        ? "회복일"
        : texasRole === "intensity"
          ? "강도일"
          : sessionKey;
  return { role: { ko: label, en: texasRole ?? sessionKey }, sessionKey, texasRole, progressionKey, startWeightKg: startW };
}

/** 정의의 세트 배열 → draft 세트 행. 진행에 쓰이는 값(reps·percent·amrap)과 표시 note만 남긴다. */
function toSetRowDrafts(sets: ManualSet[]): ProgramSetRowDraft[] | null {
  if (!Array.isArray(sets) || sets.length === 0) return null;
  return sets.map((set) => {
    const percent = Number(set?.percent);
    const note = typeof set?.note === "string" ? set.note.trim() : "";
    return {
      reps: Math.max(1, Math.round(Number(set?.reps) || 5)),
      ...(Number.isFinite(percent) && percent > 0 ? { percent } : {}),
      ...(note ? { note } : {}),
      ...(set?.amrap === true ? { amrap: true } : {}),
    };
  });
}

function slottedLpSessionDrafts(sessions: ManualSession[], family: string): ProgramSessionDraft[] {
  return sessions.map((session) => {
    const sessionKey = String(session?.key ?? "").trim() || "D1";
    const items = Array.isArray(session?.items) ? session.items : [];
    return {
      id: uid("session"),
      key: sessionKey,
      exercises: items.map((item, idx: number) => {
        const name =
          String(item?.exerciseName ?? item?.name ?? "").trim() || `Exercise ${idx + 1}`;
        const target = inferProgressionTargetFromExerciseName(name);
        const setRows = Array.isArray(item?.sets) ? item.sets : [];
        const first = setRows[0] ?? {};
        const note = String(first?.note ?? item?.note ?? "");
        const startWeightKg = Number(first?.targetWeightKg) || 0;
        // fork 재편집 시 기존 slot 보존(progressionKey 안정), 원본 seed는 note에서 추론.
        const existing = (item?.slot ?? null) as ProgramSlotMeta | null;
        const slot =
          existing && existing.progressionKey
            ? existing
            : buildSlottedLpSlot(note, family, sessionKey, idx, startWeightKg);
        return createFixedExerciseDraft(
          name,
          "AUTO",
          target,
          Math.max(1, setRows.length || 1),
          Math.max(1, Number(first?.reps) || 5),
          slot,
          // 퍼센트 파생 family만 세트별 구조를 들고 다닌다. gzclp/texas는 세트가 균일해
          // (setCount, reps)만으로 왕복이 되므로 굳이 늘리지 않는다.
          usesPercentDerivedSets(family) ? toSetRowDrafts(setRows) : null,
        );
      }),
    };
  });
}

// Tactical Barbell 세션 draft. Operator/Fighter/Zulu가 같은 엔진을 쓰고 세션 구성만 다르므로,
// 하드코딩된 3일 대신 정의의 variant 클러스터에서 만든다 — 안 그러면 Fighter를 커스터마이즈할 때
// 주 2일 구성이 Operator 주 3일로 바뀐다.
function operatorSessionDrafts(variant?: unknown): ProgramSessionDraft[] {
  const cluster = tacticalBarbellCluster(variant);
  const keys = tacticalBarbellSessionKeys(variant);
  return cluster.map((targets, index) => ({
    id: uid("session"),
    key: keys[index] ?? `D${index + 1}`,
    exercises: targets.map((target) =>
      createFixedExerciseDraft(
        defaultExerciseNameForTarget(target),
        "AUTO",
        target as ProgramProgressionTarget,
      ),
    ),
  }));
}

function sessionKeysFromTargets(targets: string[]): string[] {
  if (targets.length <= 2) return ["A", "B"];
  if (targets.length === 3) return ["A", "B", "C"];
  if (targets.length >= 4) return ["1", "2", "3", "4"];
  return ["A", "B"];
}

export function inferSessionDraftsFromTemplate(template: ProgramTemplate): ProgramSessionDraft[] {
  const definition = toJsonRecord(template.latestVersion?.definition);
  // gzclp/texas: kind=manual이지만 슬롯(tier/요일)별 독립 진행이라, sessionDraftFromManual 대신
  // 슬롯 메타(tier·진행키·시작무게)를 주입하는 전용 빌더를 먼저 탄다.
  const slottedLpFamily = resolveProgramFamily(template);
  if (
    (slottedLpFamily === "gzclp" ||
      slottedLpFamily === "texas-method" ||
      slottedLpFamily === "madcow-5x5" ||
      slottedLpFamily === "nsuns-lp") &&
    Array.isArray(definition?.sessions)
  ) {
    return slottedLpSessionDrafts(definition.sessions, slottedLpFamily);
  }
  if (definition?.kind === "manual" && Array.isArray(definition.sessions)) {
    const mapped = definition.sessions.map(sessionDraftFromManual).filter((entry: ProgramSessionDraft) => entry.key);
    if (mapped.length > 0) return mapped;
  }
  if (isOperatorTemplate(template)) {
    return operatorSessionDrafts(definition?.variant);
  }

  if (definition?.kind === "asymptote") {
    return asymptoteSessionDrafts();
  }

  if (definition?.kind === "531") {
    const modules: string[] = Array.isArray(definition.modules) ? definition.modules as string[] : ["SQUAT", "BENCH", "DEADLIFT", "OHP"];
    const dayLabels = ["D1", "D2", "D3", "D4"];
    const assistance531 = String(definition.assistance ?? "NONE").trim().toUpperCase();
    return modules.slice(0, 4).map((target, i) => {
      const sessionKey = dayLabels[i] ?? `D${i + 1}`;
      const exerciseName = defaultExerciseNameForTarget(target);
      const exercises: ProgramExerciseDraft[] = [
        createFixedExerciseDraft(exerciseName, "AUTO", target as ProgramProgressionTarget, 3, 5, {
          role: { ko: "메인 5/3/1", en: "Main 5/3/1" },
          sessionKey,
          assistance: "main",
        }),
      ];
      if (assistance531 === "FSL") {
        exercises.push(
          createFixedExerciseDraft(exerciseName, "AUTO", target as ProgramProgressionTarget, 5, 5, {
            role: { ko: "보조 · FSL 5×5", en: "Assist · FSL 5×5" },
            sessionKey,
            assistance: "fsl",
          }),
        );
      } else if (assistance531 === "BBB") {
        exercises.push(
          createFixedExerciseDraft(exerciseName, "AUTO", target as ProgramProgressionTarget, 5, 10, {
            role: { ko: "보조 · BBB 5×10", en: "Assist · BBB 5×10" },
            sessionKey,
            assistance: "bbb",
          }),
        );
      }
      return { id: uid("session"), key: sessionKey, exercises };
    });
  }

  const targets = normalizeTargets(definition);
  const keys = sessionKeysFromTargets(targets);
  const sessions = keys.map((key) => ({
    id: uid("session"),
    key,
    exercises: [] as ProgramExerciseDraft[],
  }));

  if (targets.length === 0) {
    sessions[0].exercises.push({
      id: uid("exercise"),
      exerciseName: defaultExerciseNameForTarget(template.name),
      mode: "MARKET",
      marketTemplateSlug: template.slug,
      sets: 5,
      reps: 5,
      note: "",
    });
    return sessions;
  }

  targets.forEach((target, index) => {
    const session = sessions[index % sessions.length];
    session.exercises.push({
      id: uid("exercise"),
      exerciseName: defaultExerciseNameForTarget(target),
      mode: "MARKET",
      marketTemplateSlug: template.slug,
      sets: 5,
      reps: 5,
      note: "",
    });
  });

  return sessions;
}

export function makeSessionKeys(rule: SessionRule): string[] {
  const count = Math.min(7, Math.max(1, Math.floor(rule.count)));
  return Array.from({ length: count }, (_, index) => String(index + 1));
}

export function reconcileSessionsByKeys(
  current: ProgramSessionDraft[],
  nextKeys: string[],
): ProgramSessionDraft[] {
  const byKey = new Map(current.map((entry) => [entry.key, entry]));
  return nextKeys.map((key) => {
    const existing = byKey.get(key);
    if (existing) return existing;
    return {
      id: uid("session"),
      key,
      exercises: [],
    };
  });
}

export function createEmptyExerciseDraft(
  defaultSlug: string | null = null,
  rowType: ProgramRowType | null = null,
): ProgramExerciseDraft {
  const operatorDefaults = rowType && isOperatorAutoRowType(rowType) ? resolveOperatorExerciseDefaults(rowType) : null;
  return {
    id: uid("exercise"),
    exerciseName: "",
    mode: defaultSlug ? "MARKET" : "MANUAL",
    marketTemplateSlug: defaultSlug,
    rowType,
    progressionTarget: null,
    sets: operatorDefaults?.sets ?? 3,
    reps: operatorDefaults?.reps ?? 8,
    note: "",
  };
}

export function moveExerciseBetweenSessions(
  sessions: ProgramSessionDraft[],
  sourceSessionId: string,
  sourceExerciseId: string,
  targetSessionId: string,
  targetIndex: number,
): ProgramSessionDraft[] {
  const sourceSession = sessions.find((session) => session.id === sourceSessionId);
  if (!sourceSession) return sessions;
  const moving = sourceSession.exercises.find((exercise) => exercise.id === sourceExerciseId);
  if (!moving) return sessions;

  const cleaned = sessions.map((session) => {
    if (session.id !== sourceSessionId) return session;
    return {
      ...session,
      exercises: session.exercises.filter((exercise) => exercise.id !== sourceExerciseId),
    };
  });

  return cleaned.map((session) => {
    if (session.id !== targetSessionId) return session;
    const next = [...session.exercises];
    const insertIndex = Math.max(0, Math.min(targetIndex, next.length));
    next.splice(insertIndex, 0, moving);
    return {
      ...session,
      exercises: next,
    };
  });
}

export function reorderExercises(
  sessions: ProgramSessionDraft[],
  sessionId: string,
  sourceExerciseId: string,
  targetExerciseId: string,
): ProgramSessionDraft[] {
  return sessions.map((session) => {
    if (session.id !== sessionId) return session;
    const sourceIndex = session.exercises.findIndex((exercise) => exercise.id === sourceExerciseId);
    const targetIndex = session.exercises.findIndex((exercise) => exercise.id === targetExerciseId);
    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return session;
    const next = [...session.exercises];
    const [moving] = next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, moving);
    return {
      ...session,
      exercises: next,
    };
  });
}

/**
 * 세트별 구조를 그대로 되살린다 — 단, 편집기에서 손대지 않았을 때만.
 *
 * 편집기는 운동당 (세트 수, reps) 두 숫자만 노출하므로, 사용자가 그 값을 바꿨는지는
 * 보존해 둔 행과 비교해서만 알 수 있다. 세트 수가 달라졌거나 reps가 첫 행과 달라졌으면
 * 사용자가 명시적으로 바꾼 것이므로 균일 처방으로 되돌린다(편집이 조용히 무시되는 것보다 낫다).
 */
function preservedSetRows(exercise: ProgramExerciseDraft) {
  const rows = exercise.setRows;
  if (!Array.isArray(rows) || rows.length === 0) return null;
  if (rows.length !== Math.max(1, exercise.sets)) return null;
  if (Math.max(1, Math.round(exercise.reps)) !== Math.max(1, Math.round(rows[0]!.reps))) return null;

  return rows.map((row, index) => ({
    setNumber: index + 1,
    reps: Math.max(1, Math.round(row.reps)),
    // 무게는 슬롯 기준무게(startWeightKg/TM)×percent로 처방이 계산하므로 0으로 둔다.
    targetWeightKg: 0,
    ...(row.percent !== undefined ? { percent: row.percent } : {}),
    ...(row.note ? { note: row.note } : {}),
    ...(row.amrap === true ? { amrap: true } : {}),
  }));
}

function uniformSetRows(exercise: ProgramExerciseDraft, note: string | undefined) {
  return Array.from({ length: Math.max(1, exercise.sets) }, (_, index) => ({
    setNumber: index + 1,
    reps: Math.max(1, Math.round(exercise.reps)),
    targetWeightKg: 0,
    note,
  }));
}

/** 세션 고정 정의가 따로 적어 둔 주당 횟수(Texas Method 격주). 없으면 null. */
export function templateSessionsPerWeek(template: ProgramTemplate): number | null {
  const def = toJsonRecord(template.latestVersion?.definition);
  if (def?.kind !== "manual") return null;
  const value = Number(toJsonRecord(def.schedule)?.sessionsPerWeek);
  return value > 0 ? value : null;
}

export function toManualDefinition(
  sessions: ProgramSessionDraft[],
  options?: { operatorStyle?: boolean; programFamily?: string | null; sessionsPerWeek?: number | null },
) {
  // 여러 주가 한 진행 키를 이어 쓰는 슬롯(Texas Method 격주)에서 한 주의 운동만 바꾸면, 서로 다른 운동이
  // 무게를 나눠 쓰게 된다. 뒤쪽 슬롯을 자기 자리 키로 떼어 낸다. 운동별 공유 키(EX_)는 대상이 아니다.
  const nameByKey = new Map<string, string>();
  const ownedSlot = (slot: ProgramSlotMeta, name: string, sessionKey: string, index: number): ProgramSlotMeta => {
    const key = slot.progressionKey;
    if (!key || !/_s\d+$/.test(key)) return slot;
    const owner = nameByKey.get(key);
    if (owner !== undefined && owner !== name) return { ...slot, progressionKey: `${sessionKey}_s${index}` };
    nameByKey.set(key, name);
    return slot;
  };
  const normalized: ManualDefinitionSession[] = sessions.map((session) => ({
    key: session.key,
    name: `Session ${session.key}`,
    items: session.exercises.map((exercise, index) => {
      const fallbackNote =
        exercise.note.trim() ||
        (exercise.mode === "MARKET" && exercise.marketTemplateSlug
          ? `based-on:${exercise.marketTemplateSlug}`
          : undefined);

      return {
        exerciseName: exercise.exerciseName.trim() || "Unnamed Exercise",
        role: "MAIN" as const,
        rowType: exercise.rowType ?? undefined,
        progressionTarget: exercise.progressionTarget ?? undefined,
        slot: exercise.slot
          ? ownedSlot(exercise.slot, exercise.exerciseName.trim(), session.key, index)
          : undefined,
        sets: preservedSetRows(exercise) ?? uniformSetRows(exercise, fallbackNote),
      };
    }),
  }));

  const sessionsPerWeek = Number(options?.sessionsPerWeek);
  const keepsRotation = sessionsPerWeek > 0 && normalized.length % sessionsPerWeek === 0;

  return {
    kind: "manual",
    ...(keepsRotation ? { schedule: { sessionsPerWeek } } : {}),
    operatorStyle: options?.operatorStyle === true,
    programFamily: options?.programFamily ?? undefined,
    sessions: normalized,
  };
}

export function hasAtLeastOneExercise(sessions: ProgramSessionDraft[]) {
  return sessions.some((session) => session.exercises.length > 0);
}

export function makeForkSlug(prefix: string) {
  const sanitized = prefix
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  const timestamp = Date.now().toString(36);
  return `${sanitized || "custom-program"}-${timestamp}`;
}
