import { queryAllNotionRelationProperty, type StrictNotionPage, type StrictNotionProperty } from "./strict-snapshot-source.ts";

type InlineRelation = StrictNotionProperty & { relation?: Array<{ id?: string }>; has_more?: boolean };
type LecturePage = Omit<StrictNotionPage, "object" | "properties"> & { properties: Record<string, InlineRelation> };

/** Complete truncated direct lecture relations before computing online Scope.
 * Notion property retrieval returns the whole relation, not only the tail. */
export async function completeLectureRelation(page: LecturePage, property: string, token: string): Promise<string[]> {
  const inline = page.properties[property];
  if (inline?.has_more === true) {
    return queryAllNotionRelationProperty({ ...page, object: "page" }, property, token, "Lecture Scope");
  }
  return inline?.relation?.flatMap(item => item.id ? [item.id] : []) ?? [];
}
