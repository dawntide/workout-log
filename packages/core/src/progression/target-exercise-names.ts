import { mapExerciseNameToTarget } from "@workout/core/strength-engine/target-mapping";

/**
 * 진행 타깃별 실제 종목명 — 프로그램 정의(DSL)에 적힌 종목에서 읽는다.
 *
 * 같은 타깃이 프로그램마다 다른 종목이다. PULL이 대표적으로, Operator·Asymptote는
 * 중량 풀업이고 Greyskull·PPL은 바벨 로우다. 화면이 타깃 키만 보고 "풀업"이라
 * 부르거나 맨몸 운동으로 취급하면 바벨 로우 플랜에서 틀린다.
 *
 * 규칙: 정의 안의 `exerciseName`을 모두 훑어 타깃별로 모은다. 항목에
 * `progressionTarget`이 있으면 그것을, 없으면 종목명 매핑을 쓴다. 한 타깃에 종목이
 * 정확히 하나일 때만 결과에 싣는다 — 둘 이상이면 어느 쪽이라 말할 수 없으니 뺀다.
 * 모듈만 있고 종목이 적혀 있지 않은 정의(Operator 등)는 빈 결과다.
 */
export function progressionExerciseNamesFromDefinition(definition: unknown): Record<string, string> {
  const namesByTarget = new Map<string, Set<string>>();

  const visit = (node: unknown, depth: number) => {
    if (depth > 8 || !node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const child of node) visit(child, depth + 1);
      return;
    }
    const record = node as Record<string, unknown>;
    const name = typeof record.exerciseName === "string" ? record.exerciseName.trim() : "";
    if (name) {
      const explicit = String(record.progressionTarget ?? "").trim().toUpperCase();
      const target = explicit || mapExerciseNameToTarget(name);
      if (target) {
        const set = namesByTarget.get(target) ?? new Set<string>();
        set.add(name);
        namesByTarget.set(target, set);
      }
    }
    for (const value of Object.values(record)) visit(value, depth + 1);
  };

  visit(definition, 0);

  const out: Record<string, string> = {};
  for (const [target, names] of namesByTarget) {
    if (names.size === 1) out[target] = [...names][0]!;
  }
  return out;
}
