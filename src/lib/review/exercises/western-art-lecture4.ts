import { createContentRelease, createContentReleaseManifest, createExerciseRevision, getExerciseRevisionPayload } from "./revision.ts";
import type { ExerciseDefinition } from "./types.ts";
import type { WesternArtObjectiveEntry } from "../western-art-objective-registry.ts";

export const WESTERN_ART_LECTURE4_ID = "433d2793-4134-816f-b683-d6bd0c2807a8";
const notionUrl = (id: string) => "https://app.notion.com/p/" + id.replaceAll("-", "");
const facts = [
  {
    "exerciseId": "western-art-history.ziggurat.term-recall",
    "subjectId": "433d2793-4134-81c2-b5d2-d0b69b7681b6",
    "front": "古代メソポタミアの神殿基壇",
    "prompt": "シュメールで発達した、頂上に神殿を設ける階段状の基壇を何と呼びますか。",
    "answers": [
      "ジッグラト",
      "ジグラット",
      "ジッグラット"
    ],
    "explanation": "ジッグラトは都市の神を祀る神殿の基壇で、王の墓であるピラミッドとは機能が異なります。"
  },
  {
    "exerciseId": "western-art-history.votive-statue.term-recall",
    "subjectId": "433d2793-4134-81a9-a568-f4e267886fd6",
    "front": "祈りを持続する像",
    "prompt": "テル・アスマルに見られる、大きな目と組んだ手を特徴とし神殿に捧げられた人物像を何と呼びますか。",
    "answers": [
      "奉納像",
      "奉献像"
    ],
    "explanation": "奉納者に代わり神の前で祈り続ける像と解釈されます。大きな目の意味は完全には確定していません。"
  },
  {
    "exerciseId": "western-art-history.register.term-recall",
    "subjectId": "433d2793-4134-81f0-9e24-d31ba42406b2",
    "front": "画面の水平帯",
    "prompt": "ウルのスタンダードのように画面を水平の帯に区切る形式を何と呼びますか。カタカナで答えてください。",
    "answers": [
      "レジスター",
      "レジスタ"
    ],
    "explanation": "水平レジスターで場面を区切ります。ナラム・シンの戦勝碑は帯を取り払い山の斜面に沿う上昇構図を採用します。"
  },
  {
    "exerciseId": "western-art-history.royal-deification.term-recall",
    "subjectId": "433d2793-4134-81df-95ee-e88c65366a92",
    "front": "王自身の神性",
    "prompt": "ナラム・シンのように王自身が神性を帯び、祭祀の対象にもなり得ることを何と呼びますか。",
    "answers": [
      "王の神格化",
      "神格化",
      "王の神化"
    ],
    "explanation": "戦勝碑では角のある冠と大きな身体、上昇構図が王の神性と勝利を表します。神から王権を授かる表現とは区別しますが、両者は排他的ではありません。"
  },
  {
    "exerciseId": "western-art-history.shamash.term-recall",
    "subjectId": "433d2793-4134-8158-835c-d20a39e4e058",
    "front": "法典碑の神",
    "prompt": "ハンムラビ法典碑の上部で王と向き合う、太陽と正義の神の名前を答えてください。",
    "answers": [
      "シャマシュ",
      "シャマッシュ"
    ],
    "explanation": "シャマシュは太陽と正義の神。浮彫は王権と正義を実現する王の使命を結びつけます。"
  },
  {
    "exerciseId": "western-art-history.lamassu.term-recall",
    "subjectId": "433d2793-4134-81bc-9b13-e17d802c128f",
    "front": "アッシリアの宮殿守護獣",
    "prompt": "人面と翼、牡牛または獅子の身体を持ち、宮殿入口を守る超自然的な彫像を何と呼びますか。",
    "answers": [
      "ラマッス",
      "ラマス",
      "ラマッスー"
    ],
    "explanation": "ラマッスは5本の脚によって正面では2本で静止し、側面では4本で歩く姿に見えます。"
  },
  {
    "exerciseId": "western-art-history.glazed-brick.term-recall",
    "subjectId": "433d2793-4134-8140-9da4-def6641ff0d6",
    "front": "バビロンの色彩技法",
    "prompt": "イシュタル門のように、釉薬を施して焼成し鮮やかな色彩と光沢を生むレンガを何と呼びますか。",
    "answers": [
      "彩釉レンガ",
      "彩釉煉瓦",
      "施釉レンガ",
      "施釉煉瓦",
      "彩釉れんが",
      "施釉れんが"
    ],
    "explanation": "彩釉レンガは門の牡牛・龍と行列道路の獅子を色鮮やかに表現し、都市空間に神々の守護と権威を示します。"
  },
  {
    "exerciseId": "western-art-history.apadana.term-recall",
    "subjectId": "433d2793-4134-8173-b102-e8fcc79ad107",
    "front": "ペルシアの謁見の間",
    "prompt": "ペルセポリスにある、巨大列柱と諸民族の使節団の階段浮彫で知られる謁見の間を何と呼びますか。",
    "answers": [
      "アパダーナ",
      "アパダナ"
    ],
    "explanation": "アパダーナの階段浮彫は諸民族の服装・贈り物の違いを示しながら王のもとに集う秩序を表現します。"
  }
] as const;

function build(fact: (typeof facts)[number]): WesternArtObjectiveEntry {
  const { exerciseId, subjectId, prompt, answers, front, explanation } = fact;
  const scopeSubjectUrl = notionUrl(subjectId);
  const definition: ExerciseDefinition = {
    schemaVersion: 1, projectId: "western-art-history", domain: "western-art-history",
    exerciseId, objectiveId: exerciseId, exerciseVersion: 1,
    skill: "recall", category: "ancient-near-eastern-art", prompt, front, stimuli: [],
    answerSpec: { type: "text", acceptedAnswers: [...answers] },
    gradingSpec: { strategyId: "legacy-text-v1", strategyVersion: 1, normalization: "review-session-ja-v1" },
    explanation: { summary: explanation },
    sources: [
      { kind: "text-reference", title: "第4回 メソポタミア・オリエント美術――権力を可視化する", url: notionUrl(WESTERN_ART_LECTURE4_ID), attribution: "Study Graph Notion 講義 4" },
      { kind: "text-reference", title: answers[0], url: scopeSubjectUrl, attribution: "Study Graph Notion 用語" },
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
      projectId: "western-art-history", objectiveId: exerciseId, objectiveVersion: 1,
      title: front, target: answers[0], action: "講義で学んだ語を短答する",
      responseMode: "recall", conditions: "テキストのみ。選択肢・ヒントなし。",
      successCriterion: "登録済みの表記のいずれかと review-session-ja-v1 正規化後に一致する",
    },
    objectiveBinding: { revisionContentHash: revision.contentHash, objectiveId: exerciseId, objectiveVersion: 1, evidenceUse: "srs" },
  };
}

export const westernArtLecture4Objectives = Object.freeze(facts.map(build));
