import type { PageText } from "#guide/internal/markdown";
import type { Source } from "#guide/internal/reading";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Markdown, Script } from "@shikanime-studio/markdown";
import { Array, Effect, Schema } from "effect";
import { languageOf, writtenFirst } from "#guide/internal/languages";
import { UnreadablePage } from "#guide/internal/markdown";
import {
  checkFirsts,
  listFiles,
  readSource,
  readText,
} from "#guide/internal/reading";

/** What an app imports the guides of its modules from. */
export const List = "virtual:module-guides";

/** Where the modules are, whose guides are beside their code. */
export interface Options {
  /** The folders with the code. A guide in them is a file `<name>.guide.md`. */
  readonly folders: readonly URL[];
  /** The address that each module has its page below: `/modules`. */
  readonly base: string;
  /** The id of the part of that page that is the guide. */
  readonly part: string;
}

/** An app with its guide, and perhaps with modules. */
interface App {
  readonly base: string;
  readonly modules?: Options;
}

/** Two guides of one module. */
export class SameModule extends Schema.TaggedError<SameModule>()("SameModule", {
  message: Schema.String,
}) {}

const Front = Schema.Struct({ module: Schema.NonEmptyString });

const guideFile = /\.guide(?:\.[a-z]{2})?\.md$/;

const sourcesOf = ({ base, modules }: App) =>
  (modules?.folders ?? []).map((folder) => ({ folder, base }));

/** Whether a file is the guide of a module. */
export const isFileOf = ({ modules }: App, file: string): boolean =>
  guideFile.test(file) &&
  (modules?.folders ?? []).some((folder) =>
    file.startsWith(fileURLToPath(folder)),
  );

const listGuides = (source: { readonly folder: URL }) =>
  Effect.map(listFiles(source), (files) =>
    files.filter((file) => guideFile.test(file)),
  );

/** The file behind an id, which begins with the place of its folder. */
export function fileOf(app: App, id: string) {
  const [at = "", ...file] = id.slice(`${List}/`.length).split("/");
  const source = sourcesOf(app)[Number(at)];
  return source && { source, file: file.join("/") };
}

const title = /<h1[^>]*>.*?<\/h1>\s*/s;

/** The text of a guide. The page of the module has its name already. */
export const readGuide = Effect.fnUntraced(function* (
  source: Source,
  file: string,
) {
  const { pieces, pictures, headings } = yield* readText(source, file);
  const [first = "", ...others] = pieces;
  return {
    pieces: [first.replace(title, ""), ...others],
    headings: headings.filter(({ depth }) => depth > 1),
    pictures,
  } satisfies PageText;
});

/** Every file with a guide, and the module that it says it is of. */
const readAll = Effect.fnUntraced(function* (app: App) {
  const all = yield* Effect.forEach(
    sourcesOf(app),
    Effect.fnUntraced(function* (source, at) {
      return yield* Effect.forEach(
        yield* listGuides(source),
        Effect.fnUntraced(function* (file) {
          const { text } = yield* readSource(source, file);
          const { module } = yield* Markdown.frontOf(file, text).pipe(
            Effect.flatMap(Schema.decodeUnknownEffect(Front)),
            Effect.mapError((cause) => new UnreadablePage({ file, cause })),
          );
          return { source, file, module, id: `${List}/${at}/${file}` };
        }),
      );
    }),
  );
  return all.flat();
});

const isFirst = ({ file }: { readonly file: string }) =>
  writtenFirst(file) === file;

/** Fails when a translation has no guide to be of, or a module has two. */
export const check = Effect.fnUntraced(function* (app: App) {
  for (const source of sourcesOf(app)) {
    yield* checkFirsts(yield* listGuides(source));
  }
  const files = yield* readAll(app);
  const ofOne = Array.groupBy(
    files,
    ({ file, module }) => `${module} in ${languageOf(file)}`,
  );
  const twice = Object.entries(ofOne).filter(([, { length }]) => length > 1);
  if (twice.length === 0) return;
  yield* new SameModule({
    message: twice
      .map(
        ([of, files]) =>
          `${files.map(({ file }) => file).join(" and ")} are both of ${of}`,
      )
      .join("\n"),
  });
});

/** The pages of the modules, as far as a link can lead there. */
export const readHtml = Effect.fnUntraced(function* (app: App) {
  const { modules } = app;
  if (!modules) return [];
  const guides = yield* Effect.forEach(
    yield* readAll(app),
    Effect.fnUntraced(function* ({ source, file, module }) {
      const { pieces } = yield* readGuide(source, file);
      return {
        file,
        address: path.posix.join(modules.base, module),
        html: `<section id="${modules.part}">${pieces.join("/picture")}`,
      };
    }),
  );
  return [{ file: "The list", address: modules.base, html: "" }, ...guides];
});

/** The code of the list, which loads each guide when it is asked for. */
export const listCode = Effect.fnUntraced(function* (app: App) {
  const files = yield* readAll(app);
  const entries = files.filter(isFirst).map(({ module }) => {
    const loads = files
      .filter((one) => one.module === module)
      .map(
        ({ file, id }) =>
          `${Script.literal(languageOf(file))}: () => import(${Script.literal(id)})`,
      );
    return `${Script.literal(module)}: { ${loads.join(", ")} }`;
  });
  return `export default { ${entries.join(",\n")} };`;
});
