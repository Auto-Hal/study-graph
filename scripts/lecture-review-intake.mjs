import { createHash } from "node:crypto";
import { normalizeLegacyTextV1 } from "../src/lib/review/exercises/attempt.ts";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const slug = /^[a-z][a-z0-9-]{0,48}$/;
const eligibleKinds = new Set(["term", "philosopher"]);
const blank = /[\p{Cc}\p{Cf}<>]/u;
const normalized = normalizeLegacyTextV1;
const exact = (obj, keys) => obj && typeof obj === "object" && !Array.isArray(obj)
  && Object.keys(obj).length === keys.length && keys.every((key) => Object.hasOwn(obj, key));
const line = (s, max) => typeof s === "string" && s.length <= max && s.trim() === s && s.length > 0 && !blank.test(s);
const isId = (s) => typeof s === "string" && uuid.test(s);

/**
 * Authoring only. source is a private projection from a fresh Notion read, not
 * a field accepted from the drafting model. Never pass learner prose here.
 * The candidate list is supplied by the lesson assistant; it is never executed.
 * The result never authorizes issuance, deployment, or any external mutation.
 */
export function prepareLectureReviewDraft(source, candidates, existing) {
  if (!exact(source, ["projectId", "lectureId", "state", "subjects"])
    || source.projectId !== "philosophy" || !isId(source.lectureId)
    || !Array.isArray(source.subjects)) throw new Error("Invalid source projection");
  if (!Array.isArray(candidates) || candidates.length > 20) throw new Error("Invalid candidate batch");
  if (!Array.isArray(existing) || existing.some((item) =>
    !item || !isId(item.scopeSubjectId) || !line(item.exerciseId, 180))) throw new Error("Invalid registry");
  const key = "lecture-review-v1:" + source.projectId + ":" + source.lectureId;
  if (source.state !== "completed") return { key, state: "blocked", reason: "lecture-not-confirmed", items: [], held: [] };

  const subjects = new Map();
  for (const s of source.subjects) {
    if (!exact(s, ["id", "kind"]) || !isId(s.id) || typeof s.kind !== "string" || subjects.has(s.id)) {
      throw new Error("Invalid related subject");
    }
    subjects.set(s.id, s.kind);
  }
  const existingIds = new Set(existing.map((entry) => entry.exerciseId));
  const existingSubjects = new Set(existing.map((entry) => entry.scopeSubjectId));
  const rows = [];
  const held = [];
  for (const [index, c] of candidates.entries()) {
    const hold = (reason) => held.push({ candidate: index + 1, reason });
    if (!c || typeof c !== "object") { hold("invalid-candidate"); continue; }
    if (c.kind === "discussion") { hold("discussion-only"); continue; }
    if (!exact(c, ["kind", "subjectId", "concept", "skill", "prompt", "answers"])
      || c.kind !== "short-answer" || !isId(c.subjectId)
      || typeof c.concept !== "string" || !slug.test(c.concept)
      || typeof c.skill !== "string" || !slug.test(c.skill)
      || !line(c.prompt, 360) || !Array.isArray(c.answers) || !c.answers.length || c.answers.length > 8
      || c.answers.some((answer) => !line(answer, 80) || !normalized(answer))) { hold("invalid-candidate"); continue; }
    if (!subjects.has(c.subjectId)) { hold("not-directly-related"); continue; }
    if (!eligibleKinds.has(subjects.get(c.subjectId))) { hold("unsupported-subject-kind"); continue; }
    const exerciseId = [source.projectId, c.concept, c.skill].join(".");
    if (existingIds.has(exerciseId) || existingSubjects.has(c.subjectId)) { hold("already-registered"); continue; }
    // Reject all candidates in a collision group; don't prefer the first model answer.
    rows.push({ index, exerciseId, subjectId: c.subjectId, prompt: c.prompt,
      answers: [...new Map([...c.answers].sort().map((answer) => [normalized(answer), answer])).values()] });
  }
  const ids = new Map();
  const subjectIds = new Map();
  const prompts = new Map();
  for (const r of rows) {
    ids.set(r.exerciseId, (ids.get(r.exerciseId) ?? 0) + 1);
    subjectIds.set(r.subjectId, (subjectIds.get(r.subjectId) ?? 0) + 1);
    const promptKey = normalized(r.prompt);
    prompts.set(promptKey, (prompts.get(promptKey) ?? 0) + 1);
  }
  const items = rows.flatMap(({ index, ...r }) => {
    if (ids.get(r.exerciseId) > 1 || subjectIds.get(r.subjectId) > 1 || prompts.get(normalized(r.prompt)) > 1) {
      held.push({ candidate: index + 1, reason: "duplicate-candidate" });
      return [];
    }
    return [r];
  }).sort((a, b) => (a.exerciseId < b.exerciseId ? -1 : a.exerciseId > b.exerciseId ? 1 : 0));
  const fingerprint = createHash("sha256").update(JSON.stringify({ key, items })).digest("hex");
  return { key, state: "draft-only", fingerprint, items, held: held.sort((a, b) => a.candidate - b.candidate) };
}
