import { Option, Schema } from "effect";

/**
 * The effects in the marketplace. Each is a folder in `listed` that somebody
 * sent and that was looked at before it got there. What draws is `effect.ts`,
 * and it is sealed like any other. `about.json` says whose it is.
 */

const Line = Schema.String.pipe(
  Schema.check(Schema.isMinLength(1), Schema.isMaxLength(160)),
);

const Name = Schema.String.pipe(
  Schema.check(Schema.isMinLength(1), Schema.isMaxLength(60)),
);

export const AboutSchema = Schema.Struct({
  /** What the effect calls itself. */
  name: Name,
  author: Name,
  /** What it does, in one line for each language. */
  about: Schema.Struct({
    en: Line,
    fr: Schema.optionalKey(Line),
    ja: Schema.optionalKey(Line),
  }),
});
export type About = typeof AboutSchema.Type;

export interface ListedEffect extends About {
  /** Its folder, and the id that the effect itself says. */
  readonly id: string;
  readonly source: string;
}

const AboutFile = /about\.json$/;
const Folder = /\/listed\/([^/]+)\//;

/** Puts the two files of each folder together, and leaves out what is not one. */
export function listEffects(
  abouts: Readonly<Record<string, unknown>>,
  sources: Readonly<Record<string, unknown>>,
): readonly ListedEffect[] {
  return Object.entries(abouts)
    .flatMap(([path, value]) => {
      const id = Folder.exec(path)?.[1];
      const about = Option.getOrNull(
        Schema.decodeUnknownOption(AboutSchema)(value),
      );
      const source = sources[path.replace(AboutFile, "effect.ts")];
      return id !== undefined && about && typeof source === "string"
        ? [{ id, source, ...about }]
        : [];
    })
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

export const listedEffects = listEffects(
  import.meta.glob("../listed/*/about.json", {
    eager: true,
    import: "default",
  }),
  import.meta.glob("../listed/*/effect.ts", {
    eager: true,
    import: "default",
    query: "?raw",
  }),
);
