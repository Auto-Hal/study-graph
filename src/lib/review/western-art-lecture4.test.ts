import assert from "node:assert/strict";
import { test } from "node:test";
import { westernArtLecture4Objectives, WESTERN_ART_LECTURE4_ID } from "./exercises/western-art-lecture4.ts";
import { westernArtObjectiveRegistry, getWesternArtObjectiveByExerciseId } from "./western-art-objective-registry.ts";
import { gradeExerciseRevision } from "./exercises/attempt.ts";
import { buildGraphScopeSnapshot } from "./scope.ts";
import type { GraphData } from "../graph/types.ts";

test("Lecture 4 adds eight distinct linked short-answer Objectives without modifying the original seven", () => {
  assert.equal(westernArtLecture4Objectives.length, 8);
  assert.deepEqual(westernArtObjectiveRegistry.slice(7, 15), westernArtLecture4Objectives);
  assert.equal(new Set(westernArtObjectiveRegistry.map(e => e.exerciseId)).size, westernArtObjectiveRegistry.length);
  assert.equal(new Set(westernArtObjectiveRegistry.map(e => e.scopeSubjectId)).size, westernArtObjectiveRegistry.length);
  for (const entry of westernArtLecture4Objectives) {
    assert.equal(getWesternArtObjectiveByExerciseId(entry.exerciseId), entry);
    assert.equal(entry.objectiveBinding.revisionContentHash, entry.revision.contentHash);
    assert.equal(entry.srsEpoch, 1);
    assert.equal(entry.revisionPayload.sources[0]?.url, "https://app.notion.com/p/" + WESTERN_ART_LECTURE4_ID.replaceAll("-", ""));
    for (const answer of entry.revisionPayload.answerSpec.acceptedAnswers) {
      assert.equal(gradeExerciseRevision(entry.revisionPayload, answer).isCorrect, true);
    }
    assert.equal(gradeExerciseRevision(entry.revisionPayload, "誤答").isCorrect, false);
  }
});
test("Lecture 4 requires a dated directly related Notion subject", () => {
  const graph: GraphData & { mode: "notion" } = {
    projectId: "western-art-history", mode: "notion",
    nodes: westernArtLecture4Objectives.map(entry => ({
      id: entry.scopeSubjectId, kind: "term", label: entry.objectiveDefinition.target,
      reviewText: entry.revisionPayload.explanation.summary, meta: "", href: null, notionUrl: entry.scopeSubjectUrl,
    })),
    edges: [], scope: { sourceState: "ready", anchors: [{
      id: WESTERN_ART_LECTURE4_ID, completion: "unknown", date: "2026-12-12",
      directRelations: westernArtLecture4Objectives.map(entry => ({ nodeId: entry.scopeSubjectId, kind: "term" })),
    }] },
  };
  const ready = buildGraphScopeSnapshot("western-art-history", graph, new Date("2026-12-13T00:00:00Z"));
  const future = buildGraphScopeSnapshot("western-art-history", graph, new Date("2026-12-11T00:00:00Z"));
  for (const entry of westernArtLecture4Objectives) {
    assert.equal(ready.decisions[entry.scopeSubjectId].status, "eligible");
    assert.equal(future.decisions[entry.scopeSubjectId].status, "ineligible");
  }
});
