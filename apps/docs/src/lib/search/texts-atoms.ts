import { readTexts } from "@shikanime-studio/foundation/search/texts";
import { Effect, Schema } from "effect";
import { make } from "effect/reactivity/Atom";

/** The texts didn't come, so that only titles can be searched. */
export class NoTexts extends Schema.TaggedError<NoTexts>()("NoTexts", {
  cause: Schema.Defect(),
}) {}

/** What tells a part of a page from all others. */
export const partKey = (file: string, heading: string | undefined): string =>
  `${file}#${heading ?? ""}`;

/** What every part of a page says. It is large, so it comes after the search. */
export const textsAtom = make(
  Effect.gen(function* () {
    const { passages } = yield* Effect.tryPromise({
      try: () => import("./passages"),
      catch: (cause) => new NoTexts({ cause }),
    });
    const parts = Array.from(passages).flatMap(([file, said]) =>
      said.map(({ id, text }) => ({ key: partKey(file, id), text })),
    );
    const read = yield* readTexts(parts, ({ text }) => text);
    return new Map(read.map(([{ key }, text]) => [key, text]));
  }),
);
