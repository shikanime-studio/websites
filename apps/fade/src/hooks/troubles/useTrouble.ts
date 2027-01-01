import type { Trouble } from "../../lib/troubles/troubles";
import { useAtomSet } from "@effect/atom-react";
import { useEffect, useEffectEvent, useId } from "react";
import { troublesAtom } from "../../lib/troubles/trouble-atoms";
import * as Troubles from "../../lib/troubles/troubles";

/**
 * Tells of something wrong where it matters, for as long as it is given and the
 * component is on the page.
 */
export function useTrouble(trouble: Trouble | undefined): void {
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
