import type { Plugin } from "vite";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "@shikanime-studio/markdown";
import { Effect, Schema } from "effect";
import { languageOf, writtenFirst } from "#guide/internal/languages";
import { brokenLinks, pathOf } from "#guide/internal/links";
import { introOf } from "#guide/internal/markdown";
import * as ModuleGuides from "#guide/internal/module-guides";
import {
  checkFirsts,
  listFiles,
  pageCode,
  readSource,
  readText,
} from "#guide/internal/reading";
import { readingOrder } from "#guide/order";
import * as Spot from "#guide/spot";

const List = "virtual:guide";
const Page = `${List}/`;
const hidden = (id: string) => `\0${id}`;

/** Where the pages of an app are, and where it shows them. */
export interface Options {
  /** The folder with the pages, which has an `index.md`. */
  readonly folder: URL;
  /** The address of the guide in the app: `/guide`. */
  readonly base: string;
  /** For an app of modules whose guides are beside their code. */
  readonly modules?: ModuleGuides.Options;
}

/** Links of the guide that lead nowhere. */
export class BrokenLinks extends Schema.TaggedError<BrokenLinks>()(
  "BrokenLinks",
  { message: Schema.String },
) {}

/** A page, and what the list says of it. */
const readFileOf = Effect.fnUntraced(function* (
  options: Options,
  file: string,
) {
  const source = yield* readSource(options, file);
  const intro = yield* introOf(file, source.text);
  return { ...intro, ...source, path: pathOf(file) };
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

/** The HTML of every page and of every guide of a module, in each language. */
const readHtml = Effect.fnUntraced(function* (options: Options) {
  const pages = yield* readAll(options);
  const html = yield* Effect.forEach(
    pages.flatMap(({ translations, ...page }) => [page, ...translations]),
    Effect.fnUntraced(function* ({ file, path }) {
      const { pieces } = yield* readText(options, file);
      const address = Spot.toAddress(options.base, { path });
      return { file, address, html: pieces.join("/picture") };
    }),
  );
  return [...html, ...(yield* ModuleGuides.readHtml(options))];
});

/** Fails when a link of the guide leads nowhere, in any language. */
const checkLinks = Effect.fnUntraced(function* (options: Options) {
  const html = yield* readHtml(options);
  const { base, modules } = options;
  const firsts = html.filter(({ file }) => writtenFirst(file) === file);
  const broken = html.flatMap((one) =>
    brokenLinks(
      modules ? [base, modules.base] : [base],
      new Map(
        [...firsts, one].map(({ address, html }) => [address, html] as const),
      ),
      one.address,
    ).map((link) => `${one.file}: ${link}`),
  );
  if (broken.length > 0) {
    yield* new BrokenLinks({ message: broken.join("\n") });
  }
});

/** Fails when the guide can't be used as it is written. */
const check = Effect.fnUntraced(function* (options: Options) {
  yield* checkFirsts(yield* listFiles(options));
  yield* ModuleGuides.check(options);
  yield* checkLinks(options);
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
  return `export default [${entries.join(",\n")}];`;
});

/** The folder and the file of a page, and how its text is read. */
function pageAt(options: Options, id: string) {
  const ofModule = id.startsWith(Page)
    ? undefined
    : ModuleGuides.fileOf(options, id);
  return ofModule
    ? { ...ofModule, read: ModuleGuides.readGuide }
    : { source: options, file: id.slice(Page.length), read: readText };
}

/** The code of what an app imports from here. */
const codeOf = Effect.fnUntraced(function* (options: Options, id: string) {
  if (id === List) return yield* listCode(options);
  if (id === ModuleGuides.List) return yield* ModuleGuides.listCode(options);
  const { source, file, read } = pageAt(options, id);
  return pageCode(yield* read(source, file));
});

/** The files that the code of a page is made of. */
function filesOf(options: Options, id: string): readonly string[] {
  if (id === List || id === ModuleGuides.List) return [];
  const { source, file } = pageAt(options, id);
  const folder = fileURLToPath(source.folder);
  return Array.from(new Set([file, writtenFirst(file)]), (one) =>
    path.join(folder, one),
  );
}

const isOurs = (id: string) =>
  [List, ModuleGuides.List].some(
    (list) => id === list || id.startsWith(`${list}/`),
  );

/**
 * Builds the guide of an app into it, from a folder of Markdown. Each page is a
 * file of its own, loaded when it is opened. So is the guide of each module,
 * from a file beside its code.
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
      return Effect.runPromise(check(options));
    },
    resolveId: (id) => (isOurs(id) ? hidden(id) : undefined),
    load(id) {
      const asked = id.slice(hidden("").length);
      if (id !== hidden(asked) || !isOurs(asked)) return undefined;
      for (const file of filesOf(options, asked)) this.addWatchFile(file);
      // eslint-disable-next-line no-restricted-syntax
      return Effect.runPromise(codeOf(options, asked));
    },
    // A new title, or a new page, changes the list.
    hotUpdate({ file }) {
      const isGuideOfModule = ModuleGuides.isFileOf(options, file);
      if (!file.startsWith(folder) && !isGuideOfModule) return;
      // A script that takes the pictures again has the app open while it does.
      if (!file.endsWith(".md")) return [];
      const { moduleGraph } = this.environment;
      const own = [...moduleGraph.idToModuleMap]
        .filter(([id]) => id.startsWith(hidden("")) && isOurs(id.slice(1)))
        .map(([, module]) => module);
      for (const module of own) moduleGraph.invalidateModule(module);
      this.environment.hot.send({ type: "full-reload" });
      return [];
    },
  };
}
