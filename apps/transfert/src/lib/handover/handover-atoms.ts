import type { Handed } from "./handovers";
import { family, keepAlive, make } from "effect/reactivity/Atom";
import { openHandover } from "./handovers";

/** What was handed over under an id, or null when it is not here any more. */
export const handoverAtom = family((id: string) => make(openHandover(id)));

/** What the chosen files came from, until they are sent or put away. */
export const handedAtom = keepAlive(make<Handed | null>(null));
