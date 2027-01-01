import type { Capability as Capabilities } from "@shikanime-studio/modules";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Capability, Declaration, Primitives } from "@shikanime-studio/modules";
import { Record, Schema } from "effect";
import {
  keepAlive,
  kvs,
  make,
  runtime,
  withEquality,
  writable,
} from "effect/reactivity/Atom";
import { agreedAtom } from "../kept/kept-agreed";
import { pluginsOffAtom } from "../plugins/off-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { sameItems } from "../same-items";

/**
 * Modules that run as JavaScript, sealed off, and have a panel. They are kept in
 * this browser, with what the person allowed them and what they keep themselves.
 */

export const LiveSchema = Schema.Struct({
  source: Schema.String,
  /** What it said of itself when it was added. */
  declaration: Declaration.Declaration,
  /** Not there for one that a person opened. */
  madeBy: Schema.optionalKey(Schema.Literal("assistant")),
});
export type LiveModule = typeof LiveSchema.Type;

export const idOf = ({ declaration }: LiveModule): string => declaration.id;

/** What the settings call it, next to the rendering modules. */
export const liveSwitch = (id: string): string => `live.${id}`;

const storage = runtime(BrowserKeyValueStore.layerLocalStorage);

const storedAtom = keepAlive(
  kvs({
    ...{ runtime: storage, key: "fade-live-modules" },
    schema: Schema.Array(LiveSchema),
    defaultValue: (): ReadonlyArray<LiveModule> => [],
  }),
);

export type Allowed = Readonly<
  Record<string, ReadonlyArray<Capabilities.Capability>>
>;

/** What each may always get at, by its id. */
const allowedAtom = keepAlive(
  kvs({
    ...{ runtime: storage, key: "fade-live-allowed" },
    schema: Schema.Record(Schema.String, Schema.Array(Capability.Capability)),
    defaultValue: (): Allowed => ({}),
  }),
);

/** What each keeps for itself, by its id. */
export const keptByAtom = keepAlive(
  kvs({
    ...{ runtime: storage, key: "fade-live-kept" },
    schema: Schema.Record(Schema.String, Primitives.Kept),
    defaultValue: (): Readonly<Record<string, Primitives.Kept>> => ({}),
  }),
);

/** All of them, on or off, in the order in which they were added. */
export const liveModulesAtom = make((get) => get(storedAtom)).pipe(
  withEquality(sameItems),
);

/** Those to have a panel for. */
export const liveOnAtom = make((get) => {
  const off = get(pluginsOffAtom);
  return get(liveModulesAtom).filter(
    (live) => !off.includes(liveSwitch(idOf(live))),
  );
}).pipe(withEquality(sameItems));

/** Adds one, or its next version in its place. */
export const withLive = (
  all: ReadonlyArray<LiveModule>,
  live: LiveModule,
): ReadonlyArray<LiveModule> =>
  all.some((one) => idOf(one) === idOf(live))
    ? all.map((one) => (idOf(one) === idOf(live) ? live : one))
    : [...all, live];

/** The same for one of another device, which doesn't switch it on. */
export const replaceLiveAtom = writable(
  () => null,
  (ctx, live: LiveModule) => {
    const before = ctx.get(storedAtom).find((one) => idOf(one) === idOf(live));
    // Nobody can tell whether other code is from the same author: it asks anew.
    if (before?.source !== live.source) {
      ctx.set(allowedAtom, Record.remove(ctx.get(allowedAtom), idOf(live)));
    }
    ctx.set(storedAtom, withLive(ctx.get(storedAtom), live));
  },
);

export const addLiveAtom = writable(
  () => null,
  (ctx, live: LiveModule) => {
    ctx.set(replaceLiveAtom, live);
    // One that was off when it was deleted would stay off for no reason.
    ctx.set(switchPluginAtom, { id: liveSwitch(idOf(live)), isOn: true });
  },
);

/** Nothing of it is left: one of the same name starts anew, and asks again. */
export const forgetLiveAtom = writable(
  () => null,
  (ctx, id: string) => {
    ctx.set(agreedAtom, { _tag: "deleted", key: liveSwitch(id) });
    ctx.set(
      storedAtom,
      ctx.get(storedAtom).filter((live) => idOf(live) !== id),
    );
    ctx.set(allowedAtom, Record.remove(ctx.get(allowedAtom), id));
    ctx.set(keptByAtom, Record.remove(ctx.get(keptByAtom), id));
  },
);

export interface Allowance {
  readonly id: string;
  readonly capability: Capabilities.Capability;
  readonly isAllowed: boolean;
}

/** What is allowed once one more was, or was taken back. */
export const allowedWith = (
  all: Allowed,
  { id, capability, isAllowed }: Allowance,
): Allowed => {
  const key = Capability.keyOf(capability);
  const others = (all[id] ?? []).filter((one) => Capability.keyOf(one) !== key);
  return { ...all, [id]: isAllowed ? [...others, capability] : others };
};

/** What each may always get at. Setting it changes one of them. */
export const allowanceAtom = writable(
  (get) => get(allowedAtom),
  (ctx, allowance: Allowance) =>
    ctx.set(allowedAtom, allowedWith(ctx.get(allowedAtom), allowance)),
);
