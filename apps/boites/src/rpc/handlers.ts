import type { Denied } from "@shikanime-studio/vfs";
import type { Redacted } from "effect";
import type { RpcGroup } from "effect/rpc";
import type { Doing } from "../lib/boxes";
import type { OpenBox, Store } from "../lib/store";
import { BoxCaller } from "@shikanime-studio/boites-sdk/boxes";
import { BoitesRpcs } from "@shikanime-studio/boites-sdk/contract";
import { Effect, Stream } from "effect";
import { erase, listBin, putBack } from "../lib/bin";
import {
  describeBox,
  describePassed,
  listApps,
  makeBox,
  openBox,
  openKept,
  openToPass,
  visitorIn,
} from "../lib/boxes";
import { changesSince } from "../lib/changes";
import { readRevision } from "../lib/contents";
import { list, makeFolder, move, read, remove, stat } from "../lib/entries";
import { forgetGoogle } from "../lib/google/google-account";
import { isKept, keep, letGo, needKept } from "../lib/keeps";
import { giveKeptPass } from "../lib/kept-passes";
import { givePass } from "../lib/passes";
import { choosePlace, describePlaces } from "../lib/places";
import { begin, cancel, fill, finish } from "../lib/uploads";

/** Some of the answers, typed by the calls that they are for. */
type Handlers = Partial<
  RpcGroup.HandlersFrom<RpcGroup.Rpcs<typeof BoitesRpcs>>
>;

type Use<A, E, R> = (box: OpenBox) => Effect.Effect<A, E, R>;

/** Everything goes through here, so nothing is done in a box that is shut. */
const inBox =
  (store: Store, doing: Doing) =>
  <A, E, R>(id: string, use: Use<A, E, R>) =>
    Effect.flatMap(BoxCaller, (caller) =>
      Effect.flatMap(openBox(store, caller, id, doing), use),
    );

/** The same as in a box, also for an app that this was kept for. */
const inKept = <A, E, R>(
  store: Store,
  id: string,
  kept: Parameters<typeof openKept>[3],
  use: Use<A, E, R>,
) =>
  Effect.flatMap(BoxCaller, (caller) =>
    openBox(store, caller, id).pipe(
      Effect.catchTag("Denied", () => openKept(store, caller, id, kept)),
      Effect.flatMap(use),
    ),
  );

/** For who is on the page of Boites, whichever box it is about. */
const onPage = <A, E, R>(use: (person: string) => Effect.Effect<A, E, R>) =>
  BoxCaller.pipe(Effect.flatMap(visitorIn), Effect.flatMap(use));

const boxHandlers = (store: Store, secret: Redacted.Redacted) =>
  ({
    box: ({ box }) =>
      inBox(store, "look")(box, (open) =>
        Effect.flatMap(BoxCaller, (caller) =>
          "may" in caller
            ? Effect.succeed(describePassed(open))
            : describeBox(store, open),
        ),
      ),
    pass: ({ box, may }) =>
      Effect.gen(function* () {
        const open = yield* openToPass(store, yield* BoxCaller, box);
        return yield* givePass(secret, { ...open, may }, store.policy);
      }),
    makeBox: ({ box, owner }) =>
      Effect.gen(function* () {
        const caller = yield* BoxCaller;
        const made = yield* makeBox(store, caller, box, owner);
        return yield* describeBox(store, made);
      }),
  }) satisfies Handlers;

const pageHandlers = (store: Store) =>
  ({
    apps: () => onPage((person) => listApps(store, person)),
    places: () => onPage((person) => describePlaces(store, person)),
    choosePlace: ({ storage }) =>
      onPage((person) => choosePlace(store, person, storage)),
    forgetGoogle: () => onPage((person) => forgetGoogle(store, person)),
  }) satisfies Handlers;

const entryHandlers = (store: Store) => {
  const looking = inBox(store, "look");
  const changing = inBox(store, "change");
  return {
    changes: ({ box, since }) =>
      looking(box, (open) => changesSince(store, open, since)),
    list: ({ box, id }) => looking(box, (open) => list(store, open, id)),
    makeFolder: ({ box, id, ...what }) =>
      changing(box, (open) => makeFolder(store, open, id, what)),
    stat: ({ box, id }) => looking(box, (open) => stat(store, open, id)),
    remove: ({ box, id }) => changing(box, (open) => remove(store, open, id)),
    move: ({ box, id, ...where }) =>
      changing(box, (open) => move(store, open, id, where)),
    read: ({ box, id, ...part }) =>
      Stream.unwrap(looking(box, (open) => read(store, open, id, part))),
  } satisfies Handlers;
};

const binHandlers = (store: Store) => {
  const owning = inBox(store, "own");
  return {
    bin: ({ box, before }) =>
      owning(box, (open) => listBin(store, open, before)),
    putBack: ({ box, id }) => owning(box, (open) => putBack(store, open, id)),
    erase: ({ box, id }) => owning(box, (open) => erase(store, open, id)),
  } satisfies Handlers;
};

const uploadHandlers = (store: Store) => {
  const changing = inBox(store, "change");
  return {
    begin: ({ box, id, what }) =>
      changing(box, (open) => begin(store, open, id, what)),
    fill: ({ box, id, part, bytes }) =>
      changing(box, (open) => fill(store, open, { id, part }, bytes)),
    finish: ({ box, id }) => changing(box, (open) => finish(store, open, id)),
    cancel: ({ box, id }) => changing(box, (open) => cancel(store, open, id)),
  } satisfies Handlers;
};

/** An app that let them go before, and heard no answer, is not refused. */
const unlessLetGo = (store: Store, id: string) => (denied: Denied) =>
  Effect.gen(function* () {
    const caller = yield* BoxCaller;
    const kept = yield* isKept(store, id);
    const isApp = "person" in caller && caller.person === null;
    if (!isApp || kept) return yield* denied;
  });

const keepHandlers = (store: Store, secret: Redacted.Redacted) =>
  ({
    keep: ({ box, id, revisions, reader }) =>
      inBox(store, "own")(box, (open) =>
        keep(store, open, id, revisions, reader),
      ),
    showKept: ({ box, id }) =>
      inKept(store, box, { id }, (open) =>
        Effect.andThen(
          needKept(store, open, id),
          giveKeptPass(secret, { box: open.id, keep: id }, store.policy),
        ),
      ),
    letGo: ({ box, id }) =>
      inKept(store, box, { id }, (open) => letGo(store, open, id)).pipe(
        Effect.catchTag("Denied", unlessLetGo(store, id)),
      ),
    readRevision: ({ box, id, ...part }) =>
      Stream.unwrap(
        inKept(store, box, { revision: id }, (open) =>
          readRevision(store, open, id, part),
        ),
      ),
  }) satisfies Handlers;

/** Answers each call, with what this store holds. */
export const handlersOf = (store: Store, secret: Redacted.Redacted) =>
  BoitesRpcs.toLayer({
    ...boxHandlers(store, secret),
    ...pageHandlers(store),
    ...entryHandlers(store),
    ...binHandlers(store),
    ...uploadHandlers(store),
    ...keepHandlers(store, secret),
  });
