import type { CollectionEntry } from "astro:content";
import type { Page } from "./navigation";
import { getCollection } from "astro:content";
import { pathOf } from "./addresses";

export interface DocsPage extends Page {
  title: string;
  entry: CollectionEntry<"docs">;
}

const heading = /^# (.+)$/m;

const titleOf = ({ id, body = "" }: CollectionEntry<"docs">): string => {
  const title = heading.exec(body)?.[1];
  if (!title) throw new Error(`docs/${id}.md has no title`);
  return title;
};

/** Every page of `docs/`. */
export async function docsPages(): Promise<DocsPage[]> {
  const entries = await getCollection("docs");
  return entries.map((entry) => {
    const title = titleOf(entry);
    return {
      entry,
      title,
      path: pathOf(entry.id),
      label: entry.data.sidebar_label ?? title,
      position: entry.data.sidebar_position,
    };
  });
}
