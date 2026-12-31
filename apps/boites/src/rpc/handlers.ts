import type { May } from "@shikanime-studio/boites-sdk/people";
import type { OpenBox, Store } from "../lib/store";
import { BoxCaller } from "@shikanime-studio/boites-sdk/boxes";
import { BoitesRpcs } from "@shikanime-studio/boites-sdk/contract";
import { isEnough } from "@shikanime-studio/boites-sdk/people";
import { Denied } from "@shikanime-studio/vfs";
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
  /**
   * Everything goes through here, so nothing is done in a box that is shut, or
   * by someone who may not do that much in it.
   */
  const inBox = <A, E, R>(
    id: string,
    needed: May,
    use: (box: OpenBox) => Effect.Effect<A, E, R>,
  ) =>
    BoxCaller.pipe(
      Effect.flatMap((caller) => openBox(store, caller, id)),
      Effect.filterOrFail(
        ({ may }) => isEnough(may, needed),
        () => new Denied(),
      ),
      Effect.flatMap(use),
    );
  /** For who is on the page of Boites, whichever box it is about. */
  const onPage = <A, E, R>(use: (person: string) => Effect.Effect<A, E, R>) =>
    BoxCaller.pipe(Effect.flatMap(visitorIn), Effect.flatMap(use));
  /** The same as in a box, also for an app that this was kept for. */
  const inKept = <A, E, R>(
    id: string,
    needed: May,
    kept: Parameters<typeof openKept>[3],
    use: (box: OpenBox) => Effect.Effect<A, E, R>,
  ) =>
    Effect.flatMap(BoxCaller, (caller) =>
      inBox(id, needed, Effect.succeed).pipe(
        Effect.catchTag("Denied", () => openKept(store, caller, id, kept)),
        Effect.flatMap(use),
      ),
    );

  return BoitesRpcs.toLayer({
    box: ({ box }) => inBox(box, "look", (open) => describeBox(store, open)),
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
      inBox(box, "look", (open) => changesSince(store, open, since)),
    list: ({ box, id }) => inBox(box, "look", (open) => list(store, open, id)),
    makeFolder: ({ box, id, ...what }) =>
      inBox(box, "add", (open) => makeFolder(store, open, id, what)),
    stat: ({ box, id }) => inBox(box, "look", (open) => stat(store, open, id)),
    remove: ({ box, id }) =>
      inBox(box, "add", (open) => remove(store, open, id)),
    move: ({ box, id, ...where }) =>
      inBox(box, "add", (open) => move(store, open, id, where)),
    bin: ({ box, before }) =>
      inBox(box, "change", (open) => listBin(store, open, before)),
    putBack: ({ box, id }) =>
      inBox(box, "change", (open) => putBack(store, open, id)),
    erase: ({ box, id }) =>
      inBox(box, "change", (open) => erase(store, open, id)),
    read: ({ box, id, ...part }) =>
      Stream.unwrap(inBox(box, "look", (open) => read(store, open, id, part))),
    begin: ({ box, id, what }) =>
      inBox(box, "add", (open) => begin(store, open, id, what)),
    fill: ({ box, id, part, bytes }) =>
      inBox(box, "add", (open) => fill(store, open, { id, part }, bytes)),
    finish: ({ box, id }) =>
      inBox(box, "add", (open) => finish(store, open, id)),
    cancel: ({ box, id }) =>
      inBox(box, "add", (open) => cancel(store, open, id)),
    keep: ({ box, id, revisions, reader }) =>
      inBox(box, "change", (open) => keep(store, open, id, revisions, reader)),
    letGo: ({ box, id }) =>
      inKept(box, "change", { id }, (open) => letGo(store, open, id)).pipe(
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
        inKept(box, "look", { revision: id }, (open) =>
          readRevision(store, open, id, part),
        ),
      ),
  });
};
