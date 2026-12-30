import type { SatteriMarkdownProcessorOptions } from "@astrojs/markdown-satteri";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { Effect, Schema } from "effect";
import sharp from "sharp";
import { resolveLink } from "#guide/internal/links";

type MdastPlugin = NonNullable<
  SatteriMarkdownProcessorOptions["mdastPlugins"]
>[number];
type HastPlugin = NonNullable<
  SatteriMarkdownProcessorOptions["hastPlugins"]
>[number];

/** A page, or a picture in it, that can't be brought into the app as it is. */
export class UnreadablePage extends Schema.TaggedError<UnreadablePage>()(
  "UnreadablePage",
  { file: Schema.String, cause: Schema.Defect() },
) {}

const unreadable = (file: string) => (cause: unknown) =>
  new UnreadablePage({ file, cause });

const front = /^---\n([\s\S]*?)\n---\n/;
const heading = /^# (.+)$/m;
const field = /^(\w+): (.+)$/gm;

const Intro = Schema.Struct({
  title: Schema.String,
  position: Schema.NumberFromString,
  label: Schema.optional(Schema.String),
  group: Schema.optional(Schema.String),
});

/** What the list of pages says of a file. */
export const introOf = Effect.fnUntraced(function* (
  file: string,
  text: string,
) {
  const fields = (front.exec(text)?.[1] ?? "").matchAll(field);
  const intro = yield* Schema.decodeUnknownEffect(Intro)({
    ...Object.fromEntries(Array.from(fields, ([, key, value]) => [key, value])),
    title: heading.exec(text)?.[1],
  }).pipe(Effect.mapError(unreadable(file)));
  return {
    position: intro.position,
    title: intro.title,
    label: intro.label ?? intro.title,
    group: intro.group,
  };
});

/** The text of a page: HTML, and between its pieces the pictures' addresses. */
export interface PageText {
  /** One more than there are addresses. */
  readonly pieces: readonly string[];
  /** The files of the pictures. Each is there twice: shown, and linked to. */
  readonly pictures: readonly string[];
}

/** They stand for a picture until its file is read, and has an address. */
const mark = (index: number) => `/guide-picture-${index}/`;
const marks = /\/guide-picture-(\d+)\//;
const widthMark = (index: number) => `guide-width-${index}-`;
const heightMark = (index: number) => `guide-height-${index}-`;

const sizeOf = Effect.fnUntraced(function* (picture: string) {
  return yield* Effect.tryPromise({
    // Given a name, sharp would remember the file from before it changed.
    try: () => readFile(picture).then((file) => sharp(file).metadata()),
    catch: unreadable(picture),
  });
});

/** A page as it is written, and where the app has the guide. */
interface Written {
  readonly file: string;
  readonly text: string;
  readonly folder: string;
  readonly base: string;
}

/** Gives links and pictures the addresses that they have in the app. */
function addressing({ file, folder, base }: Omit<Written, "text">) {
  const pictures: string[] = [];
  const plugin: MdastPlugin = {
    name: "guide-links",
    link(node, context) {
      context.setField(node, "url", resolveLink(base, file, node.url));
    },
    image(node, context) {
      const picture = path.resolve(folder, path.dirname(file), node.url);
      context.setField(node, "url", mark(pictures.push(picture) - 1));
    },
  };
  return { pictures, plugin };
}

const elements: HastPlugin = {
  name: "guide-elements",
  element: [
    {
      filter: ["a"],
      visit(node, context) {
        // What leads out of the app must not close it.
        if (!URL.canParse(String(node.properties?.href))) return;
        context.setProperty(node, "target", "_blank");
        context.setProperty(node, "rel", "noreferrer");
      },
    },
    {
      filter: ["img"],
      visit(node, context) {
        const index = marks.exec(String(node.properties?.src))?.[1];
        if (index === undefined) return;
        // So that the text stays where it is while they load.
        context.setProperty(node, "width", widthMark(Number(index)));
        context.setProperty(node, "height", heightMark(Number(index)));
        context.setProperty(node, "loading", "lazy");
        context.setProperty(node, "decoding", "async");
        // Beside a photo there is little room: it can be looked at by itself.
        context.wrapNode(node, {
          type: "element",
          tagName: "a",
          properties: { href: node.properties?.src, target: "_blank" },
          children: [],
        });
      },
    },
  ],
};

/** Makes the text of a file in `folder`, with its links as the app has them. */
export const renderPage = Effect.fnUntraced(function* ({
  file,
  text,
  folder,
  base,
}: Written) {
  const { pictures, plugin } = addressing({ file, folder, base });
  const { code } = yield* Effect.tryPromise({
    try: () =>
      createSatteriMarkdownProcessor({
        syntaxHighlight: false,
        smartypants: false,
        mdastPlugins: [plugin],
        hastPlugins: [elements],
      }).then(({ render }) => render(text.replace(front, ""))),
    catch: unreadable(file),
  });
  const sizes = yield* Effect.forEach(pictures, sizeOf, {
    concurrency: "unbounded",
  });
  const html = sizes.reduce(
    (written, { width, height }, index) =>
      written
        .replace(widthMark(index), String(width))
        .replace(heightMark(index), String(height)),
    code,
  );
  const pieces = html.split(marks);
  return {
    // Splitting puts the numbers of the pictures between the pieces.
    pieces: pieces.filter((_, index) => index % 2 === 0),
    pictures: pieces
      .filter((_, index) => index % 2 === 1)
      .flatMap((index) => pictures[Number(index)] ?? []),
  } satisfies PageText;
});
