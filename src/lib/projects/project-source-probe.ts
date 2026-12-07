import "server-only";
import { KUZUSHIJI_V2_SNAPSHOT_DATA_SOURCE_IDS } from "../notion/kuzushiji-v2-snapshot-source.ts";
import { WESTERN_ART_HISTORY_SNAPSHOT_DATA_SOURCE_IDS } from "../notion/western-art-history-snapshot-source.ts";
import { PHILOSOPHY_SNAPSHOT_DATA_SOURCE_IDS } from "../notion/philosophy-snapshot-source.ts";
import { getStrictNotionToken } from "../notion/strict-snapshot-source.ts";
import type { SnapshotRefreshProjectId } from "./foreground-refresh-core.ts";
import { createLectureProbeCache, hasLectureSourceUpdate } from "./lecture-source-freshness.ts";

const lectureSourceIds: Record<SnapshotRefreshProjectId, string> = {
  kuzushiji: KUZUSHIJI_V2_SNAPSHOT_DATA_SOURCE_IDS.lectures,
  "western-art-history": WESTERN_ART_HISTORY_SNAPSHOT_DATA_SOURCE_IDS.lectures,
  philosophy: PHILOSOPHY_SNAPSHOT_DATA_SOURCE_IDS.lectures,
};

export const probeProjectSourceChanges = createLectureProbeCache<SnapshotRefreshProjectId>((project, since) =>
  hasLectureSourceUpdate({ sourceId: lectureSourceIds[project], since, token: getStrictNotionToken() }));
