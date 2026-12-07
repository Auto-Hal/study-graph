import { readFileSync } from "node:fs";
import { getPhilosophyGraph } from "../src/lib/notion/philosophy-graph.ts";
import { philosophyObjectiveRegistry } from "../src/lib/review/philosophy-objective-registry.ts";
import { prepareLectureReviewDraft } from "./lecture-review-intake.mjs";

const [lectureId, candidateFile, ...rest] = process.argv.slice(2);
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(lectureId ?? "") || !candidateFile || rest.length) {
  process.stderr.write("Usage: node --import ./scripts/phase5a-3b-test-loader.mjs scripts/prepare-lecture-review.mjs <lecture-uuid> <candidate-json>\n");
  process.exit(2);
}

try {
  if (!(process.env.NOTION_TOKEN || process.env.StudyGraph_NOTION_TOKEN)) throw new Error();
  const graph = await getPhilosophyGraph({ logErrors: false });
  if (graph.scope?.sourceState !== "ready") throw new Error();
  const anchor = graph.scope.anchors.find((entry) => entry.id === lectureId);
  const nodeKinds = new Map(graph.nodes.map((node) => [node.id, node.kind]));
  const directIds = new Set(anchor?.directRelations.map(({ nodeId }) => nodeId) ?? []);
  const source = { projectId: "philosophy", lectureId, state: anchor?.completion ?? "unknown",
    subjects: [...directIds].flatMap((id) => nodeKinds.has(id) ? [{ id, kind: nodeKinds.get(id) }] : []) };
  const candidates = JSON.parse(readFileSync(candidateFile, "utf8"));
  const draft = prepareLectureReviewDraft(source, candidates, philosophyObjectiveRegistry);
  process.stdout.write(JSON.stringify(draft, null, 2) + "\n");
  if (draft.state === "blocked") process.exitCode = 2;
} catch {
  // Do not log raw Notion errors, which could include private source data.
  process.stderr.write("Draft not prepared: verify Notion access, input JSON and lecture UUID. Nothing was published.\n");
  process.exitCode = 2;
}
