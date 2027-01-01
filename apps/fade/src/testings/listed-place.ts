import type { Place } from "../lib/projects/place";
import { Effect } from "effect";

let places = 0;

/**
 * A place of photos that nothing ever reads, and that nobody rated yet: one for
 * each of these times, when its file was changed.
 */
export const listedPlace = (times: readonly number[]): Place => {
  const id = `${places++}`;
  return {
    ...{ name: "shoot", kept: "browser", isOwn: true },
    keyOf: (photo: string) => `${id}/${photo}`,
    vfs: {
      root: "",
      abilities: { isOffline: false },
      file: () => Effect.never,
      list: () =>
        Effect.succeed(
          times.map((modifiedAt, i) => ({
            ...{ kind: "file", id: `${i}`, name: `${i}.jpg` },
            ...{ size: 1, modifiedAt },
          })),
        ),
    },
  } as unknown as Place;
};
