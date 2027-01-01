import type { ReadError, WriteError } from "@shikanime-studio/vfs";
import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Drive } from "../drive/drives";
import type { ReadFiles } from "./kept-files";
import type { Theirs } from "./kept-round";
import { browserTurn, Denied } from "@shikanime-studio/vfs";
import { Effect, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  family,
  fn,
  keepAlive,
  make,
  withEquality,
} from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";
import { session } from "../auth-client";
import { PAGE_POLICY } from "../config";
import { accessAtom, boitesAtom, enterDrive } from "../drive/drive-atoms";
import { effectsLoaded } from "../effects/own-effect-atoms";
import { sameItems } from "../same-items";
import { whenVisible } from "../when-visible";
import { agreedAtom, agreedOf } from "./kept-agreed";
import { doStep, mineAtom, putHere, saidHereAtom } from "./kept-here";
import { keepRound } from "./kept-round";

/**
 * What someone adds is on this device. Each module that they want on their
 * other devices too is synced with their Boites, and those that they sync there
 * arrive here. Without a network that goes on the next time.
 */

interface KeptState {
  /** What another device made of one that changed here too, by its key. */
  readonly choices: ReadonlyMap<string, Theirs>;
  /** Why the last round did not work. */
  readonly stopped: ReadError | WriteError | null;
}

const stateAtom = keepAlive(
  make<KeptState>({ choices: new Map(), stopped: null }),
);

export const keptStateAtom = make((get) => get(stateAtom));

/** Where a module is, in the words of a project. */
export type ModulePlace = "here" | "syncing" | "synced";

export const placeOfModuleAtom = family((key: string) =>
  make((get): ModulePlace => {
    const kept = get(agreedAtom);
    const agreed = agreedOf(kept, kept.person).get(key);
    if (!agreed || agreed.since !== undefined) return "here";
    return agreed.digest === undefined ? "syncing" : "synced";
  }),
);

/** Counts what someone asked for, for which nothing else changes here. */
const askedAtom = keepAlive(make(0));

/** Another one when there is something to do in Boites. */
const wantedAtom = make((get): readonly unknown[] => [
  get(askedAtom),
  ...get(saidHereAtom),
]).pipe(withEquality(sameItems));

const oneRound = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  boites: Drive,
  read: ReadFiles,
) {
  const person = yield* boites.whose ?? Effect.succeed(null);
  if (person === null) return yield* new Denied();
  registry.set(agreedAtom, { _tag: "person", person });
  const agreed = agreedOf(registry.get(agreedAtom), person);
  const steps = yield* keepRound(yield* boites.files, {
    ...{ agreed, read },
    mine: registry.get(mineAtom),
  });
  const left = yield* Effect.forEach(steps, (step) => doStep(registry, step));
  const choices = left.flatMap((step) =>
    step ? [[step.key, step] as const] : [],
  );
  registry.set(stateAtom, { choices: new Map(choices), stopped: null });
});

const online = Stream.suspend(() => Stream.fromEventListener(window, "online"));
/** Only one page of this browser at a time, as all have the same modules. */
const inTurn = browserTurn("fade-modules-kept");

const keepOn = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  boites: Drive,
) {
  yield* effectsLoaded(registry);
  const read: ReadFiles = new Map();
  for (;;) {
    const before = registry.get(wantedAtom);
    const stopped = yield* inTurn(oneRound(registry, boites, read)).pipe(
      Effect.as(null),
      Effect.catch((error) => Effect.succeed(error)),
    );
    registry.update(stateAtom, (state) => ({ ...state, stopped }));
    // Only they can change that, and then this starts anew.
    if (stopped?._tag === "Denied") return yield* Effect.never;
    const changed = toStream(registry, wantedAtom).pipe(
      Stream.filter((wanted) => wanted !== before),
      Stream.debounce(PAGE_POLICY.rest.modules),
      Stream.runHead,
    );
    yield* Effect.raceAllFirst([
      changed,
      Stream.runHead(online),
      Effect.andThen(Effect.sleep(PAGE_POLICY.round.modules), whenVisible),
    ]);
  }
});

export const isSignedInAtom = make(
  (get) => AsyncResult.getOrElse(get(session.userAtom), () => null) !== null,
);

const isLookingAtom = keepAlive(make(false));

/** While someone looks at their modules, which shows what others synced. */
export const lookForModulesAtom = make((get) =>
  Effect.acquireRelease(
    Effect.sync(() => get.registry.set(isLookingAtom, true)),
    () => Effect.sync(() => get.registry.set(isLookingAtom, false)),
  ).pipe(Effect.andThen(Effect.never)),
);

/** Boites is asked nothing for who never synced a module. */
const isSyncingAtom = make((get) => {
  const kept = get(agreedAtom);
  return get(isLookingAtom) || agreedOf(kept, kept.person).size > 0;
});

/** Goes on for as long as something mounts this. */
export const keepModulesAtom = make((get) => {
  const boites = get(boitesAtom);
  get(accessAtom);
  return get(isSignedInAtom) && get(isSyncingAtom) && boites
    ? keepOn(get.registry, boites)
    : Effect.void;
});

interface SyncModule {
  readonly key: string;
  readonly isOn: boolean;
}

/** Lets Fade into Boites first, if it was never there. */
const startSync = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  key: string,
) {
  const boites = registry.get(boitesAtom);
  if (!boites?.whose) return;
  // At once, as a browser lets nobody open a window long after a click.
  yield* enterDrive(boites, registry);
  const person = yield* boites.whose;
  if (person === null) return yield* new Denied();
  registry.set(agreedAtom, { _tag: "person", person });
  registry.set(agreedAtom, { _tag: "sync", key });
});

/** Syncs one module with Boites, or leaves it to each device from now on. */
export const syncModuleAtom = family((_key: string) =>
  fn(({ key, isOn }: SyncModule, { registry }: FnContext) =>
    Effect.gen(function* () {
      if (isOn) yield* startSync(registry, key);
      else registry.set(agreedAtom, { _tag: "apart", key });
      registry.update(askedAtom, (count) => count + 1);
    }),
  ),
);

/** What someone chose between two versions of one. */
export const chooseVersionAtom = fn(
  (
    { key, isTheirs }: { readonly key: string; readonly isTheirs: boolean },
    { registry }: FnContext,
  ) =>
    Effect.sync(() => {
      const { choices, ...state } = registry.get(stateAtom);
      const theirs = choices.get(key);
      if (!theirs) return;
      if (isTheirs) putHere(registry, theirs.module, false);
      // What is there was seen now, so that what is here goes over it.
      registry.set(agreedAtom, { _tag: "agree", key, digest: theirs.digest });
      const others = [...choices].filter(([one]) => one !== key);
      registry.set(stateAtom, { ...state, choices: new Map(others) });
    }),
);
