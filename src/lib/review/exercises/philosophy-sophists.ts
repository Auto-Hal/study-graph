import { createContentRelease, createContentReleaseManifest, createExerciseRevision, getExerciseRevisionPayload } from "./revision.ts";
import type { ExerciseDefinition } from "./types.ts";
import type { PhilosophyObjectiveEntry } from "../philosophy-objective-registry.ts";

export const PHILOSOPHY_SOPHIST_LECTURE_ID = "445d2793-4134-816f-aca2-f1d3f18ef274";
const notionUrl = (id: string) => "https://app.notion.com/p/" + id.replaceAll("-", "");
const facts = [
  {
    "exerciseId": "philosophy.nomos.term-recall",
    "subjectId": "445d2793-4134-81cc-bf89-eff269b3fb3e",
    "prompt": "ピュシスと対比される、法や慣習を指すギリシア語をカタカナで答えてください。",
    "answers": [
      "ノモス"
    ],
    "front": "慣習と法制度",
    "explanation": "ノモス：社会で形成される法律・慣習・規範。明示的な合意を必要としない。"
  },
  {
    "exerciseId": "philosophy.sophist.term-recall",
    "subjectId": "445d2793-4134-81bb-a4c3-ea09dc3a598e",
    "prompt": "前5世紀に弁論や政治的卓越性を教えた職業的知識人の総称をカタカナで答えてください。",
    "answers": [
      "ソフィスト",
      "ソフィステス"
    ],
    "front": "教育と説得",
    "explanation": "ソフィスト：前5世紀を中心に弁論や政治的卓越性などを教えた知識人。共通の教説を持つ集団ではない。"
  },
  {
    "exerciseId": "philosophy.arete.term-recall",
    "subjectId": "445d2793-4134-81fb-a6a9-c8e41e607eb9",
    "prompt": "徳、卓越性を意味する古代ギリシア語をカタカナで答えてください。",
    "answers": [
      "アレテー",
      "アレテ"
    ],
    "front": "市民教育",
    "explanation": "アレテー：人や物がその働きにおいて示す卓越性。文脈により徳。"
  },
  {
    "exerciseId": "philosophy.procedural-justice.term-recall",
    "subjectId": "445d2793-4134-81c3-9f07-e43e86bd73cc",
    "prompt": "意思決定の過程が公正かに着目する正義を何と呼びますか。",
    "answers": [
      "手続的正義",
      "手続き的正義"
    ],
    "front": "情報格差と交渉条件",
    "explanation": "手続的正義：意思決定の手続きの公正さに着目する。"
  },
  {
    "exerciseId": "philosophy.substantive-justice.term-recall",
    "subjectId": "445d2793-4134-8121-be05-ffd5a6da3a6e",
    "prompt": "制度の内容や結果の公正さを重視する正義を何と呼びますか。",
    "answers": [
      "実質的正義"
    ],
    "front": "分配の評価",
    "explanation": "実質的正義：制度の内容や結果が公正かを問う。"
  },
  {
    "exerciseId": "philosophy.negative-duty.term-recall",
    "subjectId": "445d2793-4134-81c3-a7cd-f31a6f436eec",
    "prompt": "他者を傷つけないなど、特定の行為を控える義務を何と呼びますか。",
    "answers": [
      "消極的義務",
      "消極的な義務"
    ],
    "front": "生命を奪わない",
    "explanation": "消極的義務：他者に危害を加えないなど特定の行為を控える義務。"
  },
  {
    "exerciseId": "philosophy.positive-duty.term-recall",
    "subjectId": "445d2793-4134-8187-9a94-d5810d9f33dc",
    "prompt": "困窮者を援助するなど、何かをすることを求める義務を何と呼びますか。",
    "answers": [
      "積極的義務",
      "積極的な義務"
    ],
    "front": "困窮者の救済",
    "explanation": "積極的義務：援助など特定の行為を求める義務。"
  },
  {
    "exerciseId": "philosophy.supererogation.term-recall",
    "subjectId": "445d2793-4134-817b-833c-d6b744731dc2",
    "prompt": "義務を超えて行う称賛に値する善行を何と呼びますか。",
    "answers": [
      "超義務的行為",
      "超義務行為",
      "超義務的な行為"
    ],
    "front": "寄付と道徳的責任",
    "explanation": "超義務的行為：義務の範囲を超え、称賛に値する善行。"
  }
] as const;

function build(fact: (typeof facts)[number]): PhilosophyObjectiveEntry {
  const { exerciseId, subjectId, prompt, answers, front, explanation } = fact;
  const scopeSubjectUrl = notionUrl(subjectId);
  const definition: ExerciseDefinition = {
    schemaVersion: 1, projectId: "philosophy", domain: "philosophy",
    exerciseId, objectiveId: exerciseId, exerciseVersion: 1,
    skill: "recall", category: "ancient-greek-philosophy", prompt, front, stimuli: [],
    answerSpec: { type: "text", acceptedAnswers: [...answers] },
    gradingSpec: { strategyId: "legacy-text-v1", strategyVersion: 1, normalization: "review-session-ja-v1" },
    explanation: { summary: explanation },
    sources: [
      { kind: "text-reference", title: "05_ソフィスト①――ピュシスとノモス、価値は自然か約束か", url: notionUrl(PHILOSOPHY_SOPHIST_LECTURE_ID), attribution: "Study Graph Notion 講義 5" },
      { kind: "text-reference", title: "講義の関連項目", url: scopeSubjectUrl, attribution: "Study Graph Notion" },
    ],
    provenance: { status: "curated", approvedFrom: "manual-curation" },
    origin: "curated", status: "approved",
    relatedKnowledgeBindings: [{ source: "notion", externalId: subjectId, role: "scope-subject" }],
  };
  const revision = createExerciseRevision(definition, new Map(), null);
  return {
    exerciseId, objectiveId: exerciseId, scopeSubjectId: subjectId, scopeSubjectUrl, srsEpoch: 1,
    revision, revisionPayload: getExerciseRevisionPayload(revision),
    contentRelease: createContentRelease(createContentReleaseManifest([revision])),
    objectiveDefinition: {
      projectId: "philosophy", objectiveId: exerciseId, objectiveVersion: 1,
      title: front, target: answers[0], action: "講義で学んだ語を短答する",
      responseMode: "recall", conditions: "テキストのみ。選択肢・ヒントなし。",
      successCriterion: "登録済みの表記のいずれかと review-session-ja-v1 正規化後に一致する",
    },
    objectiveBinding: { revisionContentHash: revision.contentHash, objectiveId: exerciseId, objectiveVersion: 1, evidenceUse: "srs" },
  };
}

export const philosophySophistObjectives = Object.freeze(facts.map(build));
