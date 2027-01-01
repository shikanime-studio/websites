import type { ListedAction } from "@shikanime-studio/effects/listed";
import type { FnContext } from "effect/reactivity/Atom";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import {
  ActionDeclarationSchema,
  describeAction,
} from "@shikanime-studio/effects";
import { Effect, Schema } from "effect";
import {
  fn,
  keepAlive,
  kvs,
  make,
  runtime,
  writable,
} from "effect/reactivity/Atom";
import { agreedAtom } from "../kept/kept-agreed";
import { pluginsOffAtom } from "../plugins/off-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";

/** The actions that someone added and let change edits. */

export const OwnActionSchema = Schema.Struct({
  /** Which of the marketplace it is. */
  id: Schema.String,
  source: Schema.String,
  declaration: ActionDeclarationSchema,
});
export type OwnAction = typeof OwnActionSchema.Type;

/** What the settings call it, next to the rendering modules. */
export const actionSwitch = ({ id }: Pick<OwnAction, "id">): string =>
  `action.${id}`;

const storedActionsAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-actions",
    schema: Schema.Array(OwnActionSchema),
    defaultValue: (): readonly OwnAction[] => [],
  }),
);

/** Setting it to an id forgets that one. */
export const ownActionsAtom = writable(
  (get) => get(storedActionsAtom),
  (ctx, forgotten: string) => {
    const key = actionSwitch({ id: forgotten });
    ctx.set(agreedAtom, { _tag: "deleted", key });
    ctx.set(
      storedActionsAtom,
      ctx.get(storedActionsAtom).filter(({ id }) => id !== forgotten),
    );
  },
);

/** One with others, or its next version in its place. */
const withAction = (
  all: readonly OwnAction[],
  own: OwnAction,
): readonly OwnAction[] =>
  all.some(({ id }) => id === own.id)
    ? all.map((one) => (one.id === own.id ? own : one))
    : [...all, own];

/** Takes one of another device, where they were asked about it. */
export const takeActionAtom = writable(
  () => null,
  (ctx, own: OwnAction) =>
    ctx.set(storedActionsAtom, withAction(ctx.get(storedActionsAtom), own)),
);

/** Those to start, in the order in which they were added. */
export const actionsOnAtom = make((get): readonly OwnAction[] => {
  const off = get(pluginsOffAtom);
  return get(ownActionsAtom).filter((own) => !off.includes(actionSwitch(own)));
});

/**
 * Adds one of the marketplace, or its next version in its place. Only for who
 * was asked whether it may change edits.
 */
export const installActionAtom = keepAlive(
  fn(
    Effect.fnUntraced(function* (
      { id, source }: Pick<ListedAction, "id" | "source">,
      { registry }: FnContext,
    ) {
      const declaration = yield* describeAction(source);
      const own = { id, source, declaration };
      const others = registry.get(storedActionsAtom);
      const isThere = others.some((one) => one.id === id);
      registry.set(storedActionsAtom, withAction(others, own));
      // One that was off when it was deleted would stay off for no reason.
      if (!isThere) {
        registry.set(switchPluginAtom, { id: actionSwitch(own), isOn: true });
      }
    }),
  ),
);
