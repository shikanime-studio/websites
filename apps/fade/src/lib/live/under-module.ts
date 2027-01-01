import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { idOf, liveOnAtom, liveSwitch } from "./live-modules";

const askedAtom = keepAlive(make<string | null>(null));

/** The module whose panel a phone has under the photo, while it is on. */
export const underModuleAtom = writable(
  (get) => {
    const asked = get(askedAtom);
    return get(liveOnAtom).some((live) => liveSwitch(idOf(live)) === asked)
      ? asked
      : null;
  },
  (ctx, next: string | null) => ctx.set(askedAtom, next),
);
