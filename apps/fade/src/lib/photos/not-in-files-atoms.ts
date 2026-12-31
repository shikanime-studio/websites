import type { FnContext } from "effect/reactivity/Atom";
import type { EditsFailure } from "../edits/sidecar-atoms";
import type { WriteFailure } from "../ratings/write-files";
import type { NotWritten } from "./sidecar";
import { Effect } from "effect";
import { fn, keepAlive, make } from "effect/reactivity/Atom";
import { blockedEditsAtom, editsNotWrittenAtom } from "../edits/sidecar-atoms";
import { blockedRatingsAtom, notWrittenAtom } from "../ratings/writing-atoms";
import { askToWrite } from "./write-access";

/** What is only in Fade, and not in the files of the photos. */

/** Photos of the open project whose folders may not be changed. */
const blockedAtom = make((get) => {
  const edits = get(blockedEditsAtom).map(
    ({ photo, place, item }) => [photo.key, { place, item }] as const,
  );
  return new Map([...get(blockedRatingsAtom), ...edits]);
});

export const blockedCountAtom = make((get) => get(blockedAtom).size);

/** Those that were left as they are for another reason. */
export const notInFilesAtom = make((get) => [
  ...new Map<string, NotWritten<EditsFailure | WriteFailure>>([
    ...get(notWrittenAtom),
    ...get(editsNotWrittenAtom),
  ]).values(),
]);

/** Asks once more to write in the folders. Run it in the click. */
export const allowWritingAtom = keepAlive(
  fn(
    Effect.fnUntraced(function* (_: void, { registry }: FnContext) {
      const photos = [...registry.get(blockedAtom).values()];
      yield* askToWrite(registry, photos, { isAgain: true });
    }),
  ),
);
