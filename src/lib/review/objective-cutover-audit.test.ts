import assert from "node:assert/strict";
import { test } from "node:test";
import { auditLegacyCutover } from "./objective-cutover-audit.ts";

const target = { project: "philosophy", objectiveId: "candidate", epoch: 1 } as const;
const binding = { itemId: "legacy-item", exerciseId: "legacy-exercise", immutableHash: "a".repeat(64), target };
const schedule = { dueAt: "2026-12-23T00:00:00.123456Z", lastReviewedAt: "2026-12-01T00:00:00.123456Z",
  intervalDays: 22, repetitions: 3, lastGrade: "good" } as const;
const row = { ...schedule, itemId: binding.itemId, projects: ["philosophy"] as const, completeEvidence: true,
  attempts: [{ exerciseId: binding.exerciseId, immutableHash: binding.immutableHash }] };
const run = (legacy: Parameters<typeof auditLegacyCutover>[0]["legacy"] = [row], reviewedBindings = [binding], activeObjectives: typeof target[] = []) =>
  auditLegacyCutover({ legacy, reviewedBindings, activeObjectives });

test("one reviewed equivalence preserves exact due timestamp, interval and repetitions without mutation", () => {
  const before = structuredClone(row);
  assert.deepEqual(run(), [{ itemId: row.itemId, status: "candidate-for-manual-verification", target, legacySchedule: schedule }]);
  assert.deepEqual(row, before);
});
test("retain an existing Objective; never replace its state with a legacy schedule", () => {
  assert.deepEqual(run([row], [binding], [target]), [{ itemId: row.itemId, status: "retain-existing-v2", target }]);
});
test("retain legacy on absent, ambiguous, incomplete, and unversioned evidence", () => {
  assert.equal(run([row], [])[0].status, "retain-legacy");
  assert.equal(run([{ ...row, completeEvidence: false }])[0].status, "retain-legacy");
  assert.equal(run([{ ...row, projects: ["philosophy", "western-art-history"] }])[0].status, "retain-legacy");
  assert.equal(run([{ ...row, attempts: [...row.attempts, { exerciseId: null, immutableHash: null }] }])[0].status, "retain-legacy");
});
test("two distinct legacy items may not claim one Objective", () => {
  const other = { ...row, itemId: "another-legacy-item" };
  assert.deepEqual(run([row, other], [binding, { ...binding, itemId: other.itemId }]),
    [other, row].map(item => ({ itemId: item.itemId, status: "retain-legacy", reason: "target-overlap" })));
});
