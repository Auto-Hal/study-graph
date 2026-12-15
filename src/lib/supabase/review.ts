import "server-only";

import type { ReviewItemKind } from "@/src/lib/review/types";
import { getObjectiveRuntimeConfig } from "./objective-runtime";

export type ReviewGrade = "again" | "hard" | "good" | "easy";

export type ReviewState = {
  item_id: string;
  item_kind: ReviewItemKind;
  last_grade: ReviewGrade;
  repetitions: number;
  interval_days: number;
  last_reviewed_at: string;
  due_at: string;
};

/**
 * A schedule observation is deliberately separate from the snapshot
 * candidate set.  `fallback` means the server schedule could not be read;
 * it does not mean that every candidate is due.
 */
export type ReviewScheduleState = Readonly<{
  states: readonly ReviewState[];
  persistence: "supabase" | "fallback";
}>;

export type ReviewAttempt = {
  id: number;
  item_id: string;
  item_kind: ReviewItemKind;
  grade: ReviewGrade;
  previous_interval_days: number;
  interval_days: number;
  reviewed_at: string;
  due_at: string;
};

type RecordReviewResult = { due_at: string; interval_days: number; repetitions: number };

const DEFAULT_SUPABASE_URL = "https://uhckdhdkywhsqjcquvyj.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ElvBv2EvS6jlN-Zd3P5GVA_SYV1Hztc";

function config() {
  const url = process.env.SUPABASE_URL ?? DEFAULT_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? DEFAULT_SUPABASE_PUBLISHABLE_KEY;
  const token = process.env.STUDY_GRAPH_APP_TOKEN ?? process.env.StudyGraph_APP_TOKEN;
  if (!token) return null;
  return { url: url.replace(/\/$/, ""), key, token };
}

export function isReviewPersistenceConfigured() { return config() !== null; }

async function callRpc<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const current = config();
  if (!current) throw new Error("Study Graph review persistence is not configured");
  const response = await fetch(`${current.url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: current.key, Authorization: `Bearer ${current.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_token: current.token, ...body }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Supabase RPC ${name} failed (${response.status}): ${await response.text()}`);
  return (await response.json()) as T;
}

export async function getReviewStates(): Promise<ReviewState[]> { return callRpc<ReviewState[]>("study_graph_review_states", {}); }
export async function getReviewHistory(limit = 50): Promise<ReviewAttempt[]> { return callRpc<ReviewAttempt[]>("study_graph_review_history", { p_limit: Math.max(1, Math.min(Math.trunc(limit), 100)) }); }

/** Read the authoritative schedule without requiring a candidate list first. */
export async function loadReviewScheduleState(): Promise<ReviewScheduleState> {
  if (!isReviewPersistenceConfigured()) return { states: [], persistence: "fallback" };
  try {
    return { states: await getReviewStates(), persistence: "supabase" };
  } catch (error) {
    console.error("Study Graph: review schedule fetch failed", error);
    return { states: [], persistence: "fallback" };
  }
}

/** Filter a snapshot candidate set using only an authoritative schedule. */
export function filterDueReviewItems<T extends { id: string }>(
  items: readonly T[],
  schedule: ReviewScheduleState,
  now = Date.now(),
): T[] {
  if (schedule.persistence !== "supabase") return [];
  const statesById = new Map(schedule.states.map((state) => [state.item_id, state]));
  return items.filter((item) => {
    const state = statesById.get(item.id);
    return !state || new Date(state.due_at).getTime() <= now;
  });
}

export async function getDueReviewItems<T extends { id: string }>(items: T[]) {
  const schedule = await loadReviewScheduleState();
  // Preserve the historical fallback contract for existing session callers:
  // they receive the candidate list when persistence is unavailable. Landing
  // pages use `filterDueReviewItems` directly and keep the due state unknown.
  return {
    items: schedule.persistence === "supabase" ? filterDueReviewItems(items, schedule) : items,
    persistence: schedule.persistence,
  };
}

export class LegacyReviewConflictError extends Error {}

export async function recordReviewAttempt(input: {
  attemptId?: string;
  itemId: string;
  itemKind: ReviewItemKind;
  grade: ReviewGrade;
  exerciseId: string;
  answerType: "text" | "single-choice";
  answerText: string;
  isCorrect: boolean;
  responseMs: number;
  usedHint: boolean;
}) {
  const fields = {
    p_item_id: input.itemId,
    p_item_kind: input.itemKind,
    p_grade: input.grade,
    p_exercise_id: input.exerciseId,
    p_answer_type: input.answerType,
    p_answer_text: input.answerText,
    p_is_correct: input.isCorrect,
    p_response_ms: input.responseMs,
    p_used_hint: input.usedHint,
  };
  let rows: RecordReviewResult[];
  if (input.attemptId === undefined) {
    // Older clients do not know an attempt identity. Keep their existing path.
    rows = await callRpc<RecordReviewResult[]>("study_graph_record_review", fields);
  } else {
    const legacy = config();
    if (!legacy) throw new Error("Legacy review persistence unavailable");
    const runtime = getObjectiveRuntimeConfig();
    const response = await fetch(`${runtime.url}/rest/v1/rpc/study_graph_record_legacy_review_once`, {
      method: "POST",
      headers: { apikey: runtime.serviceRoleKey, Authorization: `Bearer ${runtime.serviceRoleKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_token: legacy.token, p_attempt_id: input.attemptId, ...fields }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (response.status === 409) throw new LegacyReviewConflictError("legacy_attempt_conflict");
    if (!response.ok) throw new Error(`Legacy review write failed (${response.status})`);
    rows = await response.json() as RecordReviewResult[];
  }
  const result = rows[0];
  if (!result) throw new Error("Supabase did not return the updated review state");
  return result;
}
