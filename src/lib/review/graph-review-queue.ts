import "server-only";
import type { StudyProjectDefinition } from "../projects/registry.ts";
import type { ReviewState } from "../supabase/review.ts";
import type { ReviewCandidate } from "./availability-core.ts";
import { graphLegacyCandidates } from "./candidates.ts";
import type { ReviewGraphPracticeSource } from "./graph-practice-source.ts";
import { philosophyObjectiveRegistry, philosophyObjectiveScopeSubjectIds } from "./philosophy-objective-registry.ts";
import { isGraphObjectiveInScope, type ScopeSnapshot } from "./scope.ts";
import { westernArtObjectiveRegistry, westernArtObjectiveScopeSubjectIds } from "./western-art-objective-registry.ts";

/** Transient read model only. This never issues a question, reads an authority
 * endpoint, retries an attempt, or writes state. The session's issuer still
 * rechecks fresh Scope and its own current DB authority before writing. */
export function planGraphReviewQueue(input: {
  project: StudyProjectDefinition;
  graph: ReviewGraphPracticeSource;
  scope: ScopeSnapshot;
  states: readonly ReviewState[];
  legacyReady: boolean;
  subjectOn: boolean;
  now: number;
}) {
  const { project, graph, scope, states, legacyReady, subjectOn, now } = input;
  const sessionSize = project.review.sessionSize;
  const philosophy = project.id === "philosophy";
  const registry = philosophy ? philosophyObjectiveRegistry : westernArtObjectiveRegistry;
  // A subject assigned to an enabled Objective does not fall back to legacy,
  // even when its assignment is out of scope or v2 globally paused.
  const excludedIds = subjectOn ? philosophy ? philosophyObjectiveScopeSubjectIds : westernArtObjectiveScopeSubjectIds : [];
  const legacyCards = graphLegacyCandidates({ project, graph, scope, excludedIds, states, persisted: legacyReady });
  const canIssueObjective = subjectOn && graph.mode === "notion" && scope.sourceState === "ready";
  const objectiveCandidates: ReviewCandidate[] = canIssueObjective
    ? registry.filter((entry) => isGraphObjectiveInScope(scope, project.id, entry.scopeSubjectId))
      .map((entry) => ({ kind: "objective", id: entry.objectiveId, epoch: entry.srsEpoch }))
    : [];
  return {
    sessionSize,
    canIssueObjective,
    objectiveCandidates,
    // Keep future and unreadable schedule entries in the observation so Today
    // can preserve next due and unavailable status. These are not issued.
    legacyObservations: legacyCards.map(({ card, state }) => ({
      candidate: { kind: "legacy" as const, id: card.id }, dueAt: state?.due_at ?? null,
    })),
    legacyCardsForSession: legacyCards.filter(({ state }) => !state || Date.parse(state.due_at) <= now)
      .map(({ card }) => card).slice(0, sessionSize),
  };
}
