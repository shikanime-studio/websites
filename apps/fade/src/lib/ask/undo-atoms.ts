import type { FnContext } from "effect/reactivity/Atom";
import type { Chat, Ended } from "./chat";
import { Effect } from "effect";
import { family, make } from "effect/reactivity/Atom";
import { editingAnswers } from "../assistant/assistant-edits";
import { editsRuntime } from "../edits/edit-session";
import { activeEditsAtom } from "../edits/edits-atoms";
import { editsSavedAtom } from "../ui-atoms";
import { chatAtom } from "./ask-atoms";
import { isAsLeft, versionsOf } from "./ask-work";
import { Exchange } from "./chat";

/** Taking back all that one answer did, on every photo that it changed. */

const isEnded = Exchange.$is("Ended");

const withEdits = (chat: Chat, id: string): Ended | undefined =>
  chat
    .filter(isEnded)
    .find(
      (one) => one.id === id && one.edits === "kept" && one.touched.length > 0,
    );

const changedByAtom = family((id: string) =>
  make((get) => withEdits(get(chatAtom), id)),
);

/** Whether nobody edited its photos since, so that only it is taken back. */
export const canUndoAtom = family((id: string) =>
  editsRuntime.atom((get) => {
    const ended = get(changedByAtom(id));
    // Any of them may be of a photo that it changed.
    get(activeEditsAtom);
    get(editsSavedAtom);
    if (!ended) return Effect.succeed(false);
    const { touched } = ended;
    return Effect.map(
      versionsOf(
        get.registry,
        touched.map(({ photo }) => photo),
      ),
      (now) => isAsLeft(touched, now),
    );
  }),
);

/** Goes back to the versions from before an answer. */
export const undoAtom = family((id: string) =>
  editsRuntime.fn(
    Effect.fnUntraced(function* (_: void, { registry }: FnContext) {
      const ended = registry.get(changedByAtom(id));
      if (!ended) return;
      yield* Effect.forEach(ended.touched, ({ photo, before: version }) =>
        editingAnswers.restore_version({ photo, version }, registry, ""),
      );
      registry.update(chatAtom, (chat) =>
        chat.map((one) =>
          one.id === id && isEnded(one)
            ? Exchange.Ended({ ...one, edits: "undone" })
            : one,
        ),
      );
    }),
  ),
);
