import type {
  ListedAction,
  ListedEffect,
  ListedPlugin,
  ListedPreset,
} from "@shikanime-studio/effects/listed";
import type { RenderPlugin } from "@shikanime-studio/images";
import type { LucideIcon } from "lucide-react";
import type { MessageKey } from "../../i18n/messages";
import type { OwnAction } from "../actions/own-actions";
import type { OwnEffect } from "../effects/own-effects";
import type { SharedGuide } from "../guide/guide-pages";
import type { LiveModule } from "../live/live-modules";
import type { Preset } from "../presets/presets";
import type { ModuleTag } from "./module-tags";
import type { Tried } from "./tried";
import { listedPlugins } from "@shikanime-studio/effects/listed";
import { actionSwitch } from "../actions/own-actions";
import { idOf as idOfLive, liveSwitch } from "../live/live-modules";
import { builtinPresets, presetSwitch } from "../presets/presets";
import { plugins } from "./plugins";
import { toolLooks } from "./tool-looks";

/**
 * All that Fade is made of, all that people added to it, and all that there is
 * to add, as one list.
 */

interface Base {
  /** Its address. It stays the same when someone adds it. */
  readonly id: string;
  readonly tags: readonly ModuleTag[];
}

/** One that is here, and that can be switched off. */
interface Here extends Base {
  /** What the settings call it. An effect that was never made has none yet. */
  readonly switchId: string | undefined;
}

/** A rendering module that Fade comes with. */
export interface ToolModule extends Here {
  readonly _tag: "tool";
  readonly plugin: RenderPlugin;
}

/** Fade has these for something else than how a photo looks. */
export interface PartModule extends Here {
  readonly _tag: "part";
  readonly icon: LucideIcon;
  /** Its name, where that is not the same in every language. */
  readonly title: MessageKey | undefined;
  readonly name: string;
  readonly about: MessageKey;
  /** The one that it has with others of its kind. */
  readonly guide: SharedGuide;
}

export interface PresetModule extends Here {
  readonly _tag: "preset";
  readonly preset: Preset;
  /** What the marketplace has of it now. */
  readonly listed: ListedPreset | undefined;
}

/** An effect that someone wrote or added. */
export interface EffectModule extends Here {
  readonly _tag: "effect";
  readonly effect: OwnEffect;
  readonly listed: ListedEffect | undefined;
}

/** What someone lets change the edits of photos. */
export interface ActionModule extends Here {
  readonly _tag: "action";
  readonly action: OwnAction;
  readonly listed: ListedAction | undefined;
}

/** One with a panel, which runs sealed off and asks for what it needs. */
export interface LiveOne extends Here {
  readonly _tag: "live";
  readonly live: LiveModule;
}

/** One of the marketplace that is not here. */
export interface NewModule extends Base {
  readonly _tag: "new";
  readonly listed: ListedPlugin;
}

export type Module =
  | ToolModule
  | PartModule
  | PresetModule
  | EffectModule
  | ActionModule
  | LiveOne
  | NewModule;

/** What the switch of a module turns on and off. */
type Switched =
  | { readonly _tag: "here"; readonly id: string }
  | { readonly _tag: "new"; readonly listed: ListedPlugin }
  | { readonly _tag: "none" };

/** One that is not here yet has a switch too, which brings it along. */
export function switchOf(module: Module): Switched {
  if (module._tag === "new") return { _tag: "new", listed: module.listed };
  const { switchId } = module;
  return switchId === undefined
    ? { _tag: "none" }
    : { _tag: "here", id: switchId };
}

const toolModules = plugins.map((plugin): ToolModule => ({
  ...{ _tag: "tool", id: plugin.id, switchId: plugin.id, plugin },
  tags: toolLooks[plugin.id]?.tags ?? [],
}));

const ownPresetModules = builtinPresets.map((preset): PresetModule => ({
  ...{ _tag: "preset", id: preset.id, switchId: presetSwitch(preset), preset },
  ...{ listed: undefined, tags: ["preset"] },
}));

const isEffect = (listed: ListedPlugin): listed is ListedEffect =>
  listed._tag === "effect";
const isAction = (listed: ListedPlugin): listed is ListedAction =>
  listed._tag === "action";
const isPreset = (listed: ListedPlugin): listed is ListedPreset =>
  listed._tag === "preset";

interface Listing {
  readonly actions?: readonly OwnAction[];
  readonly effects?: readonly OwnEffect[];
  readonly live?: readonly LiveModule[];
  readonly presets?: readonly Preset[];
  readonly parts?: readonly PartModule[];
  readonly market?: readonly ListedPlugin[];
  /** One that someone has the link of. */
  readonly linked?: ListedPlugin | undefined;
}

/**
 * The addresses of modules that are here. Two devices can bring the same one,
 * and each has its own.
 */
function createAddresses(presets: readonly Preset[]) {
  // Their author shares them under the id that they have here.
  const taken = new Set(
    presets.flatMap(({ id, origin }) => (origin === undefined ? [id] : [])),
  );
  return {
    isTaken: (id: string) => taken.has(id),
    take: (origin: string | undefined, key: string): string => {
      const id = origin === undefined || taken.has(origin) ? key : origin;
      taken.add(id);
      return id;
    },
  };
}

type Addresses = ReturnType<typeof createAddresses>;
type Market = readonly ListedPlugin[];

