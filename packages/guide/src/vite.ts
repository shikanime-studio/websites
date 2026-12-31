import type { Plugin } from "vite";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "@shikanime-studio/markdown";
import { Effect, Schema } from "effect";

import { brokenLinks, pathOf } from "#guide/internal/links";
import { introOf, renderPage, UnreadablePage } from "#guide/internal/markdown";
import { readingOrder } from "#guide/order";

const List = "virtual:guide";
const Page = `${List}/`;
const hidden = (id: string) => `\0${id}`;

/** Where the pages of an app are, and where it shows them. */
export interface Options {
  /** The folder with the pages, which has an `index.md`. */
  readonly folder: URL;
  /** The address of the guide in the app: `/guide`. */
  readonly base: string;
}

/** Links of the guide that lead nowhere. */
export class BrokenLinks extends Schema.TaggedError<BrokenLinks>()(
  "BrokenLinks",
  { message: Schema.String },
) {}

const attempt = <A>(file: string, read: () => Promise<A>) =>
  Effect.tryPromise({
    try: read,
    catch: (cause) => new UnreadablePage({ file, cause }),
  });

const readPage = Effect.fnUntraced(function* (
  { folder, base }: Options,
  file: string,
) {
  const root = fileURLToPath(folder);
  const text = yield* attempt(file, () =>
    readFile(path.join(root, file), "utf8"),
  );
  return {
    ...(yield* introOf(file, text)),
    file,
    path: pathOf(file),
    text: renderPage({ file, text, folder: root, base }),
  };
});

/** Every page, in reading order. */
const readAll = Effect.fnUntraced(function* (options: Options) {
  const root = fileURLToPath(options.folder);
  const names = yield* attempt(root, () => readdir(root, { recursive: true }));
  const pages = yield* Effect.forEach(
    names
      .filter((name) => name.endsWith(".md"))
      .map((name) => name.split(path.sep).join("/")),
    (file) => readPage(options, file),
    { concurrency: "unbounded" },
  );
  return readingOrder(pages);
});

/** Fails when a link between the pages leads nowhere. */
const checkLinks = Effect.fnUntraced(function* (options: Options) {
  const pages = yield* readAll(options);
  const html = yield* Effect.forEach(
    pages,
    Effect.fnUntraced(function* (page) {
      const { pieces } = yield* page.text;
      return [page.path, pieces.join("/picture")] as const;
    }),
  );
  const broken = brokenLinks(options.base, new Map(html));
  if (broken.length > 0) {
    yield* new BrokenLinks({ message: broken.join("\n") });
  }
});

/** The code of the list, which loads each page when it is asked for. */
const listCode = Effect.fnUntraced(function* (options: Options) {
  const pages = yield* readAll(options);
  const entries = pages.map(
    ({ path, title, label, group, file }) =>
      `{ path: ${Script.literal(path)}, title: ${Script.literal(title)}, label: ${Script.literal(label)}, group: ${group === undefined ? "undefined" : Script.literal(group)}, load: () => import(${Script.literal(Page + file)}) }`,
  );
  return `export default [${entries.join(",\n")}];`;
});

/** The code of a page, which gets the addresses of its pictures. */
const pageCode = Effect.fnUntraced(function* (options: Options, file: string) {
  const page = yield* readPage(options, file);
  const { pieces, pictures, headings } = yield* page.text;
  const imports = pictures.map(
    (picture, index) =>
      `import picture${index} from ${Script.literal(`${picture}?url`)};`,
  );
  const parts = pieces.flatMap((piece, index) => [
    ...(index > 0 ? [`picture${index - 1}`] : []),
    Script.literal(piece),
  ]);
  return `${imports.join("\n")}\nexport const html = [${parts.join(", ")}].join("");\nexport const headings = JSON.parse(${Script.literal(JSON.stringify(headings))});`;
});

/**
 * Builds the guide of an app into it, from a folder of Markdown. Each page is a
 * file of its own, loaded when it is opened.
 */
export function guide(options: Options): Plugin {
  const folder = fileURLToPath(options.folder);
  let isBuild = false;
  return {
    name: "studio-guide",
    configResolved({ command }) {
      isBuild = command === "build";
    },
    // Vite is what calls these, and it wants promises.
    buildStart() {
      // While a page is being written, a link may be ahead of its page.
      if (!isBuild) return undefined;
      // eslint-disable-next-line no-restricted-syntax
      return Effect.runPromise(checkLinks(options));
    },
    resolveId: (id) =>
      id === List || id.startsWith(Page) ? hidden(id) : undefined,
    load(id) {
      if (id === hidden(List)) {
        // eslint-disable-next-line no-restricted-syntax
        return Effect.runPromise(listCode(options));
      }
      if (!id.startsWith(hidden(Page))) return undefined;
      const file = id.slice(hidden(Page).length);
      this.addWatchFile(path.join(folder, file));
      // eslint-disable-next-line no-restricted-syntax
      return Effect.runPromise(pageCode(options, file));
    },
    // A new title, or a new page, changes the list.
    hotUpdate({ file }) {
      if (!file.startsWith(folder)) return;
      // A script that takes the pictures again has the app open while it does.
      if (!file.endsWith(".md")) return [];
      const { moduleGraph } = this.environment;
      const own = [...moduleGraph.idToModuleMap]
        .filter(([id]) => id.startsWith(hidden(List)))
        .map(([, module]) => module);
      for (const module of own) moduleGraph.invalidateModule(module);
      this.environment.hot.send({ type: "full-reload" });
      return [];
    },
  };
}
