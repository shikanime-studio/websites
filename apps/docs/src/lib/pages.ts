import type { CollectionEntry } from "astro:content";
import type { Page } from "./navigation";
import { getCollection } from "astro:content";
import { pathOf } from "./addresses";

type Entry = CollectionEntry<"docs"> | CollectionEntry<"libraries">;

export interface DocsPage extends Page {
  title: string;
  entry: Entry;
  /** Its file in the repository. */
  file: string;
  /** The package it is about, when it is the README of one. */
  library?: string;
}

const heading = /^# (.+)$/m;
const folder = /[^/]+$/;

const titleOf = ({ id, body = "" }: Entry): string => {
  const title = heading.exec(body)?.[1];
  if (!title) throw new Error(`${id} has no title`);
  return title;
};

/** The README of a package is a page among those of the other packages. */
function libraryPage(entry: CollectionEntry<"libraries">): DocsPage {
  const [library = entry.id] = folder.exec(entry.id) ?? [];
  return {
    entry,
    library,
    title: titleOf(entry),
    path: entry.id,
    file: `packages/${library}/README.md`,
    label: library,
    position: 2,
  };
}

function docsPage(entry: CollectionEntry<"docs">): DocsPage {
  const title = titleOf(entry);
  return {
    entry,
    title,
    path: pathOf(entry.id),
    file: `apps/docs/docs/${entry.id}.md`,
    label: entry.data.sidebar_label ?? title,
    position: entry.data.sidebar_position,
  };
}

/** Every page of `docs/`, and one for each package. */
export async function docsPages(): Promise<DocsPage[]> {
  const [docs, libraries] = await Promise.all([
    getCollection("docs"),
    getCollection("libraries"),
  ]);
  return [...docs.map(docsPage), ...libraries.map(libraryPage)];
}
