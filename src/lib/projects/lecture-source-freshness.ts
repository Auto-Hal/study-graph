import { readNotionWithRetry } from "../notion/read-retry.ts";
import { STRICT_NOTION_API_VERSION } from "../notion/strict-snapshot-source.ts";

type ProbeOptions = {
  token: string;
  sourceId: string;
  since: string;
  request?: typeof fetch;
};

/** A completion check, not a source for either display content or Review Scope. */
export async function hasLectureSourceUpdate({ token, sourceId, since, request = fetch }: ProbeOptions): Promise<boolean> {
  const sinceMs = Date.parse(since);
  if (!Number.isFinite(sinceMs) || !/^[0-9a-f-]{36}$/i.test(sourceId)) throw new Error("Invalid lecture probe");
  const timestamp = new Date(sinceMs).toISOString();
  const result = await readNotionWithRetry(() => request(`https://api.notion.com/v1/data_sources/${sourceId}/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": STRICT_NOTION_API_VERSION,
      "Content-Type": "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(4_000),
    body: JSON.stringify({
      page_size: 1,
      filter: { timestamp: "last_edited_time", last_edited_time: { after: timestamp } },
    }),
  }));
  if (!result.ok) throw new Error("Lecture freshness unavailable");
  const payload = await result.json();
  if (payload?.object !== "list" || !Array.isArray(payload.results) || payload.results.length > 1) {
    throw new Error("Invalid lecture freshness response");
  }
  if (payload.results.length === 0) {
    if (payload.has_more !== false) throw new Error("Incomplete lecture freshness response");
    return false;
  }
  const page = payload.results[0];
  const edited = typeof page?.last_edited_time === "string" ? Date.parse(page.last_edited_time) : NaN;
  if (page?.object !== "page" || !Number.isFinite(edited) || edited <= sinceMs) {
    throw new Error("Invalid lecture freshness result");
  }
  return true;
}

export const LECTURE_SOURCE_PROBE_INTERVAL_MS = 5 * 60_000;

/** Single flight per project/snapshot on each server process. The existing DB
 * publisher lease is still the cross-process publication authority. */
export function createLectureProbeCache<Project extends string>(
  read: (project: Project, since: string) => Promise<boolean>,
  now: () => number = Date.now,
) {
  const recent = new Map<Project, { since: string; at: number; result: Promise<boolean> }>();
  return (project: Project, since: string): Promise<boolean> => {
    const time = now();
    const previous = recent.get(project);
    if (previous && previous.since === since && time - previous.at < LECTURE_SOURCE_PROBE_INTERVAL_MS) return previous.result;
    const result = Promise.resolve().then(() => read(project, since));
    recent.set(project, { since, at: time, result });
    return result;
  };
}
