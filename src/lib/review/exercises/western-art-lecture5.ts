import { createContentRelease, createContentReleaseManifest, createExerciseRevision, getExerciseRevisionPayload } from "./revision.ts";
import type { ExerciseDefinition } from "./types.ts";
import type { WesternArtObjectiveEntry } from "../western-art-objective-registry.ts";

export const WESTERN_ART_LECTURE5_ID = "446d2793-4134-814b-b11f-e0e5f83f9211";
const notionUrl = (id: string) => "https://app.notion.com/p/" + id.replaceAll("-", "");
const facts = [
  {
    "exerciseId": "western-art-history.corbelling.term-recall",
    "subjectId": "446d2793-4134-81ac-906d-dfd106210e93",
    "front": "巨石の積み方",
    "prompt": "獅子の門とアトレウスの宝庫で、水平な石を一段ずつ内側へせり出す技法は何か。",
    "answers": [
      "持送り構造",
      "持送り",
      "持ち送り",
      "持ち送り構造",
      "持送式",
      "持ち送り式",
      "持送り式"
    ],
    "explanation": "水平な石積みを一段ずつ内側へせり出す。門では上部の荷重を左右へ逃がし、墓では円周全体に用いる。"
  },
  {
    "exerciseId": "western-art-history.relieving-triangle.term-recall",
    "subjectId": "446d2793-4134-819d-8841-e03a807f68c4",
    "front": "門の上の空間",
    "prompt": "獅子の門で楣の上に設けた、石積みの重さを左右に逃がす三角形の空間の名称は。",
    "answers": [
      "荷重軽減三角形",
      "荷重軽減の三角形",
      "重圧軽減三角形"
    ],
    "explanation": "楣の上で上部石積みの重さを左右に逃がすために設けた三角形の空間。"
  },
  {
    "exerciseId": "western-art-history.tholos.term-recall",
    "subjectId": "446d2793-4134-81ca-b2a9-ebb648c6cf9a",
    "front": "ミケーネの墓制",
    "prompt": "アトレウスの宝庫に代表される、円形墓室を持つ墳墓を何と呼ぶか。",
    "answers": [
      "トロス墓",
      "トロス",
      "トロス式墳墓",
      "蜂窩状墳墓",
      "円形墳墓"
    ],
    "explanation": "円形の墓室に持送り式の天井を架けた墳墓。"
  },
  {
    "exerciseId": "western-art-history.marine-style.term-recall",
    "subjectId": "446d2793-4134-817a-8bed-c228d8afd732",
    "front": "クレタの陶器",
    "prompt": "蛸の腕が器に巻き付くように描かれるミノアの陶器様式は何か。",
    "answers": [
      "海洋様式",
      "海洋文様式"
    ],
    "explanation": "蛸や貝などを器の曲面に沿わせるミノア陶器の様式。"
  },
  {
    "exerciseId": "western-art-history.kamares.term-recall",
    "subjectId": "446d2793-4134-8148-8f09-dd22675c39fb",
    "front": "多彩な陶器",
    "prompt": "ミノアの古宮殿時代に栄え、暗い地に赤や白で渦巻きや植物を描く様式は何か。",
    "answers": [
      "カマレス様式",
      "カマレス",
      "カマーレス様式"
    ],
    "explanation": "暗い地に白や赤などで渦巻きや植物文を描くミノア陶器の様式。"
  },
  {
    "exerciseId": "western-art-history.paint-ghost.term-recall",
    "subjectId": "446d2793-4134-8198-abb5-ed7ff5461e2a",
    "front": "彩色の手がかり",
    "prompt": "キュクラデス像の表面で、顔料が失われた後にも風化の差などで残る彩色の痕跡を何と呼ぶか。",
    "answers": [
      "ペイント・ゴースト",
      "ペイントゴースト",
      "ペイント ゴースト"
    ],
    "explanation": "彩色の有無による表面の風化の差などから読み取れる、失われた絵具の痕跡。"
  },
  {
    "exerciseId": "western-art-history.repousse.term-recall",
    "subjectId": "446d2793-4134-811b-8592-d02394ce2037",
    "front": "仮面の金工技法",
    "prompt": "ミケーネの黄金の仮面のように薄い金属板を叩いて立体的な形を作る技法は何か。",
    "answers": [
      "打出し",
      "打ち出し",
      "打出し技法",
      "ルプセ",
      "打出"
    ],
    "explanation": "金属板を叩き、凹凸を作る技法。"
  },
  {
    "exerciseId": "western-art-history.linear-b.term-recall",
    "subjectId": "446d2793-4134-8137-84cc-c71b4c028888",
    "front": "宮殿の行政記録",
    "prompt": "初期のギリシア語を記した、ヴェントリスが解読した文字は何か。",
    "answers": [
      "線文字B",
      "線文字Ｂ",
      "線文字B式",
      "線文字ビー"
    ],
    "explanation": "ミケーネの行政記録に使われた初期ギリシア語の文字。"
  }
] as const;

function build(fact: (typeof facts)[number]): WesternArtObjectiveEntry {
  const { exerciseId, subjectId, prompt, answers, front, explanation } = fact;
  const scopeSubjectUrl = notionUrl(subjectId);
  const definition: ExerciseDefinition = {
    schemaVersion: 1, projectId: "western-art-history", domain: "western-art-history",
    exerciseId, objectiveId: exerciseId, exerciseVersion: 1,
    skill: "recall", category: "aegean-art", prompt, front, stimuli: [],
    answerSpec: { type: "text", acceptedAnswers: [...answers] },
    gradingSpec: { strategyId: "legacy-text-v1", strategyVersion: 1, normalization: "review-session-ja-v1" },
    explanation: { summary: explanation },
    sources: [
      { kind: "text-reference", title: "第5回 エーゲ文明", url: notionUrl(WESTERN_ART_LECTURE5_ID), attribution: "Study Graph Notion 講義 5" },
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

export const westernArtLecture5Objectives = Object.freeze(facts.map(build));
