import type { PageText } from "#guide/internal/markdown";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "@shikanime-studio/markdown";
import { Effect, Schema } from "effect";
import { withoutFirst, writtenFirst } from "#guide/internal/languages";
import { renderPage, UnreadablePage } from "#guide/internal/markdown";

/** A folder with pages in it, and where the app has its guide. */
export interface Source {
  readonly folder: URL;
  readonly base: string;
}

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

/** The text of a file, as it is written. */
export const readSource = Effect.fnUntraced(function* (
  { folder }: Source,
  file: string,
) {
  const text = yield* attempt(file, () =>
    readFile(path.join(fileURLToPath(folder), file), "utf8"),
  );
  return { file, text };
});

const render = (
  { folder, base }: Source,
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
export const readText = Effect.fnUntraced(function* (
  options: Source,
  file: string,
) {
  const text = yield* readSource(options, file);
  const first = writtenFirst(file);
  if (first === file) return yield* render(options, text);
  const { headings } = yield* render(
    options,
    yield* readSource(options, first),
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
export const listFiles = Effect.fnUntraced(function* ({
  folder,
}: Pick<Source, "folder">) {
  const root = fileURLToPath(folder);
  const names = yield* attempt(root, () => readdir(root, { recursive: true }));
  return names
    .filter((name) => name.endsWith(".md"))
    .map((name) => name.split(path.sep).join("/"));
});

/** Fails when a translation is of a page that isn't there. */
export const checkFirsts = Effect.fnUntraced(function* (
  files: readonly string[],
) {
  const orphans = withoutFirst(files);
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

/** The code of a page, which gets the addresses of its pictures. */
export function pageCode({ pieces, pictures, headings }: PageText): string {
  const imports = pictures.map(
    (picture, index) =>
      `import picture${index} from ${Script.literal(`${picture}?url`)};`,
  );
  const parts = pieces.flatMap((piece, index) => [
    ...(index > 0 ? [`picture${index - 1}`] : []),
    Script.literal(piece),
  ]);
  return `${imports.join("\n")}\nexport const html = [${parts.join(", ")}].join("");\nexport const headings = JSON.parse(${Script.literal(JSON.stringify(headings))});`;
}
