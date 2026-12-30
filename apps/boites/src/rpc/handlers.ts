import type { OpenBox, Store } from "../lib/store";
import { BoxCaller } from "@shikanime-studio/boites-sdk/boxes";
import { BoitesRpcs } from "@shikanime-studio/boites-sdk/contract";
import { Effect, Stream } from "effect";
import { erase, listBin, putBack } from "../lib/bin";
import {
  describeBox,
  listApps,
  makeBox,
  openBox,
  openKept,
  visitorIn,
} from "../lib/boxes";
import { changesSince } from "../lib/changes";
import { readRevision } from "../lib/contents";
import { list, makeFolder, move, read, remove, stat } from "../lib/entries";
import { forgetGoogle } from "../lib/google/google-account";
import { isKept, keep, letGo } from "../lib/keeps";
import { choosePlace, describePlaces } from "../lib/places";
import { begin, cancel, fill, finish } from "../lib/uploads";

/** Answers each call, with what this store holds. */
export const handlersOf = (store: Store) => {
  /** Everything goes through here, so nothing is done in a box that is shut. */
  const inBox = <A, E, R>(
    id: string,
    use: (box: OpenBox) => Effect.Effect<A, E, R>,
  ) =>
    Effect.flatMap(BoxCaller, (caller) =>
      Effect.flatMap(openBox(store, caller, id), use),
    );
  /** For who is on the page of Boites, whichever box it is about. */
  const onPage = <A, E, R>(use: (person: string) => Effect.Effect<A, E, R>) =>
    BoxCaller.pipe(Effect.flatMap(visitorIn), Effect.flatMap(use));
  /** The same as in a box, also for an app that this was kept for. */
  const inKept = <A, E, R>(
    id: string,
    kept: Parameters<typeof openKept>[3],
    use: (box: OpenBox) => Effect.Effect<A, E, R>,
  ) =>
    Effect.flatMap(BoxCaller, (caller) =>
      openBox(store, caller, id).pipe(
        Effect.catchTag("Denied", () => openKept(store, caller, id, kept)),
        Effect.flatMap(use),
      ),
    );

  return BoitesRpcs.toLayer({
    box: ({ box }) => inBox(box, (open) => describeBox(store, open)),
    makeBox: ({ box, owner }) =>
      Effect.gen(function* () {
        const caller = yield* BoxCaller;
        const made = yield* makeBox(store, caller, box, owner);
        return yield* describeBox(store, made);
      }),
    apps: () => onPage((person) => listApps(store, person)),
    places: () => onPage((person) => describePlaces(store, person)),
    choosePlace: ({ storage }) =>
      onPage((person) => choosePlace(store, person, storage)),
    forgetGoogle: () => onPage((person) => forgetGoogle(store, person)),
    changes: ({ box, since }) =>
      inBox(box, (open) => changesSince(store, open, since)),
    list: ({ box, id }) => inBox(box, (open) => list(store, open, id)),
    makeFolder: ({ box, id, ...what }) =>
      inBox(box, (open) => makeFolder(store, open, id, what)),
    stat: ({ box, id }) => inBox(box, (open) => stat(store, open, id)),
    remove: ({ box, id }) => inBox(box, (open) => remove(store, open, id)),
    move: ({ box, id, ...where }) =>
      inBox(box, (open) => move(store, open, id, where)),
    bin: ({ box, before }) =>
      inBox(box, (open) => listBin(store, open, before)),
    putBack: ({ box, id }) => inBox(box, (open) => putBack(store, open, id)),
    erase: ({ box, id }) => inBox(box, (open) => erase(store, open, id)),
    read: ({ box, id, ...part }) =>
      Stream.unwrap(inBox(box, (open) => read(store, open, id, part))),
    begin: ({ box, id, what }) =>
      inBox(box, (open) => begin(store, open, id, what)),
    fill: ({ box, id, part, bytes }) =>
      inBox(box, (open) => fill(store, open, { id, part }, bytes)),
    finish: ({ box, id }) => inBox(box, (open) => finish(store, open, id)),
    cancel: ({ box, id }) => inBox(box, (open) => cancel(store, open, id)),
    keep: ({ box, id, revisions, reader }) =>
      inBox(box, (open) => keep(store, open, id, revisions, reader)),
    letGo: ({ box, id }) =>
      inKept(box, { id }, (open) => letGo(store, open, id)).pipe(
        // It let them go before, and heard no answer.
        Effect.catchTag("Denied", (denied) =>
          Effect.flatMap(BoxCaller, ({ person }) =>
            Effect.flatMap(isKept(store, id), (kept) =>
              person === null && !kept ? Effect.void : Effect.fail(denied),
            ),
          ),
        ),
      ),
    readRevision: ({ box, id, ...part }) =>
      Stream.unwrap(
        inKept(box, { revision: id }, (open) =>
          readRevision(store, open, id, part),
        ),
      ),
  });
};
