/** Pure, fixture-first compatibility audit; this is not a migration writer. */
type Project = "kuzushiji" | "western-art-history" | "philosophy";
type Target = Readonly<{ project: Project; objectiveId: string; epoch: number }>;
type Legacy = Readonly<{
  itemId: string;
  projects: readonly Project[];
  dueAt: string;
  lastReviewedAt: string;
  intervalDays: number;
  repetitions: number;
  lastGrade: "again" | "hard" | "good" | "easy";
  completeEvidence: boolean;
  attempts: readonly Readonly<{ exerciseId: string | null; immutableHash: string | null }>[];
}>;
type Binding = Readonly<{ itemId: string; exerciseId: string; immutableHash: string; target: Target }>;
const key = (target: Target) => JSON.stringify([target.project, target.objectiveId, target.epoch]);
const sha256 = /^[0-9a-f]{64}$/;

/** Only reviewed exact immutable matches can become candidates. No production
 * route calls this function and no state, receipt or history is changed. */
export function auditLegacyCutover(input: Readonly<{
  legacy: readonly Legacy[];
  reviewedBindings: readonly Binding[];
  activeObjectives: readonly Target[];
}>) {
  const active = new Set(input.activeObjectives.map(key));
  const bindings = new Map<string, Binding[]>();
  const owners = new Map<string, Set<string>>();
  const counts = new Map<string, number>();
  for (const row of input.legacy) counts.set(row.itemId, (counts.get(row.itemId) ?? 0) + 1);
  for (const binding of input.reviewedBindings) {
    bindings.set(binding.itemId, [...(bindings.get(binding.itemId) ?? []), binding]);
    const target = key(binding.target);
    const set = owners.get(target) ?? new Set<string>();
    set.add(binding.itemId);
    owners.set(target, set);
  }
  return [...input.legacy].sort((a,b) => a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0).map(row => {
    const reject = (reason: string) => ({ itemId: row.itemId, status: "retain-legacy" as const, reason });
    if (counts.get(row.itemId) !== 1) return reject("duplicate-legacy-state");
    const candidates = bindings.get(row.itemId) ?? [];
    if (candidates.length !== 1) return reject("ambiguous-or-unmapped");
    const binding = candidates[0];
    if (row.projects.length !== 1 || row.projects[0] !== binding.target.project) return reject("source-project-uncertain");
    const target = key(binding.target);
    if (owners.get(target)?.size !== 1) return reject("target-overlap");
    if (active.has(target)) return { itemId: row.itemId, status: "retain-existing-v2" as const, target: { ...binding.target } };
    if (!binding.exerciseId.trim() || !binding.target.objectiveId.trim() || !Number.isSafeInteger(binding.target.epoch) || binding.target.epoch < 1
        || !Number.isFinite(Date.parse(row.dueAt)) || !Number.isFinite(Date.parse(row.lastReviewedAt))
        || !Number.isSafeInteger(row.repetitions) || row.repetitions < 0
        || !Number.isSafeInteger(row.intervalDays) || row.intervalDays < 0) return reject("invalid-schedule");
    if (!row.completeEvidence || !row.attempts.length) return reject("incomplete-evidence");
    if (!sha256.test(binding.immutableHash) || row.attempts.some(attempt =>
      attempt.exerciseId !== binding.exerciseId || attempt.immutableHash !== binding.immutableHash,
    )) return reject("mixed-or-unversioned-practice");
    return {
      itemId: row.itemId, status: "candidate-for-manual-verification" as const, target: { ...binding.target },
      legacySchedule: { dueAt: row.dueAt, lastReviewedAt: row.lastReviewedAt, intervalDays: row.intervalDays,
        repetitions: row.repetitions, lastGrade: row.lastGrade },
    };
  });
}
