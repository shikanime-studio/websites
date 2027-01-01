import type { Language } from "@shikanime-studio/design/i18n";
import type { Exit } from "effect";
import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PhotoEdits } from "../edits/edits";
import type { Added, Chat, Ending, Working } from "./chat";
import { Effect, Stream } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { idOf } from "../assistant/assistant-photos";
import { editsRuntime } from "../edits/edit-session";
import { commit, shownVersion, systemStamp } from "../edits/edits";
import { activeEditsAtom, shownUpToAtom } from "../edits/edits-atoms";
import { galleryViewAtom } from "../photos/gallery-atoms";
import { AnotherPhoto, OnlyShown, situationOf, ThisPhoto } from "./ask-words";
import { touchedBy, workAtom, workOn } from "./ask-work";
import { end, Exchange, heard, isWorking, withLast } from "./chat";
import { conversationAtom, talksAtom } from "./conversation-atom";
import { exchangeAtom, offersAtom } from "./offers";
import { endingOf } from "./open-model";
import { whileOn } from "./switched-off";

/** Asking for edits in words, one thing after the other. */

/** Whether the chat is there. */
export const isAskOpenAtom = keepAlive(make(false));

/** All that was said since the page was opened, or since "New chat". */
export const chatAtom = keepAlive(make<Chat>([]));

export const isWorkingAtom = make((get) => isWorking(get(chatAtom)));

export interface NewAsk {
  readonly text: string;
  readonly added: ReadonlyArray<Added>;
  readonly language: Language;
}

/** A slider that was just moved is an edit of the person, and not undone. */
function keepOwnEdit(registry: AtomRegistry): PhotoEdits | null {
  const active = registry.get(activeEditsAtom);
  if (!active) return null;
  const edits = commit(active.edits, systemStamp);
  if (edits !== active.edits) {
    registry.set(activeEditsAtom, { ...active, edits });
  }
  // What the assistant does is to be seen.
  registry.set(shownUpToAtom, null);
  return edits;
}

const isLeftToAssistant = (registry: AtomRegistry) =>
  registry.get(workAtom).who === "assistant";

/** What the page sees is more than how the conversation ended. */
function endOf(
  registry: AtomRegistry,
  exit: Exit.Exit<unknown, unknown>,
  isCutShort: boolean,
): Ending {
  if (!isLeftToAssistant(registry)) return "overtaken";
  const ending = endingOf(exit);
  return ending === "done" && isCutShort ? "cutShort" : ending;
}

/** What the model is told beside the words of the person. */
const situationFor = (
  edits: PhotoEdits,
  { photo, added }: Pick<Working, "photo" | "added">,
  modules: Parameters<typeof situationOf>[1],
  before: Chat,
) => {
  const last = before.at(-1);
  return [
    ...(last && last.photo !== photo ? [AnotherPhoto] : []),
    ThisPhoto,
    situationOf(edits, modules),
    ...(added.length > 0 ? [OnlyShown] : []),
  ].join(" ");
};

/** Has the conversation answer, and shows all that it says and does. */
const answer = Effect.fnUntraced(function* (
  { text, added, language }: NewAsk,
  { edits, begun }: { edits: PhotoEdits; begun: Working },
  get: FnContext,
) {
  const { registry } = get;
  const before = registry.get(chatAtom);
  let now = begun;
  let isCutShort = false;
  const show = (next: Working) => {
    now = next;
    registry.set(chatAtom, [...before, next]);
  };
  show(begun);
  yield* Effect.gen(function* () {
    const { ask, modules, answerer, id } = yield* get.result(
      conversationAtom(language),
      // After "New chat" the last one is there until the next one is.
      { suspendOnWaiting: true },
    );
    show({ ...now, talk: id });
    yield* ask({
      text,
      situation: situationFor(edits, begun, modules, before),
      pictures: added.map(({ picture }) => picture),
    }).pipe(
      Stream.tap((event) =>
        Effect.sync(() => {
          isCutShort ||= event._tag === "CutShort";
          show({ ...now, parts: heard(now.parts, event) });
        }),
      ),
      Stream.takeUntil(() => !isLeftToAssistant(registry)),
      Stream.runDrain,
      whileOn(registry, answerer),
    );
  }).pipe(
    Effect.onExit((exit) =>
      Effect.sync(() => {
        const ending = endOf(registry, exit, isCutShort);
        const touched = touchedBy(registry.get(workAtom));
        registry.update(chatAtom, (chat) =>
          withLast(chat, end(now, ending, touched)),
        );
        // It may be lost for good, and a new one remembers nothing.
        if (ending === "broken") registry.update(talksAtom, (n) => n + 1);
      }),
    ),
  );
});

/** Does what is asked, beginning with the photo on screen. `Interrupt` stops it. */
export const askAtom = editsRuntime.fn(
  Effect.fnUntraced(function* (asked: NewAsk, get: FnContext) {
    const { registry } = get;
    const { selectedFile } = yield* get.result(galleryViewAtom);
    const edits = selectedFile && keepOwnEdit(registry);
    if (!selectedFile || !edits) return;
    const photo = idOf(selectedFile);
    registry.set(workAtom, workOn(photo, shownVersion(edits).id));
    const { text, added } = asked;
    const begun = Exchange.Working({
      ...{ id: crypto.randomUUID(), text, added, photo, talk: "", parts: [] },
    });
    registry.set(exchangeAtom, begun.id);
    yield* answer(asked, { edits, begun }, get);
  }),
);

/** Forgets what was said, here and in the model. The edits stay. */
export const newChatAtom = writable(
  () => null,
  (ctx, _: void) => {
    if (ctx.get(isWorkingAtom)) return;
    ctx.set(chatAtom, []);
    ctx.set(offersAtom, []);
    ctx.set(talksAtom, ctx.get(talksAtom) + 1);
  },
);
