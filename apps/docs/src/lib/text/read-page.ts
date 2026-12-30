import type { PageText, Part } from "./page-text";
import { readFile } from "node:fs/promises";
import { Highlight, Markdown } from "@shikanime-studio/markdown";
import { Effect, Schema } from "effect";
import { blocksOf } from "../reference/blocks";
import { propsOf, referenceOf } from "../reference/reference";
import { docsLinks } from "./docs-links";
import { DocsFront, LibraryFront } from "./front";

const readme = /\/packages\/([^/]+)\/README\.md$/;
const example = (name: string) =>
  new URL(`../../components/examples/${name}.tsx`, import.meta.url);

/** The first is drawn in the browser, and the others by the page. */
const special = ["mermaid", "example", "props"];

const partOf = Effect.fnUntraced(function* (
  block: ReturnType<typeof blocksOf>[number],
) {
  switch (block.kind) {
    case "example": {
      const source = yield* Effect.tryPromise(() =>
        readFile(example(block.name), "utf8"),
      );
      const code = yield* Highlight.toHtml(source.trimEnd(), "tsx");
      return { ...block, code } satisfies Part;
    }
    case "props":
      return { ...block, props: propsOf(block.name) } satisfies Part;
    case "text":
      return block;
  }
});

/** Makes a page of a file, while the site is built. */
export const readPage = Effect.fnUntraced(function* (
  file: string,
  source: string,
) {
  const unreadable = (cause: unknown) =>
    new Markdown.Unreadable({ file, cause });
  const library = readme.exec(file)?.[1];
  const front = yield* Markdown.frontOf(file, source);
  yield* Schema.decodeUnknownEffect(library ? LibraryFront : DocsFront)(front, {
    onExcessProperty: "error",
  }).pipe(Effect.mapError(unreadable));
  const { html, headings, summary } = yield* Markdown.render(file, source, {
    mdast: [docsLinks],
    hast: [Highlight.plugin(special)],
  });
  const blocks = yield* Effect.try({
    try: () => blocksOf(html),
    catch: unreadable,
  });
  const parts = yield* Effect.forEach(blocks, partOf).pipe(
    Effect.mapError(unreadable),
  );
  return {
    summary,
    headings,
    parts,
    reference: library === undefined ? undefined : referenceOf(library),
  } satisfies PageText;
});
