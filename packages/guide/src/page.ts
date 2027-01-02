import type { Markdown } from "@shikanime-studio/markdown";

/** What a page is called, in one language, and its text. */
export interface Told {
  readonly title: string;
  /** Its name in a list, which is often shorter. */
  readonly label: string;
  /** What the pages around it are about too, in a long guide. */
  readonly group?: string | undefined;
  /** Written by the bundler. `Pages.read` is what an app calls. */
  readonly load: () => Promise<Text>;
}

/** A page of the guide, as an app lists it. Its text comes when it is opened. */
export interface Page extends Told {
  /** Where it stands: `guides/export`, or nothing for the first one. */
  readonly path: string;
  readonly language: string;
}

/** A page as it is written: in English, and in the languages it is there in. */
export interface Written extends Told {
  readonly path: string;
  readonly translations: Readonly<Record<string, Told>>;
}

/** The text of a page. */
export interface Text {
  readonly html: string;
  /** The titles in it, which a link can lead to. */
  readonly headings: readonly Markdown.Heading[];
}

/** What a page says under each of its titles, without marks, for a search. */
export interface Said {
  readonly path: string;
  readonly passages: readonly Markdown.Passage[];
}
