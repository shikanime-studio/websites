import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { Tool } from "@shikanime-studio/harness";
import { Effect, Schema } from "effect";
import { getResult } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { ownEffectsAtom } from "../effects/own-effect-atoms";
import { withFreeId } from "../effects/own-effects";
import { readSource, tryDrawing } from "../effects/try-effect";
import { idsIn } from "../effects/write-effects";
import { idOf, liveModulesAtom } from "../live/live-modules";
import { tryModule } from "../live/live-trial";
import { changeTool, withoutFence } from "../making/change-tool";
import { shownWith } from "../making/drafts";
import { engineRuntime } from "../photos/photo-engine";
import { offer, Offered } from "./offers";
import { addedSkillsAtom, skillFrom, skillsAtom, withSkill } from "./skills";

/**
 * Making what Fade lacks. What comes of it is tried in the seal and put before
 * the person, and a model has no way to keep it.
 */

const OnOffer =
  "It works, and the person sees it with a button to keep it. It is not in Fade or on a photo until they press that.";

/** Makes an effect of its code, and draws with it. */
const tryEffect = (registry: AtomRegistry, source: string) =>
  Effect.flatMap(Effect.orDie(getResult(registry, engineRuntime)), (engine) =>
    Effect.tap(readSource(source), tryDrawing).pipe(Effect.provide(engine)),
  );

const effectTool = (registry: AtomRegistry) =>
  Effect.map(
    changeTool({
      ...{ source: "", other: undefined },
      tidy: (code) => {
        const taken = idsIn(registry.get(ownEffectsAtom));
        return withFreeId(code, (id) => taken.includes(id));
      },
      make: (source) => tryEffect(registry, source),
      onMade: ({ source, effect, said, shown }) =>
        Effect.sync(() =>
          offer(registry, {
            said,
            offered: Offered.Effect({
              ...{ source, effect, shown: shownWith(effect, shown) },
            }),
          }),
        ),
    }),
    ({ run, inputSchema }): Tool.Tool => ({
      ...{ name: "make_effect", inputSchema },
      description:
        "Makes a new effect for photos, for what no module of Fade does. Say first that there is none. It takes the whole code, tries it, and offers it to the person. Read the skill make-an-effect before.",
      run: (input) => Effect.as(run(input), OnOffer),
    }),
  );

const Written = Schema.Struct({
  title: Schema.String,
  description: Schema.String,
  instructions: Schema.String,
  said: Schema.String,
});

const text = (description: string) => ({ type: "string", description });

const refusedFor = ({ message }: { readonly message: string }) =>
  new Tool.Refused({ message });

const skillTool = (registry: AtomRegistry): Tool.Tool => ({
  name: "make_skill",
  description:
    "Writes down how to do something, as a skill for later chats, and offers it to the person. Only when they ask for that.",
  inputSchema: {
    type: "object",
    properties: {
      title: text("What the person calls it, in a few words"),
      description: text("What it does and when to use it, in a sentence"),
      instructions: text("What to do, step by step"),
      said: text("What it is for, in a short sentence for the person"),
    },
    required: ["title", "description", "instructions", "said"],
    additionalProperties: false,
  },
  run: Effect.fnUntraced(function* (input) {
    const { said, ...written } = yield* Schema.decodeUnknownEffect(Written)(
      input,
    ).pipe(Effect.mapError(refusedFor));
    const taken = registry.get(skillsAtom).map(({ name }) => name);
    const skill = yield* Effect.fromOption(skillFrom(written, { taken })).pipe(
      Effect.mapError(() =>
        refusedFor({
          message:
            "It needs a title, a description of at most 1024 signs, and instructions.",
        }),
      ),
    );
    yield* Effect.mapError(
      withSkill(registry.get(addedSkillsAtom), skill, PAGE_POLICY.ask),
      ({ reason }) => refusedFor({ message: `It can't be kept: ${reason}.` }),
    );
    offer(registry, {
      said,
      offered: Offered.Skill({ skill: { ...skill, madeBy: "assistant" } }),
    });
    return OnOffer;
  }),
});

const Coded = Schema.Struct({ code: Schema.String, said: Schema.String });

/** The code under an id of its own, or of the one of the assistant it changes. */
const freeIn = (registry: AtomRegistry, code: string): string => {
  const others = registry
    .get(liveModulesAtom)
    .filter(({ madeBy }) => madeBy !== "assistant")
    .map(idOf);
  return withFreeId(code, (id) => others.includes(id));
};

const moduleTool = (registry: AtomRegistry): Tool.Tool => ({
  name: "make_module",
  description:
    "Makes a panel with buttons and sliders beside the photo, or a tool for you, for something that the person wants to do again and again. It takes the whole code, starts it once, and offers it to the person. Read the skill make-a-module before.",
  inputSchema: {
    type: "object",
    properties: {
      code: text("All of the code"),
      said: text("What it is for, in a short sentence for the person"),
    },
    required: ["code", "said"],
    additionalProperties: false,
  },
  run: Effect.fnUntraced(function* (input) {
    const { code, said } = yield* Schema.decodeUnknownEffect(Coded)(input).pipe(
      Effect.mapError(refusedFor),
    );
    const live = yield* tryModule(freeIn(registry, withoutFence(code))).pipe(
      Effect.mapError(refusedFor),
    );
    // It never gets at more than the assistant does.
    if (live.declaration.needs.some(({ _tag }) => _tag === "network")) {
      return yield* refusedFor({ message: "It can't use the internet." });
    }
    offer(registry, {
      said,
      offered: Offered.Module({ live: { ...live, madeBy: "assistant" } }),
    });
    return OnOffer;
  }),
});

export const makeTools = (registry: AtomRegistry) =>
  Effect.map(effectTool(registry), (effect) => [
    effect,
    skillTool(registry),
    moduleTool(registry),
  ]);
