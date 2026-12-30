import type { Markdown } from "@shikanime-studio/markdown";
import type { Block } from "../reference/blocks";
import type { DescribedEntry, Prop } from "../reference/types";

/** A part of a page, with all that it shows. */
export type Part =
  | Exclude<Block, { kind: "example" | "props" }>
  /** With its code, in colors. */
  | (Extract<Block, { kind: "example" }> & { code: string })
  | (Extract<Block, { kind: "props" }> & { props: readonly Prop[] });

/** A page, as the build makes it of its file. */
export interface PageText {
  /** Its first paragraph, for search engines and previews of a link. */
  readonly summary: string | undefined;
  readonly headings: readonly Markdown.Heading[];
  readonly parts: readonly Part[];
  /** What a package gives, on the page of one. */
  readonly reference: readonly DescribedEntry[] | undefined;
}
