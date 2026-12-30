import type { Trouble } from "@shikanime-studio/design";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";
import { useEffect, useEffectEvent, useId } from "react";
import * as Troubles from "./troubles";

const troublesAtom = Atom.keepAlive(Atom.make(Troubles.none));

/** All that is wrong now, for the warning sign of the header. */
export const useTroubles = (): readonly Trouble[] =>
  Troubles.listed(useAtomValue(troublesAtom));

/**
 * Puts something wrong behind the warning sign, for as long as it is given and
 * the component is on the page.
 */
export function useAttention(trouble: Trouble | undefined): void {
  const key = useId();
  const change = useAtomSet(troublesAtom);
  const tell = useEffectEvent(() => {
    if (trouble) change((all) => Troubles.tell(all, key, trouble));
  });
  // Again only when it says something else, as `actions` are new each time.
  const said = trouble && [trouble.id, trouble.what, trouble.help].join("\n");
  useEffect(() => {
    if (said === undefined) return;
    tell();
    return () => change((all) => Troubles.takeBack(all, key));
  }, [said, change, key]);
}
