import { useSyncExternalStore } from "react";
import { useStudioWords } from "../i18n/words";
import { siteNameOf } from "./site-name";

const never = () => () => {};

/**
 * Says where a link leads, for one that leaves the app: "Opens Fade". Null for
 * one that stays. The server doesn't know its own address, so there a whole
 * address always leaves.
 */
export function useLeaving(to: string, target?: string): string | null {
  const words = useStudioWords();
  const here = useSyncExternalStore(
    never,
    () => window.location.origin,
    () => null,
  );
  const site = siteNameOf(to);
  if (site === null || new URL(to).origin === here) return null;
  const said = target === "_blank" ? words.leavingInNewTab : words.leaving;
  return said.replace("{site}", () => site);
}
