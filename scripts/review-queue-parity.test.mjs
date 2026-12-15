import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";

register(new URL("./phase5a-3b-test-hooks.mjs", import.meta.url));
const { loadReviewAvailability } = await import("../src/lib/review/availability.ts");
const { loadGraphPractice } = await import("../src/lib/review/registry.ts");
const { getStudyProject } = await import("../src/lib/projects/registry.ts");
const { philosophyObjectiveRegistry } = await import("../src/lib/review/philosophy-objective-registry.ts");

const project = getStudyProject("philosophy");
const objectives = philosophyObjectiveRegistry.slice(0, 2);
const legacy = Array.from({ length: 14 }, (_, i) => "legacy-" + String(i).padStart(2, "0"));
const rich = (value) => ({ rich_text: [{ plain_text: value }] });
const past = "2000-01-01T00:00:00.000Z", future = "2099-01-01T00:00:00.000Z";
const ids = [...objectives.map(item => item.scopeSubjectId), ...legacy];
const prefix = "https://localhost.invalid/rest/v1/rpc/";
const termSource = "3b0d2793-4134-8016-8c60-000b7db6e6e4";
const lectureSource = "3b0d2793-4134-80d7-8954-000b3aa060ba";
const page = (id, properties) => ({ object: "page", id, url: "https://example.invalid/notion/" + id, properties });
const terms = ids.map((id, i) => page(id, { "用語": rich("語句-" + i), "定義": rich("論点と用語の対応を確認するための記述 " + i) }));
const lecture = page("completed-lecture", { "講義タイトル": rich("受講済のテスト講義"), "状態": { status: { name: "受講済" } },
  "📚 用語辞典": { type: "relation", relation: ids.map(id => ({ id })), has_more: false },
});
const schedule = (item, when) => ({ project_id: "philosophy", objective_id: item.objectiveId, srs_epoch: item.srsEpoch, due_at: when });
const state = (id, when) => ({ item_id: id, last_grade: "good", repetitions: 2, due_at: when });
const cards = objectives.map(item => ({ projectId: "philosophy", id: item.scopeSubjectId, exerciseId: item.exerciseId,
  kind: "knowledge", persistenceKind: "versioned-pilot" }));

function fixture(t, options = {}) {
  const env = { ...process.env };
  t.after(() => { process.env = env; });
  process.env.NOTION_TOKEN = "fixture-notion";
  process.env.SUPABASE_URL = "https://localhost.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-service";
  process.env.SUPABASE_PUBLISHABLE_KEY = "fixture-legacy";
  process.env.STUDY_GRAPH_APP_TOKEN = "fixture-token";
  process.env.STUDY_GRAPH_LEARNER_ID = "11111111-1111-4111-8111-111111111111";
  process.env.STUDY_GRAPH_PHILOSOPHY_PILOT_ISSUANCE_ENABLED = options.projectPaused ? "false" : "true";
  process.env.STUDY_GRAPH_OBJECTIVE_V2_ISSUANCE_ENABLED = options.issuerPaused ? "false" : "true";
  let issuanceCalls = 0;
  const unknowns = [];
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = String(input);
    if (url.startsWith("https://api.notion.com/")) {
      if (url.includes(lectureSource)) return Response.json({ object: "list", results: [lecture], has_more: Boolean(options.badCursor), next_cursor: null });
      if (url.includes(termSource)) return Response.json({ object: "list", results: terms, has_more: false, next_cursor: null });
      return Response.json({ object: "list", results: [], has_more: false, next_cursor: null });
    }
    if (url === prefix + "study_graph_objective_review_schedule") {
      return options.scheduleUnavailable ? new Response(null, { status: 503 }) : Response.json([schedule(objectives[0], past)]);
    }
    if (url === prefix + "study_graph_review_states") {
      const rows = options.legacyFuture ? legacy.map(id => state(id, future)) : [state(legacy[0], future), state(legacy[1], past)];
      return options.legacyUnavailable ? new Response(null, { status: 503 }) : Response.json(rows);
    }
    unknowns.push(url);
    throw new Error("fixture rejected non-read-only request");
  });
  t.after(() => assert.deepEqual(unknowns, []));
  return {
    read: () => loadReviewAvailability(project),
    getIssuanceCalls: () => issuanceCalls,
    session: () => loadGraphPractice(project, { issuePhilosophyCards: async () => {
      issuanceCalls += 1;
      // DB issuance is its own authority; in the stable fixture the due and
      // unseen rows both issue. During a pause it returns no new instance.
      return options.issuerPaused ? [] : cards;
    } }),
  };
}

test("stable queue: Today and session agree through exact 12-cap, curriculum order and legacy due-first order", async t => {
  const f = fixture(t);
  const today = await f.read();
  assert.deepEqual([today.status, today.due, today.new, today.practice, today.nextDueAt], ["ready",2,10,0,future]);
  assert.equal(f.getIssuanceCalls(), 0, "Today must perform no issuance");
  const session = await f.session();
  const shown = session.cards.map(card => card.id);
  assert.deepEqual(shown, [...cards.map(card => card.id), ...legacy.slice(1,11)]);
  assert.equal(shown.length, today.due + today.new);
});

test("falling back on legacy state is uncounted practice, not unseen or all due", async t => {
  const f = fixture(t, { projectPaused: true, legacyUnavailable: true });
  const today = await f.read();
  assert.deepEqual([today.status, today.due, today.new, today.practice], ["unavailable",null,null,12]);
  const session = await f.session();
  assert.equal(session.persistence, "fallback");
  assert.deepEqual(session.cards.map(card => card.id), ids.slice(0,12));
  assert.equal(f.getIssuanceCalls(), 0);
});

test("an issuer pause does not switch the registered Objective subjects back to legacy", async t => {
  const f = fixture(t, { issuerPaused: true, legacyFuture: true });
  const today = await f.read();
  assert.deepEqual([today.status, today.due, today.new, today.pausedObjectives, today.nextDueAt], ["paused",0,0,true,future]);
  assert.equal((await f.session()).cards.length, 0);
});

test("an incomplete source cursor supplies neither a due count nor a session", async t => {
  const f = fixture(t, { badCursor: true });
  const today = await f.read();
  assert.deepEqual([today.status, today.due, today.new], ["unavailable",null,null]);
  const session = await f.session();
  assert.equal(session.session.emptyReason, "scope-unavailable");
  assert.equal(session.cards.length, 0);
  assert.equal(f.getIssuanceCalls(), 0);
});

test("unobserved Objective schedule is unknown, never converted into new cards by Today", async t => {
  const f = fixture(t, { scheduleUnavailable: true });
  const today = await f.read();
  assert.deepEqual([today.status, today.due, today.new], ["unavailable",null,null]);
  assert.equal(f.getIssuanceCalls(), 0);
  // Opening a session separately is permitted to recover; the issuer rechecks.
  assert.equal((await f.session()).cards.length, 12);
});

test("mixed failed legacy read stays distinct from two readable Objective candidates", async t => {
  const f = fixture(t, { legacyUnavailable: true });
  const today = await f.read();
  assert.deepEqual([today.status, today.due, today.new, today.practice], ["unavailable",null,null,10]);
  const session = await f.session();
  assert.equal(session.persistence, "supabase");
  assert.deepEqual(session.cards.map(card => card.id), [...cards.map(card => card.id), ...legacy.slice(0,10)]);
});
