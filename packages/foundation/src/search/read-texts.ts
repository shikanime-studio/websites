import { FullText } from "@shikanime-studio/std";
import { Effect } from "effect";
import { usualTextsRead } from "../usual";

/**
 * Reads many texts for the search. Now and then it lets the page draw, as a slow
 * phone needs longer for all of them than someone should wait for a letter.
 */
export const readTexts = Effect.fnUntraced(function* <A>(
  all: readonly A[],
  textOf: (one: A) => string,
  { atOnce = usualTextsRead }: { readonly atOnce?: number } = {},
) {
  const read: Array<readonly [A, FullText.Text]> = [];
  for (const one of all) {
    if (read.length > 0 && read.length % atOnce === 0) yield* Effect.sleep(0);
    read.push([one, FullText.read(textOf(one))]);
  }
  return read;
});
