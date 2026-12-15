import assert from "node:assert/strict";
import { test } from "node:test";
import { completeLectureRelation } from "./lecture-relation.ts";

test("a complete short relation does not make another Notion request", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => { throw new Error("unexpected read"); });
  const page = { id: "notion-page", url: "#", properties: {
    terms: { type: "relation", id: "property", relation: [{ id: "known" }], has_more: false },
  } };
  assert.deepEqual(await completeLectureRelation(page, "terms", "fixture"), ["known"]);
  assert.deepEqual(await completeLectureRelation(page, "missing-property", "fixture"), []);
  assert.equal(fetch.mock.callCount(), 0);
});

test("a truncated lecture relation includes the tail or fails without using a partial Scope", async (t) => {
  const page = { id: "notion-page", url: "#", properties: {
    terms: { type: "relation", id: "property", relation: [{ id: "first" }], has_more: true },
  } };
  const relationItem = (id: string) => ({ object: "property_item", id: "property", type: "relation", relation: { id } });
  let omitCursor = false;
  const fetch = t.mock.method(globalThis, "fetch", async (input: string | URL) => {
    const url = new URL(input);
    assert.equal(url.pathname, "/v1/pages/notion-page/properties/property");
    const cursor = url.searchParams.get("start_cursor");
    return Response.json({ object: "list", type: "property_item",
      property_item: { id: "property", type: "relation", relation: {} },
      results: cursor === "p2" ? [relationItem("after-inline-cap")] : [relationItem("first")],
      has_more: cursor !== "p2", next_cursor: cursor === "p2" || omitCursor ? null : "p2",
    });
  });
  assert.deepEqual(await completeLectureRelation(page, "terms", "fixture"), ["first", "after-inline-cap"]);
  assert.equal(fetch.mock.callCount(), 2);
  omitCursor = true;
  await assert.rejects(completeLectureRelation(page, "terms", "fixture"), /pagination/);
});
