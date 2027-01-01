import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Offered } from "./offers";
import { Effect } from "effect";
import { family, writable } from "effect/reactivity/Atom";
import { editingAnswers } from "../assistant/assistant-edits";
import { PAGE_POLICY } from "../config";
import { editsRuntime } from "../edits/edit-session";
import { GlobalLayerId, shownVersion } from "../edits/edits";
import { effectsLoaded } from "../effects/own-effect-atoms";
import { keepMade } from "../effects/write-effects";
import { addLiveAtom, idOf, liveSwitch } from "../live/live-modules";
import { underModuleAtom } from "../live/under-module";
import { chatAtom } from "./ask-atoms";
import { versionsOf } from "./ask-work";
import { decided, Offered as Offers, offersAtom, openOffer } from "./offers";
import { addedSkillsAtom, withSkill } from "./skills";

/** Keeping what the assistant made, or not. Only the person gets here. */

type MadeEffect = Extract<Offered, { _tag: "Effect" }>;

/** Edits the photo with it, the way that the picture in the chat shows it. */
const use = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  photo: string,
  { effect, shown }: MadeEffect,
) {
  const { id, label } = effect.declaration;
  const edits = (yield* versionsOf(registry, [photo])).get(photo);
  yield* editingAnswers.edit_photo(
    {
      ...{ photo, label },
      ...(edits && { base: shownVersion(edits).id }),
      commands: Object.entries(shown).map(([param, value]) => ({
        ...{ _tag: "adjust", layer: GlobalLayerId, module: id, param, value },
      })),
    },
    registry,
    "",
  );
});

const keepEffect = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  photo: string | undefined,
  made: MadeEffect,
) {
  const { source, effect, shown } = made;
  yield* effectsLoaded(registry);
  yield* keepMade(registry, {
    ...{ key: crypto.randomUUID(), source, effect, shown },
    madeBy: "assistant",
  });
  // The photo may be gone by now. The effect is there either way.
  if (photo !== undefined) {
    yield* Effect.ignore(use(registry, photo, made), { log: true });
  }
});

const keep = (
  registry: AtomRegistry,
  photo: string | undefined,
  offered: Offered,
) =>
  Offers.$match(offered, {
    Effect: (made) => keepEffect(registry, photo, made),
    Skill: ({ skill }) =>
      Effect.map(
        withSkill(registry.get(addedSkillsAtom), skill, PAGE_POLICY.ask),
        (skills) => registry.set(addedSkillsAtom, skills),
      ),
    Module: ({ live }) =>
      Effect.sync(() => {
        registry.set(addLiveAtom, live);
        registry.set(underModuleAtom, liveSwitch(idOf(live)));
      }),
  });

export const keepOfferAtom = family((id: string) =>
  editsRuntime.fn(
    Effect.fnUntraced(function* (_: void, { registry }: FnContext) {
      const open = openOffer(registry.get(offersAtom), id);
      if (!open) return;
      const photo = registry
        .get(chatAtom)
        .find((one) => one.id === open.exchange)?.photo;
      yield* keep(registry, photo, open.offered);
      registry.update(offersAtom, (offers) => decided(offers, id, "kept"));
    }),
  ),
);

export const dropOfferAtom = writable(
  () => null,
  (ctx, id: string) =>
    ctx.set(offersAtom, decided(ctx.get(offersAtom), id, "dropped")),
);
