import type { Placed } from "@shikanime-studio/guide/order";
import type { DocsFront } from "./text/front";
import { addressOf, libraryId, pathOf } from "./addresses";

/** What a file says above its text, which `readPage` has checked. */
interface Intro<Front> {
  readonly front: Front;
  readonly title: string | undefined;
}

const docs = import.meta.glob<Intro<typeof DocsFront.Type>>(
  "../../docs/**/*.md",
  { eager: true, import: "default", query: "?intro" },
);
const libraries = import.meta.glob<Intro<unknown>>(
  "../../../../packages/*/README.md",
  { eager: true, import: "default", query: "?intro" },
);

export interface DocsPage extends Placed {
  title: string;
  /** Its name in a list, which is often shorter. */
  label: string;
  /** Its file in the repository. */
  file: string;
  /** The package it is about, when it is the README of one. */
  library?: string;
}

const docsFile = /\/docs\/(.+)\.md$/;
const libraryFile = /\/packages\/([^/]+)\//;

const partOf = (pattern: RegExp, path: string): string =>
  pattern.exec(path)?.[1] ?? path;

function titled(file: string, title: string | undefined): string {
  if (!title) throw new Error(`${file} has no title`);
  return title;
}

function docsPage([path, { front, title }]: [
  string,
  Intro<typeof DocsFront.Type>,
]): DocsPage {
  const id = partOf(docsFile, path);
  const file = `apps/docs/docs/${id}.md`;
  const name = titled(file, title);
  return {
    title: name,
    // The path as it is written, which is also its place in the list.
    path: pathOf(id),
    file,
    label: front.label ?? name,
    position: front.position,
  };
}

/** The README of a package is a page among those of the other packages. */
function libraryPage([path, { title }]: [string, Intro<unknown>]): DocsPage {
  const library = partOf(libraryFile, path);
  const file = `packages/${library}/README.md`;
  return {
    library,
    title: titled(file, title),
    path: libraryId(library),
    file,
    label: library,
    position: 2,
  };
}

/** Every page of `docs/`, and one for each package. */
export const docsPages: readonly DocsPage[] = [
  ...Object.entries(docs).map(docsPage),
  ...Object.entries(libraries).map(libraryPage),
];

const byAddress = new Map(
  docsPages.map((page) => [addressOf(page.path), page]),
);

/** The page at an address, with or without its last slash. */
export const pageAt = (address: string): DocsPage | undefined =>
  byAddress.get(address) ?? byAddress.get(`${address}/`);
