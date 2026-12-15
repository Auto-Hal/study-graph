import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import pg from "pg";
import { capture, isolatedAdmin, withDisposableDatabase } from "./backups/restore.mjs";
import { register } from "node:module";

register(new URL("./phase5a-3b-test-hooks.mjs", import.meta.url));
const { POST } = await import("../app/api/review/attempt/route.ts");
const token = "isolated-legacy-retry-fixture";
const rpc = "public.study_graph_record_legacy_review_once";
const signature = rpc + "(text,uuid,text,text,text,text,text,text,boolean,integer,boolean)";
const query = "select * from " + rpc + "($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)";
const item = "isolated-retry-item";
const answer = "回答\n「履歴」";
const payload = { attemptId: randomUUID(), itemId: item, itemKind: "knowledge", grade: "good",
  exerciseId: "isolated-review-exercise", answerType: "text", answerText: answer, isCorrect: true, responseMs: 120, usedHint: false };
const fields = r => [r.p_token, r.p_attempt_id, r.p_item_id, r.p_item_kind, r.p_grade,
  r.p_exercise_id, r.p_answer_type, r.p_answer_text, r.p_is_correct, r.p_response_ms, r.p_used_hint];

async function serviceQuery(client, statement, values, role = "service_role") {
  assert.ok(role === "service_role" || role === "anon");
  await client.query("begin; set local role " + role);
  try {
    const rows = (await client.query(statement, values)).rows;
    await client.query("commit");
    return rows;
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}
await withDisposableDatabase(async (client, database) => {
  await client.query("insert into private.study_graph_config(key,value) values ('app_token_sha256',$1)", [createHash("sha256").update(token).digest("hex")]);
  for (const role of ["anon","authenticated","service_role"]) {
    const permissions = (await client.query(`
      select has_function_privilege($1,$2,'execute') as fn,
             has_table_privilege($1,'private.legacy_review_retry_receipts','select,insert,update,delete') as rt
    `, [role,signature])).rows[0];
    assert.deepEqual(permissions, { fn: role === "service_role", rt: false });
  }
  const environment = { ...process.env };
  const fetchBefore = globalThis.fetch;
  process.env.SUPABASE_URL = "https://test-only.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-role-key";
  process.env.STUDY_GRAPH_LEARNER_ID = "11111111-1111-4111-8111-111111111111";
  process.env.STUDY_GRAPH_APP_TOKEN = token;
  let dropOnce = true;
  let rpcBody;
  let returned;
  globalThis.fetch = async (url, init) => {
    assert.ok(String(url).startsWith("https://test-only.invalid/rest/v1/rpc/"));
    rpcBody = JSON.parse(init.body);
    if (String(url).endsWith("/study_graph_record_review")) {
      assert.equal(rpcBody.p_attempt_id, undefined);
      const values = fields(rpcBody); values.splice(1,1);
      return Response.json(await serviceQuery(client, "select * from public.study_graph_record_review($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)", values, "anon"));
    }
    assert.ok(String(url).endsWith("/study_graph_record_legacy_review_once"));
    assert.equal(init.headers.Authorization, "Bearer fixture-role-key");
    try {
      const rows = await serviceQuery(client, query, fields(rpcBody));
      if (dropOnce) { returned = rows[0]; dropOnce = false; throw new Error("fixture simulates response lost after commit"); }
      return Response.json(rows);
    } catch (error) {
      if (error.code === "23505") return Response.json({ code: error.code }, { status: 409 });
      throw error;
    }
  };
  const send = body => POST(new Request("https://study-graph.test/api/review/attempt", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  try {
    assert.equal((await send({ ...payload, attemptId: "invalid" })).status, 400);
    assert.equal((await send(payload)).status, 500);
    const retried = await send(payload);
    assert.equal(retried.status, 200);
    assert.deepEqual(await retried.json(), { saved: true, persistence: "supabase", dueAt: returned.due_at.toISOString(), intervalDays: 2, repetitions: 1 });
    const firstBody = { ...rpcBody };
    assert.equal((await send({ ...payload, grade: "hard" })).status, 409);
    await assert.rejects(serviceQuery(client, query, fields({ ...firstBody, p_token: "incorrect" })), /unauthorized/);
    assert.deepEqual((await client.query("select repetitions,interval_days from public.review_state where item_id = $1", [item])).rows, [{ repetitions: 1, interval_days: 2 }]);
    assert.deepEqual((await client.query("select answer_text from public.review_attempts where item_id = $1", [item])).rows, [{ answer_text: answer }]);

    // Two overlapping transactions with a new UUID: the second waits and
    // returns the same receipt without extending the schedule a second time.
    const dbUrl = isolatedAdmin(); dbUrl.pathname = "/" + database;
    const second = new pg.Client(dbUrl.toString()); await second.connect();
    try {
      const next = fields({ ...firstBody, p_attempt_id: randomUUID() });
      await client.query("begin; set local role service_role");
      const newReceipt = (await client.query(query, next)).rows;
      const replay = serviceQuery(second, query, next);
      await client.query("commit");
      assert.deepEqual(await replay, newReceipt);
    } finally { await second.end(); }
    const history = (await client.query("select count(*)::int as total from public.review_attempts where item_id = $1", [item])).rows[0];
    assert.equal(history.total, 2);
    assert.equal((await client.query("select repetitions from public.review_state where item_id = $1", [item])).rows[0].repetitions, 2);
    const old = await send({ ...payload, itemId: "isolated-old-client", attemptId: undefined });
    assert.equal(old.status, 200);
    assert.equal((await old.json()).saved, true);
    const captured = (await capture(client)).tables["private.legacy_review_retry_receipts"];
    assert.equal(captured.length, 2);
    assert.ok(captured.every(receipt => /^[0-9a-f]{64}$/.test(receipt.request_hash) && !("answer_text" in receipt)));
  } finally {
    process.env = environment;
    globalThis.fetch = fetchBefore;
  }
});
console.log("Legacy retry: route → PostgreSQL lost response, overlap, conflict, privileges, old caller and backup assertions passed.");
