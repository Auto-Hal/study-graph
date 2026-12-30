import assert from "node:assert/strict";
import { test } from "node:test";
import { westernArtLecture5Objectives, WESTERN_ART_LECTURE5_ID } from "./exercises/western-art-lecture5.ts";
import { westernArtObjectiveRegistry, getWesternArtObjectiveByExerciseId } from "./western-art-objective-registry.ts";
import { gradeExerciseRevision } from "./exercises/attempt.ts";
import { buildGraphScopeSnapshot } from "./scope.ts";
import type { GraphData } from "../graph/types.ts";

test("Lecture 5 adds eight distinct linked short-answer Objectives without modifying the first fifteen", () => {
  assert.equal(westernArtLecture5Objectives.length, 8);
  assert.deepEqual(westernArtObjectiveRegistry.slice(15, 23), westernArtLecture5Objectives);
  assert.equal(new Set(westernArtObjectiveRegistry.map(e => e.exerciseId)).size, westernArtObjectiveRegistry.length);
  assert.equal(new Set(westernArtObjectiveRegistry.map(e => e.scopeSubjectId)).size, westernArtObjectiveRegistry.length);
  for (const entry of westernArtLecture5Objectives) {
    assert.equal(getWesternArtObjectiveByExerciseId(entry.exerciseId), entry);
    assert.equal(entry.objectiveBinding.revisionContentHash, entry.revision.contentHash);
    assert.equal(entry.srsEpoch, 1);
    assert.equal(entry.revisionPayload.sources[0]?.url, "https://app.notion.com/p/" + WESTERN_ART_LECTURE5_ID.replaceAll("-", ""));
    for (const answer of entry.revisionPayload.answerSpec.acceptedAnswers) {
      assert.equal(gradeExerciseRevision(entry.revisionPayload, answer).isCorrect, true);
    }
    assert.equal(gradeExerciseRevision(entry.revisionPayload, "誤答").isCorrect, false);
  }
});
test("Lecture 5 requires a dated directly related Notion subject", () => {
  const graph: GraphData & { mode: "notion" } = {
    projectId: "western-art-history", mode: "notion",
    nodes: westernArtLecture5Objectives.map(entry => ({
      id: entry.scopeSubjectId, kind: "term", label: entry.objectiveDefinition.target,
      reviewText: entry.revisionPayload.explanation.summary, meta: "", href: null, notionUrl: entry.scopeSubjectUrl,
    })),
    edges: [], scope: { sourceState: "ready", anchors: [{
      id: WESTERN_ART_LECTURE5_ID, completion: "unknown", date: "2026-12-30",
      directRelations: westernArtLecture5Objectives.map(entry => ({ nodeId: entry.scopeSubjectId, kind: "term" })),
    }] },
  };
  const ready = buildGraphScopeSnapshot("western-art-history", graph, new Date("2026-12-31T00:00:00Z"));
  const future = buildGraphScopeSnapshot("western-art-history", graph, new Date("2026-12-29T00:00:00Z"));
  for (const entry of westernArtLecture5Objectives) {
    assert.equal(ready.decisions[entry.scopeSubjectId].status, "eligible");
    assert.equal(future.decisions[entry.scopeSubjectId].status, "ineligible");
  }
});
