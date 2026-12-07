import test from "node:test";
import assert from "node:assert/strict";
import { prepareLectureReviewDraft as draft } from "./lecture-review-intake.mjs";

const a = "00000000-0000-0000-0000-000000000001";
const b = "00000000-0000-0000-0000-000000000002";
const c = "00000000-0000-0000-0000-000000000003";
const lectureId = "00000000-0000-0000-0000-000000000010";
const source = { projectId: "philosophy", lectureId, state: "completed",
  subjects: [{ id: a, kind: "term" }, { id: b, kind: "philosopher" }, { id: c, kind: "work" }] };
const question = { kind: "short-answer", subjectId: a, concept: "harmonia", skill: "term-recall",
  prompt: "調和を表す語を一つ答えてください。", answers: ["ハルモニア", "ハルモニア。"] };
const second = { ...question, subjectId: b, concept: "philolaus", prompt: "知られるものが持つものは？", answers: ["数"] };

test("creates stable draft output without mutating the inputs", () => {
  const candidates = structuredClone([question, second]);
  assert.deepEqual(draft(source, candidates, []), draft(source, candidates.toReversed(), []));
  assert.deepEqual(candidates, [question, second]);
  const result = draft(source, candidates, []);
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].answers.length, 1);
  assert.equal(result.state, "draft-only");
  assert.equal(result.fingerprint.length, 64);
  assert.equal(result.key, "lecture-review-v1:philosophy:" + lectureId);
});
test("blocks unfinished, missing or unknown lecture state", () => {
  for (const state of ["incomplete", "unknown", null])
    assert.deepEqual(draft({ ...source, state }, [question], []).items, []);
});
test("holds unsupported subject, absent direct relation and discussion", () => {
  assert.deepEqual(draft(source, [{ ...question, subjectId: c },
    { ...question, subjectId: lectureId }, { kind: "discussion", body: "private" }], []).held.map((h) => h.reason),
    ["unsupported-subject-kind", "not-directly-related", "discussion-only"]);
});
test("does not replace trusted exercise IDs or an already registered subject", () => {
  const r = draft(source, [question, second], [
    { exerciseId: "philosophy.harmonia.term-recall", scopeSubjectId: c },
    { exerciseId: "philosophy.existing.term-recall", scopeSubjectId: b },
  ]);
  assert.equal(r.items.length, 0);
  assert.deepEqual(r.held.map((h) => h.reason), ["already-registered", "already-registered"]);
});
test("holds both copies of a duplicate subject or prompt", () => {
  for (const variant of [{ ...question }, { ...second, prompt: question.prompt }]) {
    const r = draft(source, [question, variant], []);
    assert.equal(r.items.length, 0);
    assert.equal(r.held.length, 2);
  }
});
test("does not echo unknown fields, malformed input, or empty normalized answers", () => {
  const r = draft(source, [{ ...question, learnerReply: "do-not-export" },
    { ...question, answers: ["。。"] }, { ...question, prompt: "one\ntwo" }], []);
  assert.equal(r.items.length, 0);
  assert.ok(!JSON.stringify(r).includes("do-not-export"));
  assert.throws(() => draft({ ...source, transcript: "do-not-export" }, [], []));
});
