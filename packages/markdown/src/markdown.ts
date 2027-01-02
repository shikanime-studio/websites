import type {
  HastParentContent,
  HastPluginDefinition,
  HastPluginInput,
  MdastPluginInput,
} from "satteri";
import { pathToFileURL } from "node:url";
import { Effect, Schema } from "effect";
import { markdownToHtml } from "satteri";
import { readFields } from "#markdown/front-matter";
import { headingIds } from "#markdown/heading-ids";
import { joinLines, joinMarkedLines } from "#markdown/lines";
import { passagesIn } from "#markdown/passages";

/** A file that can't be brought into a page as it is. */
export class Unreadable extends Schema.TaggedError<Unreadable>()("Unreadable", {
  file: Schema.String,
  cause: Schema.Defect(),
}) {}

/** A title in a text, which a link can lead to. */
export interface Heading {
  readonly depth: number;
  readonly id: string;
  readonly text: string;
}

/** A text as a page shows it. */
export interface Page {
  readonly html: string;
  readonly headings: readonly Heading[];
  /** Its first paragraph, without its marks. */
  readonly summary: string | undefined;
}

/** What a page says under one of its titles, without its marks, for a search. */
export interface Passage {
  /** The id of the title. None for what comes before the first one. */
  readonly id: string | undefined;
  readonly title: string;
  readonly text: string;
}

/**
 * Cuts a page at its titles. Code in the languages that are `drawn` is left out,
 * as nobody reads it on the page: a diagram is a picture there.
 */
export const passagesOf = (
  { html, headings }: Pick<Page, "html" | "headings">,
  { drawn = [] }: { readonly drawn?: readonly string[] } = {},
): readonly Passage[] => passagesIn(html, headings, drawn);

/** What is done to a text on the way, as plugins of Sätteri. */
export interface Options {
  /** To what is written, such as where a link leads. */
  readonly mdast?: readonly MdastPluginInput[];
  /** To the elements that are made of it. */
  readonly hast?: readonly HastPluginInput[];
  /**
   * The ids of its headings, in their order, where they are not made of their
   * titles: a translation has those of the text that it is of.
   */
  readonly ids?: readonly string[];
}

const front = /^---\n([\s\S]*?)\n---\n/;
const heading = /^# (.+)$/m;
const blanks = /\s+/g;
const levels = ["h1", "h2", "h3", "h4", "h5", "h6"];

/** What a file says of itself above its text, not looked at yet. */
export const frontOf = Effect.fnUntraced(function* (
  file: string,
  source: string,
) {
  const written = front.exec(source)?.[1];
  if (written === undefined) return {};
  return yield* Effect.mapError(
    readFields(written),
    (cause) => new Unreadable({ file, cause }),
  );
});

/** The title that a text begins with. */
export const titleOf = (source: string): string | undefined =>
  heading.exec(source.replace(front, ""))?.[1];

const tableBox = (name = "Table"): HastParentContent => ({
  type: "element",
  tagName: "div",
  properties: {
    className: ["prose__table"],
    role: "group",
    ariaLabel: name,
    tabIndex: 0,
  },
  children: [],
});

/**
 * Gives each heading an id of its own, and remembers it. A table comes in a box
 * that scrolls when it is too wide, also with a keyboard, so it needs a name:
 * that of the heading above it.
 */
function namedHeadings(ids: readonly string[]) {
  const idOf = headingIds();
  const headings: Heading[] = [];
  const plugin: HastPluginDefinition = {
    name: "heading-ids",
    element: {
      filter: [...levels, "table"],
      visit(node, context) {
        if (node.tagName === "table") {
          context.wrapNode(node, tableBox(headings.at(-1)?.text));
          return;
        }
        const text = context.textContent(node);
        const id = ids[headings.length] ?? idOf(text);
        headings.push({ depth: levels.indexOf(node.tagName) + 1, id, text });
        context.setProperty(node, "id", id);
      },
    },
  };
  return { headings, plugin };
}

/** Puts the lines of Japanese together, which were only cut in the file. */
const joined: MdastPluginInput = {
  name: "joined-lines",
  text(node, context) {
    context.setField(node, "value", joinLines(node.value));
  },
};

function firstParagraph() {
  const found: string[] = [];
  const plugin: MdastPluginInput = {
    name: "first-paragraph",
    paragraph(node, context) {
      if (found.length > 0) return;
      found.push(context.textContent(node).replaceAll(blanks, " "));
    },
  };
  return { found, plugin };
}

/** Makes a page of the text in a file, whose path its plugins are told. */
export const render = Effect.fn("Markdown.render")(function* (
  file: string,
  source: string,
  { mdast = [], hast = [], ids = [] }: Options = {},
) {
  const { headings, plugin: named } = namedHeadings(ids);
  const { found, plugin: first } = firstParagraph();
  const { html } = yield* Effect.tryPromise({
    // It gives a promise only when one of the plugins does.
    try: () =>
      Promise.resolve(
        markdownToHtml(source, {
          mdastPlugins: [...mdast, joined, first],
          hastPlugins: [...hast, named],
          fileURL: pathToFileURL(file),
        }),
      ),
    catch: (cause) => new Unreadable({ file, cause }),
  });
  return {
    ...{ html: joinMarkedLines(html), headings },
    summary: found[0],
  } satisfies Page;
});
