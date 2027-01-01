import type { SentPicture } from "@shikanime-studio/fade-sdk/shared-module";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { OwnEffect } from "../effects/own-effects";
import type { KeptModule } from "./kept-file";
import type { Mine, Step } from "./kept-round";
import type { Agreed } from "./kept-verdict";
import { Effect, Match } from "effect";
import { make, withEquality } from "effect/reactivity/Atom";
import {
  actionSwitch,
  ownActionsAtom,
  takeActionAtom,
} from "../actions/own-actions";
import { picturesToSend } from "../effects/bring-pictures";
import { ownEffectsAtom } from "../effects/own-effect-atoms";
import { effectActionAtom } from "../effects/write-effects";
import {
  addLiveAtom,
  forgetLiveAtom,
  idOf,
  liveModulesAtom,
  liveSwitch,
  replaceLiveAtom,
} from "../live/live-modules";
import { presetsAtom, presetSwitch } from "../presets/presets";
import { sameItems } from "../same-items";
import { agreedAtom, agreedOf } from "./kept-agreed";
import { saidBy } from "./kept-file";
import { digestOf } from "./kept-files";

/** The modules that someone added to this device, whatever their kind. */

const format = 1;

/** One that never was an effect names no pictures yet. */
const picturesOf = ({ effect }: OwnEffect) =>
  (effect ? picturesToSend(effect) : Effect.succeed([])).pipe(
    // The code is worth more than nothing, and the picture may come later.
    Effect.tapError((error) => Effect.logWarning("No picture sent:", error)),
    Effect.orElseSucceed((): readonly SentPicture[] => []),
  );

const ofEffect = (own: OwnEffect): Mine => {
  const { key, addedAt, source, origin } = own;
  const module: KeptModule = {
    ...{ format, kind: "effect", key, addedAt, source },
    ...(origin && { origin }),
  };
  const whole = Effect.map(picturesOf(own), (pictures) =>
    pictures.length > 0 ? { ...module, pictures } : module,
  );
  return { module, whole };
};

const asItIs = (module: KeptModule): Mine => ({
  ...{ module, whole: Effect.succeed(module) },
});

export const mineAtom = make((get): readonly Mine[] => [
  ...get(ownEffectsAtom).map(ofEffect),
  ...get(presetsAtom).map((preset) =>
    asItIs({ format, kind: "preset", key: presetSwitch(preset), preset }),
  ),
  ...get(ownActionsAtom).map((action) =>
    asItIs({ format, kind: "action", key: actionSwitch(action), action }),
  ),
  ...get(liveModulesAtom).map((live) =>
    asItIs({ format, kind: "live", key: liveSwitch(idOf(live)), live }),
  ),
]);

/** Another one when there is something to send. */
export const saidHereAtom = make((get) =>
  get(mineAtom).flatMap(({ module }) => [module.key, saidBy(module)]),
).pipe(withEquality(sameItems));

const mineBy = (registry: AtomRegistry, key: string) =>
  registry.get(mineAtom).find(({ module }) => module.key === key)?.module;

export const putHere = (
  registry: AtomRegistry,
  module: KeptModule,
  isNew: boolean,
) =>
  Match.value(module).pipe(
    Match.discriminatorsExhaustive("kind")({
      effect: (theirs) =>
        registry.set(effectActionAtom, { _tag: "take", theirs }),
      preset: ({ preset }) =>
        registry.set(presetsAtom, { _tag: "take", preset }),
      action: ({ action }) => registry.set(takeActionAtom, action),
      live: ({ live }) =>
        registry.set(isNew ? addLiveAtom : replaceLiveAtom, live),
    }),
  );

const drop = (registry: AtomRegistry, module: KeptModule) =>
  Match.value(module).pipe(
    Match.discriminatorsExhaustive("kind")({
      effect: ({ key }) =>
        registry.set(effectActionAtom, { _tag: "remove", key }),
      preset: ({ preset: { id } }) =>
        registry.set(presetsAtom, { _tag: "delete", id }),
      action: ({ action: { id } }) => registry.set(ownActionsAtom, id),
      live: ({ live }) => registry.set(forgetLiveAtom, idOf(live)),
    }),
  );

/** A preset has no page to choose on, so the one of this device is kept too. */
function keepCopy(registry: AtomRegistry, mine: KeptModule) {
  if (mine.kind !== "preset") return;
  const { id: _, origin: _origin, ...preset } = mine.preset;
  registry.set(presetsAtom, { _tag: "save", ...preset });
}

/** What someone says of its sync by now, which may have changed meanwhile. */
function agreedNow(registry: AtomRegistry, key: string) {
  const kept = registry.get(agreedAtom);
  return agreedOf(kept, kept.person).get(key);
}

/** What they did while it was sent, of which Boites has to hear. */
function sinceSent(registry: AtomRegistry, key: string): Agreed["since"] {
  if (!mineBy(registry, key)) return "deleted";
  const now = agreedNow(registry, key);
  return now ? now.since : "apart";
}

/**
 * Does on this device what a round left to do. What changed here while that
 * round went on stays as it is, and the next one looks at it. Answers with what
 * only someone can choose.
 */
export const doStep = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  step: Step,
) {
  const { _tag, key } = step;
  if (_tag === "forget") {
    registry.set(agreedAtom, { _tag, key });
    return undefined;
  }
  if (_tag === "gone") {
    const isBack = agreedNow(registry, key)?.since === undefined;
    registry.set(agreedAtom, { _tag: "forget", key });
    if (isBack) registry.set(agreedAtom, { _tag: "sync", key });
    return undefined;
  }
  const mine = mineBy(registry, key);
  if (_tag === "agree") {
    const since = sinceSent(registry, key);
    const agreed = { digest: step.digest, ...(since && { since }) };
    registry.set(agreedAtom, { _tag, key, ...agreed });
    return undefined;
  }
  const here = mine && (yield* digestOf(mine));
  if (here !== step.over) return undefined;
  if (_tag === "delete") {
    // First, or it would count as deleted here.
    registry.set(agreedAtom, { _tag: "forget", key });
    if (mine) drop(registry, mine);
    return undefined;
  }
  if (_tag === "choose" && mine?.kind !== "preset") return step;
  putHere(registry, step.module, !mine);
  if (_tag === "choose" && mine) keepCopy(registry, mine);
  registry.set(agreedAtom, { _tag: "agree", key, digest: step.digest });
  return undefined;
});
