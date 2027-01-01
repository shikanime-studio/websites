import type { FnContext } from "effect/reactivity/Atom";
import type { Added } from "./chat";
import { Data, Effect, Result } from "effect";
import { fn, keepAlive, make } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { readAdded } from "./added-pictures";

/** The pictures that go with the next thing that is asked. */

/** There are as many as one ask takes. */
export class TooManyPictures extends Data.TaggedError("TooManyPictures")<{
  readonly most: number;
}> {}

export const addedAtom = keepAlive(make<ReadonlyArray<Added>>([]));

const read = (file: File) =>
  Effect.map(readAdded(file, PAGE_POLICY.ask), (picture): Added => ({
    id: crypto.randomUUID(),
    name: file.name,
    picture,
  }));

/** Adds those that can be, and then says what was wrong with the others. */
export const addPicturesAtom = fn(
  Effect.fnUntraced(function* (
    files: ReadonlyArray<File>,
    { registry }: FnContext,
  ) {
    const most = PAGE_POLICY.ask.mostPictures;
    const room = most - registry.get(addedAtom).length;
    const results = yield* Effect.forEach(files.slice(0, room), (file) =>
      Effect.result(read(file)),
    );
    const good = results.filter(Result.isSuccess).map(({ success }) => success);
    registry.update(addedAtom, (added) => [...added, ...good].slice(0, most));
    const bad = results.find(Result.isFailure);
    if (bad) return yield* bad.failure;
    if (files.length > room) return yield* new TooManyPictures({ most });
  }),
);
