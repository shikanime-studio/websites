import type { Markdown } from "@shikanime-studio/markdown";

/** A page of the guide, as an app lists it. Its text comes when it is opened. */
export interface Page {
  /** Where it stands: `guides/export`, or nothing for the first one. */
  readonly path: string;
  readonly title: string;
  /** Its name in a list, which is often shorter. */
  readonly label: string;
  /** What the pages around it are about too, in a long guide. */
  readonly group?: string | undefined;
  /** Written by the bundler. `Pages.read` is what an app calls. */
  readonly load: () => Promise<Text>;
}

/** The text of a page. */
export interface Text {
  readonly html: string;
  /** The titles in it, which a link can lead to. */
  readonly headings: readonly Markdown.Heading[];
}
