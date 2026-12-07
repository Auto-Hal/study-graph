import { createContentRelease, createContentReleaseManifest, createExerciseRevision, getExerciseRevisionPayload } from "./revision.ts";
import type { ExerciseDefinition } from "./types.ts";
import type { PhilosophyObjectiveEntry } from "../philosophy-objective-registry.ts";

export const PHILOSOPHY_PYTHAGOREAN_LECTURE_ID = "42fd2793-4134-8164-8312-cee21196b352";
const notionUrl = (id: string) => "https://app.notion.com/p/" + id.replaceAll("-", "");
const facts = [
  {
    "exerciseId": "philosophy.pythagorean-school.term-recall",
    "subjectId": "42fd2793-4134-81bb-89d7-e5b5ba049855",
    "prompt": "数・比例・調和を重視し、魂の輪廻も説いた古代ギリシアの哲学的・宗教的伝統を何と呼びますか。",
    "answers": [
      "ピュタゴラス派"
    ],
    "front": "数と比例をめぐる学派",
    "explanation": "古代ギリシアのピュタゴラス派は数・比例・調和を重視した伝統です。後代の学派の主張をすべてピュタゴラス本人に帰すことはできません。"
  },
  {
    "exerciseId": "philosophy.harmonia.term-recall",
    "subjectId": "42fd2793-4134-8169-837a-c8c574c3443a",
    "prompt": "フィロラオスが限定するものと無限定なものを結びつける原理とした「調和」をギリシア語由来のカタカナで答えてください。",
    "answers": [
      "ハルモニア"
    ],
    "front": "限定と無限定",
    "explanation": "フィロラオスの議論では、異なる要素である限定するものと無限定なものが、ハルモニアによって結びつきます。"
  },
  {
    "exerciseId": "philosophy.tetractys.term-recall",
    "subjectId": "42fd2793-4134-812a-856d-cceabefcbffd",
    "prompt": "ピュタゴラス派が重視した、1・2・3・4を三角形状に配置する四つ組の名称を答えてください。",
    "answers": [
      "テトラクテュス",
      "テトラクティス"
    ],
    "front": "1・2・3・4の三角形",
    "explanation": "テトラクテュスは1・2・3・4を三角形状に配置したもので、その和は10です。"
  },
  {
    "exerciseId": "philosophy.metempsychosis.term-recall",
    "subjectId": "42fd2793-4134-8109-bae4-db364986fd2b",
    "prompt": "魂が肉体の死後も存続し、別の身体に移るという思想を漢字で答えてください。",
    "answers": [
      "輪廻転生"
    ],
    "front": "魂と身体",
    "explanation": "輪廻転生は、魂が死後に別の身体へ移るという考えです。"
  },
  {
    "exerciseId": "philosophy.philolaus.number-recall",
    "subjectId": "42fd2793-4134-8180-b456-e4d8e679da8d",
    "prompt": "フィロラオスの断片B4によれば、知られるものはすべて何を持つとされますか。漢字一文字で答えてください。",
    "answers": [
      "数"
    ],
    "front": "フィロラオス断片B4",
    "explanation": "断片B4は知られるものは数を持つと述べます。すべてが数そのものであるという存在論的な主張とは区別します。"
  },
  {
    "exerciseId": "philosophy.mathematical-realism.term-recall",
    "subjectId": "42fd2793-4134-8132-aa52-f80da3047a30",
    "prompt": "数学的真理や対象が人間の認識から独立して成立することを認める立場を何と呼びますか。",
    "answers": [
      "数学的実在論"
    ],
    "front": "数学的真理の独立性",
    "explanation": "数学的実在論は、数学的対象や真理が人間の認識から独立して成立すると認める立場です。世界のすべてが数から成るという主張とは別です。"
  },
  {
    "exerciseId": "philosophy.ontology.term-recall",
    "subjectId": "42fd2793-4134-8184-abe9-e23080fbdf6b",
    "prompt": "何が存在するか、存在の根本的構造は何かを問う哲学の分野は何ですか。",
    "answers": [
      "存在論"
    ],
    "front": "何が存在するか",
    "explanation": "存在論は、何が存在し、それがどのような根本構造を持つかを問います。"
  },
  {
    "exerciseId": "philosophy.epistemology.term-recall",
    "subjectId": "42fd2793-4134-81c5-9218-ca0839bc6176",
    "prompt": "知識の成立条件や根拠、可能性と限界を問う哲学の分野は何ですか。",
    "answers": [
      "認識論"
    ],
    "front": "知識はいかに成立するか",
    "explanation": "認識論は、知識の根拠や成立条件、可能性と限界を問います。"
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
      { kind: "text-reference", title: "04_ピュタゴラス派――世界は「数」でできているのか", url: notionUrl(PHILOSOPHY_PYTHAGOREAN_LECTURE_ID), attribution: "Study Graph Notion 講義 4" },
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

export const philosophyPythagoreanObjectives = Object.freeze(facts.map(build));
