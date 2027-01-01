import type { Details } from "@shikanime-studio/images";
import type { DetailField } from "../../lib/details/fields";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { changeDetailsAtom } from "../../lib/details/details-atoms";
import { useWhy } from "../useWhy";

/** Writes one field into photos, and has what was typed until that is done. */
export function useChangeDetails(field: DetailField, details: Details) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const write = useAtomSet(changeDetailsAtom, { mode: "promiseExit" });
  const [typed, setTyped] = useState<string>();
  const change = async (text: string) => {
    const wanted = field.changeOf(details, text);
    if (wanted === null) return;
    if (typeof wanted === "string") {
      toast({ body: t(wanted), type: "error" });
      return;
    }
    setTyped(text);
    const exit = await write({
      ...{ change: wanted, isDate: field.key === "takenAt" },
    });
    setTyped(undefined);
    const failed = Exit.isSuccess(exit) ? exit.value : exit;
    if (!failed || Cause.hasInterruptsOnly(failed.cause)) return;
    const count = "items" in failed ? failed.items.length : 1;
    const what = t("details.failed", { count });
    toast({ body: why(failed.cause, what), type: "error" });
  };
  return { change, typed };
}
