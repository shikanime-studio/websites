import type { Waits } from "../usual";
import { Data } from "effect";

/**
 * How far a part of a page is that shows all at once. Times are in
 * milliseconds, of any clock that only goes forward.
 */
export type Together = Data.TaggedEnum<{
  /** Something that it is made of was not read yet. */
  Reading: { readonly since: number };
  /** It was read, and pictures or smaller parts in it are on their way. */
  Filling: { readonly since: number; readonly readAt: number };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Shown: {};
}>;

// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Together = Data.taggedEnum<Together>();

/** What a part still lacks: an answer, or only what fills it. */
export type Lack = "answer" | "filling" | "nothing";

interface Look {
  readonly lack: Lack;
  readonly now: number;
}

const sinceOf = Together.$match({
  Reading: ({ since }) => since,
  Filling: ({ since }) => since,
  Shown: () => null,
});

/** When it shows, if nothing else changes before. */
export function showsAt(
  filling: Data.TaggedEnum.Value<Together, "Filling">,
  { lack, now }: Look,
  waits: Waits,
): number {
  const ready =
    lack === "nothing" ? now : Math.max(now, filling.readAt + waits.patience);
  const outlined = filling.since + waits.quiet;
  return ready < outlined ? ready : Math.max(ready, outlined + waits.stays);
}

/**
 * The state after a look at what is there. What showed stays, whatever comes
 * into it later, until something has to be read anew.
 */
export function next(state: Together, look: Look, waits: Waits): Together {
  const { lack, now } = look;
  const since = sinceOf(state);
  if (lack === "answer") {
    return state._tag === "Reading"
      ? state
      : Together.Reading({ since: since ?? now });
  }
  if (since === null) return state;
  const filling =
    state._tag === "Filling" ? state : Together.Filling({ since, readAt: now });
  return showsAt(filling, look, waits) <= now ? Together.Shown() : filling;
}
