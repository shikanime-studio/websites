import type { Gate } from "@shikanime-studio/modules";
import { make } from "effect/reactivity/Atom";
import { idOf, liveOnAtom } from "./live-modules";
import { callerAtom, liveShownAtom } from "./live-shown";

/** What a module asks while an assistant has it do something. */
interface Asking {
  readonly id: string;
  readonly name: string;
  readonly question: Gate.Question;
  /** What the assistant calls itself. Empty for the one in Ask. */
  readonly by: string;
}

/** The first one that waits for the person, or null. */
const askingAtom = make((get): Asking | null => {
  for (const live of get(liveOnAtom)) {
    const id = idOf(live);
    const caller = get(callerAtom(id));
    const { asked } = get(liveShownAtom(id));
    if (!caller || !asked) continue;
    const { question } = asked;
    return { ...caller, id, name: live.declaration.label, question };
  }
  return null;
});

/** For the assistant in Ask, whose chat has the question. */
export const askingInAskAtom = make((get) => {
  const asking = get(askingAtom);
  return asking?.by === "" ? asking : null;
});

/** For an assistant outside of Fade: the question comes up over the page. */
export const askingOutsideAtom = make((get) => {
  const asking = get(askingAtom);
  return asking?.by === "" ? null : asking;
});
