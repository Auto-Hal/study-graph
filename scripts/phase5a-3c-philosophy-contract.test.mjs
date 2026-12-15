import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const queuePlan = read("src/lib/review/graph-review-queue.ts");
const registry = read("src/lib/review/philosophy-objective-registry.ts");
const review = read("src/lib/review/registry.ts");
const dispatch = read("src/lib/review/pilot-attempt-dispatch.ts");
const runtime = read("src/lib/review/philosophy-pilot-runtime.ts");

test("trusted Objective order and legacy exclusion precede legacy scheduling", () => {
  const order = ["PHILOSOPHY_THALES_EXERCISE_ID", "PHILOSOPHY_ARCHE_EXERCISE_ID", "PHILOSOPHY_ANAXIMENES_EXERCISE_ID"];
  let last = -1;
  for (const id of order) {
    const next = registry.indexOf(`exerciseId: ${id}`);
    assert.ok(next > last);
    last = next;
  }
  assert.ok(queuePlan.indexOf("const excludedIds =") < queuePlan.indexOf("const legacyCards = graphLegacyCandidates"));
  assert.match(review, /\.\.\.philosophyCards, \.\.\.legacyCards/);
  assert.match(review, /\.slice\(0, plan\.sessionSize\)/);
  assert.match(queuePlan, /const sessionSize = project\.review\.sessionSize/);
  assert.match(runtime, /prepareReviewExercises\(philosophyObjectiveRegistry\.filter/);
  assert.match(runtime, /objective_not_due/);
});

test("accepted receipt is recovered before persisted project dispatch", () => {
  assert.ok(dispatch.indexOf("recoverAcceptedPilotAttempt(request)") < dispatch.indexOf("resolveObjectiveInstanceArchive("));
  assert.match(dispatch, /getPhilosophyObjectiveByExerciseId\(persisted\.exercise_id\)/);
  assert.doesNotMatch(dispatch, /request\.projectId|body\.projectId/);
});

test("migration inventory includes the additive reader and preserves offline protocols", () => {
  assert.equal(readdirSync(new URL("../supabase/migrations/", import.meta.url)).filter((name) => name.endsWith(".sql")).length, 25);
  assert.match(read("src/lib/review/offline/attempt-outbox.ts"), /ATTEMPT_OUTBOX_DB_VERSION = 1/);
  assert.match(read("src/lib/review/offline/model-core.ts"), /OFFLINE_RECEIPT_DESCRIPTOR_VERSION = 1/);
  assert.doesNotMatch(runtime, /p_srs_plan|legacyReviewAttemptId/);
});
