import { isSharedModule } from "@shikanime-studio/fade-sdk/shared-module";
import { Record } from "effect";
import { make, withEquality } from "effect/reactivity/Atom";
import { ownEffectsAtom } from "../effects/own-effect-atoms";
import { stoppedModulesAtom } from "../market/market-atoms";
import { presetsAtom, presetSwitch } from "../presets/presets";
import { sameItems } from "../same-items";
import { settingsAtom } from "../settings";

/** What is off: what someone switched off, and what an admin stopped. */

const noneAreOff: readonly string[] = [];

/** What the settings call those that someone switched off here. */
export const switchedOffAtom = make(
  (get) => get(settingsAtom).pluginsOff ?? noneAreOff,
).pipe(withEquality(sameItems));

interface AddedModule {
  readonly origin: string;
  readonly switchId: string;
}

/** Those that people shared and that were added here. */
const sharedHereAtom = make((get): readonly AddedModule[] =>
  [
    ...get(ownEffectsAtom).map(({ effect, origin }) => ({
      ...{ origin: origin?.id, switchId: effect?.declaration.id },
    })),
    ...get(presetsAtom).map((preset) => ({
      ...{ origin: preset.origin, switchId: presetSwitch(preset) },
    })),
  ].flatMap(({ origin, switchId }) =>
    origin !== undefined && switchId !== undefined && isSharedModule(origin)
      ? [{ origin, switchId }]
      : [],
  ),
);

/**
 * Why an admin stopped what is here, by what the settings call it. The server
 * is only asked for that once something is here that people shared.
 */
export const stoppedHereAtom = make((get): Readonly<Record<string, string>> => {
  const here = get(sharedHereAtom);
  if (here.length === 0) return {};
  const reasons = get(stoppedModulesAtom);
  return Record.fromEntries(
    here.flatMap(({ origin, switchId }) => {
      const reason = reasons.get(origin);
      return reason === undefined ? [] : [[switchId, reason] as const];
    }),
  );
});

/** What photos are drawn without, and what no list offers. */
export const pluginsOffAtom = make((get): readonly string[] => {
  const switched = get(switchedOffAtom);
  const stopped = Object.keys(get(stoppedHereAtom));
  return [...switched, ...stopped.filter((id) => !switched.includes(id))];
}).pipe(withEquality(sameItems));
