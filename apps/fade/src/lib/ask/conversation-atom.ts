import type { Language } from "@shikanime-studio/design/i18n";
import type { Tool } from "@shikanime-studio/harness";
import type { RenderPlugin } from "@shikanime-studio/images";
import type { Ability, AssistantTool } from "../assistant/assistant-tools";
import type { Asker } from "./ask-tools";
import { Memory, Skill } from "@shikanime-studio/harness";
import { Effect } from "effect";
import { family, keepAlive, make } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { editsRuntime } from "../edits/edit-session";
import { assistantToolsAtom, pluginsAtom } from "../plugins/plugin-atoms";
import { answererAtom, seesPicturesAtom } from "./ask-model";
import { ownTool, sliderTool } from "./ask-tools";
import { askable, instructionsFor } from "./ask-words";
import { OnScreen } from "./ask-work";
import { notesAtom, notesIn } from "./notes";
import { loadConversation, openModel, spawn } from "./open-model";
import { skillsAtom } from "./skills";

const { mostRounds, sumsUpAt, shareOfRoom } = PAGE_POLICY.ask;

/** The conversation with whoever answers, and the tools that it has. */

const View = "view_photo";

/** A model on the device looks at the photo on screen, and at no other. */
const viewTool = (view: Ability, asker: Asker) =>
  Effect.map(
    ownTool(
      view,
      {
        description: "Shows you the photo on screen, as it is now.",
        inputSchema: { type: "object", properties: {} },
      },
      asker,
    ),
    ({ run, ...tool }): Tool.Tool => ({
      ...tool,
      run: () => run({ photo: OnScreen, longEdge: PAGE_POLICY.ask.edge }),
    }),
  );

interface Offered {
  readonly modules: readonly RenderPlugin[];
  readonly abilities: readonly AssistantTool[];
}

/** All tools for a model with room for them, and else the sliders. */
const toolsFor = Effect.fnUntraced(function* (
  { modules, abilities }: Offered,
  asker: Asker,
) {
  const sliders = yield* Effect.forEach(modules, (module) =>
    sliderTool(module, asker),
  );
  if (asker.provider === null) {
    const views = abilities.filter(({ id }) => id === View);
    return [
      ...sliders,
      ...(yield* Effect.forEach(views, (view) => viewTool(view, asker))),
    ];
  }
  const { wordsOf } = yield* Effect.promise(() => import("./tool-words"));
  const own = yield* Effect.forEach(abilities, (ability) => {
    const told = wordsOf(ability);
    return told
      ? Effect.map(ownTool(ability, told, asker), (tool) => [tool])
      : Effect.succeed([]);
  });
  return [...sliders, ...own.flat()];
});

/** How many were begun on purpose. One more, and the next begins anew. */
export const talksAtom = keepAlive(make(0));

/**
 * It remembers what was said, whichever photo is on screen. Another model, or
 * other modules, begin anew.
 */
export const conversationAtom = family((language: Language) =>
  editsRuntime.atom((get) =>
    Effect.gen(function* () {
      get(talksAtom);
      const modules = askable(get(pluginsAtom));
      const seesPictures = get(seesPicturesAtom(language));
      const abilities = get(assistantToolsAtom).filter(
        ({ id }) => seesPictures || id !== View,
      );
      const answerer = get(answererAtom(language));
      const provider =
        answerer._tag === "Provider" ? answerer.account.provider : null;
      // A change of these doesn't end a chat. The next one has it.
      const notes = get.once(notesAtom);
      const skills = provider ? get.once(skillsAtom) : [];
      const Conversation = yield* Effect.promise(loadConversation);
      const { ask } = yield* Conversation.make({
        model: yield* openModel(answerer, language, seesPictures),
        instructions: instructionsFor({
          ...{ tools: provider ? "all" : "sliders", seesPictures },
          ...{ notes, skills },
        }),
        tools: [
          ...(yield* toolsFor(
            { modules, abilities },
            { registry: get.registry, provider },
          )),
          ...Memory.tools(notesIn(get.registry, PAGE_POLICY.ask)),
          ...(skills.length > 0 ? [Skill.tool(skills)] : []),
        ],
        ...(provider && { spawn, mostRounds, sumsUpAt, shareOfRoom }),
      });
      return { ask, modules, id: crypto.randomUUID() };
    }),
  ),
);
