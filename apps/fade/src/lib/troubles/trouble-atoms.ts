import { keepAlive, make } from "effect/reactivity/Atom";
import * as Troubles from "./troubles";

/** All that is wrong now. */
export const troublesAtom = keepAlive(make(Troubles.none));
