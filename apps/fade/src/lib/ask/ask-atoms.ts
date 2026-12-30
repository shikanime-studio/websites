import type { Language } from "@shikanime-studio/design/i18n";
import type { FnContext } from "effect/reactivity/Atom";
import type { Asked, Ending, Working } from "./asked";
import { BuiltInModel, Model } from "@shikanime-studio/harness";
import { createClientOnlyFn } from "@tanstack/react-start";
import { Cause, Effect, Exit, Option, Stream } from "effect";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { idOf } from "../assistant/assistant-photos";
import { editsRuntime } from "../edits/edit-session";
import { commit, shownVersion, systemStamp } from "../edits/edits";
import {
  activeEditsAtom,
  editActionAtom,
  shownUpToAtom,
} from "../edits/edits-atoms";
import { galleryViewAtom } from "../photos/gallery-atoms";
import { pluginsAtom } from "../plugins/plugin-atoms";
import { openAccess } from "./access-store";
import { answererAtom, optionsFor } from "./ask-model";
import { askTool, workAtom } from "./ask-tools";
import { askable, Instructions, situationOf } from "./ask-words";
import { begin, end, heard, NoAsk } from "./asked";

/** Asking for an edit of the photo on screen, in words. */

/** Whether the field for it is there. */
export const isAskOpenAtom = keepAlive(make(false));

/** The last ask, and what came of it. */
export const askedAtom = keepAlive(make<Asked>(NoAsk));

/** Large, so it comes with the first use, and never to the server. */
const loadConversation = createClientOnlyFn(
  () => import("@shikanime-studio/harness/conversation"),
);

/** Which photo is on screen, by what its edits are kept under. */
const keyAtom = make((get) => get(activeEditsAtom)?.key ?? null);

/** Ends once another photo comes on screen. */
const leaves = (get: FnContext, key: string) =>
  get.stream(keyAtom).pipe(
    Stream.filter((now) => now !== key),
    Stream.runHead,
  );

/**
 * It remembers what was asked of this photo, to be told "a bit less". Another
 * model begins anew.
 */
export const conversationAtom = family((language: Language) =>
  editsRuntime.atom((get) =>
    Effect.gen(function* () {
      const modules = askable(get(pluginsAtom));
      // Another photo is another conversation.
      get(keyAtom);
      const answerer = get(answererAtom(language));
      const Conversation = yield* Effect.promise(loadConversation);
      const { ask } = yield* Conversation.make({
        model:
          answerer._tag === "Provider"
            ? {
                ...(yield* openAccess(answerer.account.access)),
                model: answerer.model,
              }
            : BuiltInModel.make(optionsFor(language)),
        instructions: Instructions,
        tools: yield* Effect.forEach(modules, (module) =>
          askTool(module, get.registry),
        ),
      });
      return { ask, modules };
    }),
  ),
);

/** How it ended, unless it was cut short. */
const endingOf = (exit: Exit.Exit<unknown, unknown>): Ending => {
  if (Exit.isSuccess(exit)) return "done";
  if (Cause.hasInterruptsOnly(exit.cause)) return "stopped";
  const failure = Option.getOrNull(Cause.findErrorOption(exit.cause));
  return failure instanceof Model.ModelFailed ? failure.reason : "broken";
};

export interface NewAsk {
  readonly text: string;
  readonly language: Language;
}

/** Does what is asked of the photo on screen. `Interrupt` stops it. */
export const askAtom = editsRuntime.fn(
  Effect.fnUntraced(function* ({ text, language }: NewAsk, get: FnContext) {
    const { registry } = get;
    const { selectedFile } = yield* get.result(galleryViewAtom);
    const active = registry.get(activeEditsAtom);
    if (!selectedFile || !active) return;
    // A slider that was just moved is an edit of the person, and not undone.
    const edits = commit(active.edits, systemStamp);
    const { key } = active;
    if (edits !== active.edits)
      registry.set(activeEditsAtom, { ...active, edits });
    const { id: before } = shownVersion(edits);
    // What it does is to be seen.
    registry.set(shownUpToAtom, null);

    const photo = idOf(selectedFile);
    registry.set(workAtom, { photo, base: before, who: "assistant" });
    let asked: Working = begin(key, before);
    let isCutShort = false;
    const show = (next: Working) =>
      Effect.sync(() => {
        asked = next;
        registry.set(askedAtom, next);
      });
    /** What the page sees is more than how the conversation ended. */
    const ended = (exit: Exit.Exit<unknown, unknown>): Ending => {
      if (registry.get(workAtom).who === "person") return "overtaken";
      if (registry.get(keyAtom) !== key) return "stopped";
      const ending = endingOf(exit);
      return ending === "done" && isCutShort ? "cutShort" : ending;
    };

    yield* Effect.gen(function* () {
      yield* show(asked);
      const conversation = yield* get.result(conversationAtom(language));
      const situation = situationOf(edits, conversation.modules);
      yield* conversation.ask({ text, situation }).pipe(
        Stream.tap((event) => {
          isCutShort ||= event._tag === "CutShort";
          return show(heard(asked, event));
        }),
        Stream.takeUntil(() => registry.get(workAtom).who === "person"),
        Stream.interruptWhen(leaves(get, key)),
        Stream.runDrain,
      );
    }).pipe(
      Effect.onExit((exit) =>
        Effect.sync(() => {
          const { base } = registry.get(workAtom);
          registry.set(askedAtom, end(asked, ended(exit), base));
        }),
      ),
    );
  }),
);

/** The last ask, as long as its photo is on screen. */
export const shownAskAtom = make((get): Asked => {
  const asked = get(askedAtom);
  return asked._tag !== "None" && asked.key === get(keyAtom) ? asked : NoAsk;
});

/** Whether all that the last ask did can be taken back, and nothing else. */
export const canUndoAskAtom = make((get) => {
  const asked = get(shownAskAtom);
  const active = get(activeEditsAtom);
  return (
    asked._tag === "Ended" &&
    asked.after !== asked.before &&
    active !== null &&
    shownVersion(active.edits).id === asked.after
  );
});

/** Goes back to the version from before the last ask. */
export const undoAskAtom = writable(
  () => null,
  (ctx, _: void) => {
    const asked = ctx.get(askedAtom);
    if (asked._tag !== "Ended" || !ctx.get(canUndoAskAtom)) return;
    ctx.set(editActionAtom, { _tag: "showVersion", version: asked.before });
    ctx.set(askedAtom, NoAsk);
  },
);
