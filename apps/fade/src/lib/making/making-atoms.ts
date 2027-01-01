import type { Language } from "@shikanime-studio/design/i18n";
import type { Event } from "@shikanime-studio/harness/conversation";
import type { FnContext } from "effect/reactivity/Atom";
import type { Answerer } from "../ask/answerer";
import type { Answering as Module } from "../ask/answering";
import type { Values } from "../plugins/tried";
import type { Made } from "./change-tool";
import type { Draft, Making, Subject } from "./drafts";
import { localKeyAtom } from "@shikanime-studio/foundation/assistant/local-key";
import { Deferred, Effect, Exit, Option, Stream } from "effect";
import { family, keepAlive, make } from "effect/reactivity/Atom";
import { answererAtom } from "../ask/ask-model";
import { withWords } from "../ask/chat";
import {
  endingOf,
  loadConversation,
  openModel,
  spawn,
} from "../ask/open-model";
import { whileOn } from "../ask/switched-off";
import { ownEffectsAtom } from "../effects/own-effect-atoms";
import { idIn, withFreeId, withId } from "../effects/own-effects";
import { readSource, tryDrawing } from "../effects/try-effect";
import { idsIn } from "../effects/write-effects";
import { engineRuntime } from "../photos/photo-engine";
import { answeringAtom } from "../plugins/plugin-atoms";
import { changeTool } from "./change-tool";
import { withCredit } from "./credit";
import { drafted, lastDraft, NotMaking, Now, shownWith } from "./drafts";
import { Instructions, situationOf } from "./making-words";

/** Changing an effect by asking for it. */

/** What was made of a module so far, by the id of the module. */
export const makingAtom = family((_module: string) =>
  keepAlive(make<Making>(NotMaking)),
);

export interface NewChange {
  readonly text: string;
  readonly language: Language;
  readonly subject: Subject;
}

/** Makes an effect of its code, and sees whether it draws. */
const makeEffect = (source: string) =>
  Effect.tap(readSource(source), tryDrawing);

/** What an ask starts from. */
interface Start {
  readonly before: Making;
  readonly source: string;
  readonly shown: Values;
  /** The name of the effect that this one is made from, until it has its own. */
  readonly other: string | undefined;
}

/** The last version, or else the module under an id that is free. */
const startOf = (
  before: Making,
  { source, shown, credit }: Subject,
  taken: readonly string[],
): Start => {
  const last = lastDraft(before);
  if (last) {
    const { source, tried } = last;
    return { before, source, shown: tried.shown ?? {}, other: undefined };
  }
  if (!credit) return { before, source, shown, other: undefined };
  const free = withFreeId(source, (id) => taken.includes(id));
  return { before, source: free, shown, other: credit.name };
};

const draftOf = (
  { effect, source, shown, said }: Made,
  {
    start,
    asked,
    credit,
  }: { start: Start; asked: string } & Pick<Subject, "credit">,
): Draft => ({
  source: credit ? withCredit(source, credit) : source,
  tried: {
    ...{ _tag: "own", id: effect.declaration.id, effect },
    shown: shownWith(effect, start.shown, shown),
  },
  ...{ asked, said },
});

/** What came of an ask that made nothing. */
interface Unmade {
  readonly isCutShort: boolean;
  /** The last thing that the model said. */
  readonly said: string;
}

const failedAs = (
  exit: Exit.Exit<unknown, unknown>,
  { isCutShort, said }: Unmade,
): Now => {
  const ending = endingOf(exit);
  return Now.Failed({
    said,
    ending: ending === "done" && isCutShort ? "cutShort" : ending,
  });
};

interface Answering {
  readonly answerer: Answerer;
  /** What can answer, of which one has the answerer. */
  readonly modules: readonly Module[];
  /** What the program with the assistants of this computer knows too. */
  readonly secret: string | null;
}

/** Asks until there is an effect that works, or the model gives up. */
const converse = Effect.fnUntraced(function* (
  { source, shown, other, before }: Start,
  { text, language }: NewChange,
  { answerer, modules, secret }: Answering,
  onHeard: (event: Event) => void,
) {
  const Conversation = yield* Effect.promise(loadConversation);
  const done = yield* Deferred.make<Made>();
  const tool = yield* changeTool({
    ...{ source, other, make: makeEffect },
    tidy: (code) => withId(code, idIn(source)),
    // Told that it is done, the model would be asked once more for nothing.
    onMade: (made) =>
      Effect.andThen(Deferred.succeed(done, made), Effect.never),
  });
  const { ask } = yield* Conversation.make({
    model: yield* openModel(modules, answerer, { language, secret }),
    ...{ instructions: Instructions, spawn },
    tools: [tool],
  });
  const asked = before.drafts.map((draft) => draft.asked);
  const situation = situationOf({ source, shown, other, asked });
  yield* ask({ text, situation }).pipe(
    Stream.interruptWhen(Deferred.await(done)),
    Stream.runForEach((event) => Effect.sync(() => onHeard(event))),
  );
  return yield* Deferred.poll(done);
}, Effect.scoped);

/** Has a model change the effect, and mend its mistakes. `Interrupt` stops it. */
export const askChangeAtom = family((module: string) =>
  engineRuntime.fn(
    Effect.fnUntraced(function* (change: NewChange, { registry }: FnContext) {
      const { text, language, subject } = change;
      const { credit } = subject;
      const show = (making: Making) => registry.set(makingAtom(module), making);
      const before = registry.get(makingAtom(module));
      const taken = idsIn(registry.get(ownEffectsAtom));
      const start = startOf(before, subject, taken);
      let unmade: Unmade = { isCutShort: false, said: "" };
      let words: ReturnType<typeof withWords> | undefined;

      const answerer = registry.get(answererAtom(language));

      show({ ...before, now: Now.Working() });
      yield* converse(
        start,
        change,
        {
          answerer,
          modules: registry.get(answeringAtom),
          secret: registry.get(localKeyAtom),
        },
        (event) => {
          if (event._tag === "CutShort")
            unmade = { ...unmade, isCutShort: true };
          if (event._tag === "Said") {
            words = withWords(words, event);
            unmade = { ...unmade, said: words.text };
          }
        },
      ).pipe(
        whileOn(registry, answerer),
        Effect.flatMap(Effect.transposeOption),
        Effect.onExit((exit) =>
          Effect.sync(() => {
            const made = Exit.isSuccess(exit)
              ? Option.getOrUndefined(exit.value)
              : undefined;
            if (!made) return show({ ...before, now: failedAs(exit, unmade) });
            show(
              drafted(before, draftOf(made, { start, asked: text, credit })),
            );
          }),
        ),
      );
    }),
  ),
);
