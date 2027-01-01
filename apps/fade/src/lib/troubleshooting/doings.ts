import type { RecordPolicy } from "../policy";
import type { Note } from "./record";
import { Context } from "effect";
import { PAGE_POLICY } from "../config";
import { last } from "./record";

/** What a module has to ask for to hear what Fade does, and what fails. */
export interface Telling {
  readonly note: (next: Note) => void;
  /**
   * Tells each note, until the result is run. First what still runs, and what
   * went wrong while nobody listened: that is why someone starts to.
   */
  readonly listen: (listener: (next: Note) => void) => () => void;
}

/** What plugins hear it from. */
export class Doings extends Context.Service<Doings, Telling>()("fade/Doings") {}

export function makeDoings({
  troubles: most,
}: Pick<RecordPolicy, "troubles">): Telling {
  const listeners = new Set<(next: Note) => void>();
  const running = new Map<string, Note>();
  let unheard: readonly Note[] = [];
  return {
    note: (next) => {
      if (next._tag === "started") running.set(next.id, next);
      if (next._tag === "ended") running.delete(next.id);
      if (next._tag === "trouble" && listeners.size === 0) {
        unheard = last(unheard, next, most);
      }
      for (const listener of listeners) listener(next);
    },
    listen: (listener) => {
      for (const one of [...running.values(), ...unheard]) listener(one);
      unheard = [];
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Those of this tab, in its memory only. */
export const doings = makeDoings(PAGE_POLICY.record);
