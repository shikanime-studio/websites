import { keepAlive, make } from "effect/reactivity/Atom";
import * as Troubles from "./troubles";

/** All that is wrong now. */
export const troublesAtom = keepAlive(make(Troubles.none));

/** What was hidden over the photos, by its ids. Anything new shows again. */
export const hiddenTroublesAtom = keepAlive(make<readonly string[]>([]));
