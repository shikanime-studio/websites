import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useEffect, useEffectEvent } from "react";
import { useWords } from "../../i18n/messages";
import { settleAtom } from "../../lib/releases/settle-atoms";

/** Finds the links that were made in Transfert, for who comes back from it. */
export function SettleLinks() {
  const t = useWords();
  const toast = useToast();
  const settle = useAtomSet(settleAtom, { mode: "promise" });
  const look = useEffectEvent(async () => {
    if (await settle()) {
      toast({
        ...{ body: t("release.notShared"), type: "error" },
        uniqueID: "release-not-shared",
      });
    }
  });
  useEffect(() => {
    void look();
    // Going back in the browser shows the page as it was left.
    const back = ({ persisted }: PageTransitionEvent) => {
      if (persisted) void look();
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  return null;
}