const effectModule =
  ({ take }: Addresses, market: Market) =>
  (effect: OwnEffect): EffectModule => {
    const origin = effect.origin?.id;
    const listed = market.filter(isEffect).find(({ id }) => id === origin);
    return {
      ...{ _tag: "effect", id: take(origin, effect.key), effect, listed },
      switchId: effect.effect?.declaration.id,
      tags: ["added", ...(listed?.tags ?? [])],
    };
  };

/** Those that people save are only among the presets. */
const presetModule =
  ({ take }: Addresses, market: Market) =>
  (preset: Preset): readonly PresetModule[] => {
    const { id, origin } = preset;
    if (origin === undefined) return [];
    const listed = market.filter(isPreset).find((one) => one.id === origin);
    return [
      {
        ...{ _tag: "preset", id: take(origin, id), preset, listed },
        switchId: presetSwitch(preset),
        tags: ["added", ...(listed?.tags ?? []), "preset"],
      },
    ];
  };

const actionModule =
  ({ take }: Addresses, market: Market) =>
  (action: OwnAction): ActionModule => {
    const id = take(undefined, action.id);
    const listed = market.filter(isAction).find((one) => one.id === id);
    return {
      ...{ _tag: "action", id, switchId: actionSwitch(action), action, listed },
      tags: ["added", ...(listed?.tags ?? []), "action"],
    };
  };

/** Its address tells it from an effect of the same name. */
const liveModule = (live: LiveModule): LiveOne => {
  const id = liveSwitch(idOfLive(live));
  return { _tag: "live", id, switchId: id, live, tags: ["added", "panel"] };
};

const newModule = (listed: ListedPlugin): NewModule => ({
  ...{ _tag: "new", id: listed.id, listed },
  tags: [
    "new",
    ...listed.tags,
    ...(isPreset(listed) ? (["preset"] as const) : []),
    ...(isAction(listed) ? (["action"] as const) : []),
  ],
});

/** Each once, whatever someone added. */
export function listModules({
  actions = [],
  effects = [],
  live = [],
  presets = [],
  parts = [],
  market: listed = listedPlugins,
  linked,
}: Listing): readonly Module[] {
  // The marketplace has the last word on what it has too.
  const market =
    linked && !listed.some(({ id }) => id === linked.id)
      ? [...listed, linked]
      : listed;
  const addresses = createAddresses(presets);
  const added = [
    ...effects.map(effectModule(addresses, market)),
    ...presets.flatMap(presetModule(addresses, market)),
    ...actions.map(actionModule(addresses, market)),
    ...live.map(liveModule),
  ];
  /** A preset of one's own has no page, so its link shows what others see. */
  const isLinked = (id: string): boolean =>
    id === linked?.id && !added.some((one) => one.id === id);
  return [
    ...added,
    ...toolModules,
    ...ownPresetModules,
    ...market
      .filter(({ id }) => !addresses.isTaken(id) || isLinked(id))
      .map(newModule),
    ...parts,
  ];
}

/** Whether it changes how photos look. */
const isLook = ({ _tag }: Module): boolean => _tag !== "part";

/** What to draw to show what it does, where a photo can show that. */
export function triedOf(module: Module): Tried | undefined {
  switch (module._tag) {
    case "new":
      // One photo can't show what is done to several.
      return isAction(module.listed) ? undefined : module.listed;
    case "tool": {
      const { id, plugin } = module;
      const shown = toolLooks[id]?.shown;
      return shown && { _tag: "tool", id, sliders: plugin.params, shown };
    }
    case "preset": {
      const { id, modules } = module.preset;
      return { _tag: "preset", id, modules };
    }
    case "effect": {
      const { effect } = module.effect;
      const shown = module.effect.shown ?? module.listed?.shown;
      if (!effect) return undefined;
      const { id } = effect.declaration;
      return { _tag: "own", id, effect, ...(shown && { shown }) };
    }
    case "action":
    case "live":
    case "part":
      return undefined;
  }
}

/** Whether a step can have it. A photo has one lens, whatever its steps. */
export const isStep = (module: Module): boolean =>
  module._tag !== "tool" || module.plugin.kind !== "lens";

/** What goes by this key in Boites, for one that someone added. */
export function keyOf(module: Module): string | undefined {
  if (module._tag === "effect") return module.effect.key;
  const isAdded = module.tags.includes("added") && module._tag !== "new";
  return isAdded ? module.switchId : undefined;
}

/** The place in the list: what a photo can show first, then other looks. */
export const placeOf = (module: Module): number =>
  triedOf(module) ? 0 : isLook(module) ? 1 : 2;

/** One with the words of the language of the page. */
export interface ModuleWords {
  readonly module: Module;
  readonly name: string;
  /** All that a search finds it by, beside its name. */
  readonly said: readonly string[];
  readonly tags: readonly ModuleTag[];
}

const Blank = /\s+/;

/** Those that have every tag, and every word of a search somewhere. */
export function findModules<Words extends ModuleWords>(
  modules: readonly Words[],
  {
    find,
    tags,
  }: { readonly find: string; readonly tags: readonly ModuleTag[] },
): readonly Words[] {
  const words = find.toLowerCase().split(Blank);
  return modules.filter((one) => {
    if (!tags.every((tag) => one.tags.includes(tag))) return false;
    const said = [one.name, ...one.said].join(" ").toLowerCase();
    return words.every((word) => said.includes(word));
  });
}
