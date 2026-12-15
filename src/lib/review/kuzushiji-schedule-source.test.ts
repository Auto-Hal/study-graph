import assert from "node:assert/strict";
import { test } from "node:test";
import { getKuzushijiDashboard, type KuzushijiDashboard } from "../notion/kuzushiji.ts";
import { getStudyProject } from "../projects/registry.ts";
import { kuzushijiVisualCandidates } from "./candidates.ts";
import { KUZUSHIJI_PILOT_SCOPE_SUBJECT_ID as anchor } from "./exercises/kuzushiji-pilot.ts";
import { buildKuzushijiScopeSnapshot } from "./scope.ts";

const project = getStudyProject("kuzushiji")!;
const character = { id: anchor, url: "#", glyph: "あ", reading: "あ", mother: "安", category: "", mastery: "学習中", importance: "", errorCount: 0, lastReviewedAt: null };

test("scheduled visual review uses the fixed eligible anchor independently of the display queue", () => {
  const data: KuzushijiDashboard = { mode: "notion", sourceState: "ready", lectures: [], mistakes: [],
    characters: [{ ...character, id: "different-reading-match" }, character],
    reviewQueue: Array.from({ length: 12 }, (_, i) => ({ kind: "mistake", id: "m" + i, label: "誤読", reason: "再出題" })),
  };
  const selected = (input: KuzushijiDashboard) => kuzushijiVisualCandidates(project, input, buildKuzushijiScopeSnapshot(input)).map(item => item.id);
  assert.deepEqual(selected(data), [anchor]);
  assert.deepEqual(selected({ ...data, characters: [{ ...character, id: "different-reading-match" }] }), []);
  assert.deepEqual(selected({ ...data, characters: [{ ...character, mastery: "未学習" }] }), []);
  assert.deepEqual(selected({ ...data, mode: "demo", sourceState: "unavailable" }), []);
});

test("read all pages before producing ready Scope, and reject incomplete or cyclic pagination", async (t) => {
  const token = process.env.NOTION_TOKEN;
  t.after(() => { if (token === undefined) delete process.env.NOTION_TOKEN; else process.env.NOTION_TOKEN = token; });
  process.env.NOTION_TOKEN = "fixture-only";
  const characterSource = "4a9814ba-7c44-47ec-8c46-e5d558a62085";
  const rich = (value: string) => ({ rich_text: [{ plain_text: value }] });
  const page = { object: "page", id: anchor, url: "#", properties: {
    "文字": rich("あ"), "読み": rich("あ"), "習得状態": { select: { name: "学習中" } },
  } };
  const first = [0, 1, 2].map(i => ({ ...page, id: "not-the-anchor-" + i }));
  let mode: "ok" | "cycle" | "incomplete" = "ok";
  const cursors: unknown[] = [];
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!String(input).includes(characterSource)) return Response.json({ results: [], has_more: false });
    const body = JSON.parse(String(init?.body));
    cursors.push(body.start_cursor);
    if (!body.start_cursor) return Response.json({ results: first, has_more: true, next_cursor: mode === "incomplete" ? null : "p2" });
    return Response.json({ results: [page], has_more: mode === "cycle", next_cursor: mode === "cycle" ? "p2" : null });
  });
  const data = await getKuzushijiDashboard();
  assert.equal(data.sourceState, "ready");
  assert.deepEqual(cursors, [undefined, "p2"]);
  assert.deepEqual(kuzushijiVisualCandidates(project, data, buildKuzushijiScopeSnapshot(data)).map(item => item.id), [anchor]);
  mode = "incomplete";
  assert.equal((await getKuzushijiDashboard()).sourceState, "unavailable");
  mode = "cycle";
  assert.equal((await getKuzushijiDashboard()).sourceState, "unavailable");
});
