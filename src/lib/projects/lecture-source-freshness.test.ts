import test from "node:test";
import assert from "node:assert/strict";
import { createLectureProbeCache, hasLectureSourceUpdate, LECTURE_SOURCE_PROBE_INTERVAL_MS } from "./lecture-source-freshness.ts";

const since = "2026-12-07T12:00:00.000Z";
const sourceId = "3b0d2793-4134-80d7-8954-000b3aa060ba";
const token = "isolated-fixture";
const page = { object: "page", last_edited_time: "2026-12-07T12:01:00.000Z" };

test("bounded official query detects an edit after the last full snapshot started", async () => {
  const result = await hasLectureSourceUpdate({ token, sourceId, since, request: async (url, options) => {
    assert.equal(String(url), `https://api.notion.com/v1/data_sources/${sourceId}/query`);
    assert.equal(options?.method, "POST");
    assert.deepEqual(JSON.parse(String(options?.body)), {
      page_size: 1, filter: { timestamp: "last_edited_time", last_edited_time: { after: since } },
    });
    return Response.json({ object: "list", results: [page], has_more: true });
  } });
  assert.equal(result, true);
});

test("a verified empty result is unchanged; unavailable or inconsistent results fail closed", async () => {
  assert.equal(await hasLectureSourceUpdate({ token, sourceId, since,
    request: async () => Response.json({ object: "list", results: [], has_more: false }) }), false);
  for (const response of [
    Response.json({}, { status: 403 }),
    Response.json({ object: "list", results: [], has_more: true }),
    Response.json({ object: "list", results: [{ ...page, last_edited_time: since }], has_more: false }),
    Response.json({ object: "list", results: [{ ...page, last_edited_time: null }], has_more: false }),
  ]) await assert.rejects(hasLectureSourceUpdate({ token, sourceId, since, request: async () => response }));
});

test("coalesces a project probe but allows a new source snapshot or another project", async () => {
  let now = 123;
  let calls = 0;
  const check = createLectureProbeCache(async () => { calls++; return true; }, () => now);
  const a = check("philosophy", since);
  assert.equal(check("philosophy", since), a);
  await a;
  assert.equal(calls, 1);
  await check("kuzushiji", since);
  await check("philosophy", page.last_edited_time);
  assert.equal(calls, 3);
  now += LECTURE_SOURCE_PROBE_INTERVAL_MS;
  await check("philosophy", page.last_edited_time);
  assert.equal(calls, 4);
});
