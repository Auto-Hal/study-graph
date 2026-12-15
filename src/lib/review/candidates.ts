import "server-only";

import type { KuzushijiDashboard, ReviewItem } from "@/src/lib/notion/kuzushiji";
import type { GraphData } from "@/src/lib/graph/types";
import type { StudyProjectDefinition } from "@/src/lib/projects/registry";
import type { ReviewState } from "@/src/lib/supabase/review";
import type { ReviewCard } from "./types";
import type { ScopeSnapshot } from "./scope";
import { eligibleNodeIds } from "./scope";
import { createDomainExercise } from "./domain-exercises";
import { createKuzushijiPilotReviewCard } from "./exercises/kuzushiji-adapter";
import { KUZUSHIJI_PILOT_SCOPE_SUBJECT_ID } from "./exercises/kuzushiji-pilot.ts";

/** Shared by the read-only entry and the session; no archive/instance creation. */
export function kuzushijiVisualCandidates(project: StudyProjectDefinition, data: KuzushijiDashboard, scope: ScopeSnapshot): ReviewItem[] {
  // The display queue is capped and prioritizes reading mistakes. It does not
  // authorize (or suppress) this scheduled Objective. Use the same fixed
  // curriculum subject as offline issuance, not another character read あ.
  if (data.mode !== "notion" || scope.projectId !== project.id || scope.sourceState !== "ready") return [];
  const character = data.characters.find(({ id }) => id === KUZUSHIJI_PILOT_SCOPE_SUBJECT_ID);
  if (!character || scope.decisions[character.id]?.status !== "eligible") return [];
  const item: ReviewItem = {
    id: character.id,
    kind: "character",
    label: character.glyph || character.reading || "文字",
    reason: [character.mastery, character.importance ? `重要度${character.importance}` : ""].filter(Boolean).join("・"),
  };
  return createKuzushijiPilotReviewCard(project, character, item) ? [item] : [];
}

export function graphLegacyCandidates(input: {
  project: StudyProjectDefinition;
  graph: GraphData;
  scope: ScopeSnapshot;
  excludedIds: readonly string[];
  states: readonly ReviewState[];
  persisted: boolean;
}) {
  const ids = new Set(eligibleNodeIds(input.scope));
  for (const id of input.excludedIds) ids.delete(id);
  const kinds = new Set(input.project.review.eligibleKinds);
  const states = new Map(input.states.map((state) => [state.item_id, state]));
  return input.graph.nodes.filter((node) => ids.has(node.id) && kinds.has(node.kind))
    .map((node) => {
      const state = input.persisted ? states.get(node.id) : undefined;
      const card = createDomainExercise(input.project, input.graph, node, state, ids);
      return { card, state };
    })
    .filter((entry): entry is { card: ReviewCard; state: ReviewState | undefined } => Boolean(entry.card))
    .sort((a, b) => {
      // Tracked due items precede unseen, as in the existing Graph session.
      const rank = (state: ReviewState | undefined) => !state ? Infinity : Date.parse(state.due_at);
      return (rank(a.state) - rank(b.state)) || 0;
    });
}
