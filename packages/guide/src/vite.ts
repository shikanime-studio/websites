import type { Plugin } from "vite";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Markdown, Script } from "@shikanime-studio/markdown";
import { Effect, Schema } from "effect";

import {
  languageOf,
  withoutFirst,
  writtenFirst,
} from "#guide/internal/languages";
import { brokenLinks, pathOf } from "#guide/internal/links";
import { introOf, renderPage, UnreadablePage } from "#guide/internal/markdown";
import { readingOrder } from "#guide/order";

const List = "virtual:guide";
const Page = `${List}/`;
/** What the pages in one language say, for a search. */
const Said = "virtual:guide-said/";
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

/** A translation that isn't built like the page that it is of. */
export class UnlikeFirst extends Schema.TaggedError<UnlikeFirst>()(
  "UnlikeFirst",
  { message: Schema.String },
) {}

/** Translations of a page that isn't there. */
export class MissingFirst extends Schema.TaggedError<MissingFirst>()(
  "MissingFirst",
  { message: Schema.String },
) {}

/** The text of a file, and what the list says of it. */
const readFileOf = Effect.fnUntraced(function* (
  { folder }: Options,
  file: string,
) {
  const text = yield* attempt(file, () =>
    readFile(path.join(fileURLToPath(folder), file), "utf8"),
  );
  return { ...(yield* introOf(file, text)), file, text, path: pathOf(file) };
});

const render = (
  { folder, base }: Options,
  { file, text }: { readonly file: string; readonly text: string },
  ids?: readonly string[],
) =>
  renderPage({
    ...{ file, text, folder: fileURLToPath(folder), base },
    ...(ids && { ids }),
  });

/**
 * The text of a page. The parts of a translation have the ids of the page that
 * it is of, so that a link to one leads there in every language.
 */
const readText = Effect.fnUntraced(function* (options: Options, file: string) {
  const text = yield* readFileOf(options, file);
  const first = writtenFirst(file);
  if (first === file) return yield* render(options, text);
  const { headings } = yield* render(
    options,
    yield* readFileOf(options, first),
  );
  const translated = yield* render(
    options,
    text,
    headings.map(({ id }) => id),
  );
  const ranks = (of: typeof headings) => of.map(({ depth }) => depth).join();
  if (ranks(translated.headings) !== ranks(headings)) {
    return yield* new UnlikeFirst({
      message: `${file} has other headings than ${first}`,
    });
  }
  return translated;
});

/** The files with a page in them, below the folder of the guide. */
const listFiles = Effect.fnUntraced(function* ({ folder }: Options) {
  const root = fileURLToPath(folder);
  const names = yield* attempt(root, () => readdir(root, { recursive: true }));
  return names
    .filter((name) => name.endsWith(".md"))
    .map((name) => name.split(path.sep).join("/"));
});

/** Fails when a translation is of a page that isn't there. */
const checkFirsts = Effect.fnUntraced(function* (options: Options) {
  const orphans = withoutFirst(yield* listFiles(options));
  if (orphans.length === 0) return;
  yield* new MissingFirst({
    message: orphans
      .map(
        (file) =>
          `${file} translates ${writtenFirst(file)}, which is not there`,
      )
      .join("\n"),
  });
});

/** Every page in reading order, each with its translations. */
const readAll = Effect.fnUntraced(function* (options: Options) {
  const files = yield* Effect.forEach(
    yield* listFiles(options),
    (file) => readFileOf(options, file),
    { concurrency: "unbounded" },
  );
  const isFirst = ({ file }: { readonly file: string }) =>
    writtenFirst(file) === file;
  return readingOrder(files.filter(isFirst)).map((page) => ({
    ...page,
    translations: files.filter(
      (one) => !isFirst(one) && writtenFirst(one.file) === page.file,
    ),
  }));
});

/** Fails when a link between the pages leads nowhere, in any language. */
const checkLinks = Effect.fnUntraced(function* (options: Options) {
  const pages = yield* readAll(options);
  const html = yield* Effect.forEach(
    pages.flatMap(({ translations, ...page }) => [page, ...translations]),
    Effect.fnUntraced(function* ({ file, path }) {
      const { pieces } = yield* readText(options, file);
      return { file, path, html: pieces.join("/picture") };
    }),
  );
  const firsts = html.filter(({ file }) => writtenFirst(file) === file);
  const broken = html.flatMap((one) =>
    brokenLinks(
      options.base,
      new Map([...firsts, one].map(({ path, html }) => [path, html])),
      one.path,
    ).map((link) => `${one.file}: ${link}`),
  );
  if (broken.length > 0) {
    yield* new BrokenLinks({ message: broken.join("\n") });
  }
});

type Listed = Effect.Success<ReturnType<typeof readFileOf>>;

/** What the list says of a page in one language. */
const toldCode = ({ title, label, group, file }: Listed) =>
  `title: ${Script.literal(title)}, label: ${Script.literal(label)}, group: ${group === undefined ? "undefined" : Script.literal(group)}, load: () => import(${Script.literal(Page + file)})`;

/** The code of the list, which loads each page when it is asked for. */
const listCode = Effect.fnUntraced(function* (options: Options) {
  const pages = yield* readAll(options);
  const entries = pages.map(({ translations, ...page }) => {
    const others = translations.map(
      (one) => `${Script.literal(languageOf(one.file))}: { ${toldCode(one)} }`,
    );
    return `{ path: ${Script.literal(page.path)}, ${toldCode(page)}, translations: { ${others.join(", ")} } }`;
  });
  const languages = new Set(
    pages.flatMap(({ file, translations }) =>
      [file, ...translations.map((one) => one.file)].map(languageOf),
    ),
  );
  const said = Array.from(
    languages,
    (language) =>
      `${Script.literal(language)}: () => import(${Script.literal(Said + language)})`,
  );
  return `export default [${entries.join(",\n")}];\nexport const said = { ${said.join(", ")} };`;
});

/** The code of a page, which gets the addresses of its pictures. */
const pageCode = Effect.fnUntraced(function* (options: Options, file: string) {
  const { pieces, pictures, headings } = yield* readText(options, file);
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

/** The code of what is said in a language, on the pages that are written in it. */
const saidCode = Effect.fnUntraced(function* (
  options: Options,
  language: string,
) {
  const files = (yield* listFiles(options)).filter(
    (file) => languageOf(file) === language,
  );
  const said = yield* Effect.forEach(files, (file) =>
    Effect.map(readText(options, file), ({ pieces, headings }) => ({
      path: pathOf(writtenFirst(file)),
      passages: Markdown.passagesOf({ html: pieces.join(""), headings }),
    })),
  );
  return `export default JSON.parse(${Script.literal(JSON.stringify(said))});`;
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
      return Effect.runPromise(
        Effect.andThen(checkFirsts(options), checkLinks(options)),
      );
    },
    resolveId: (id) =>
      id === List || id.startsWith(Page) || id.startsWith(Said)
        ? hidden(id)
        : undefined,
    load(id) {
      if (id === hidden(List)) {
        // eslint-disable-next-line no-restricted-syntax
        return Effect.runPromise(listCode(options));
      }
      if (id.startsWith(hidden(Said))) {
        const language = id.slice(hidden(Said).length);
        // eslint-disable-next-line no-restricted-syntax
        return Effect.runPromise(saidCode(options, language));
      }
      if (!id.startsWith(hidden(Page))) return undefined;
      const file = id.slice(hidden(Page).length);
      for (const read of new Set([file, writtenFirst(file)])) {
        this.addWatchFile(path.join(folder, read));
      }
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
