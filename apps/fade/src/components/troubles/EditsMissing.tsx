import { useAtomValue } from "@effect/atom-react";
import { useTrouble } from "../../hooks/troubles/useTrouble";
import { useWords } from "../../i18n/messages";
import { lackAtom } from "../../lib/compatibility/compatibility-atoms";

/** Marks the tools, which are greyed with the reason, when none can work. */
export function EditsMissing() {
  const t = useWords();
  const advice = useAtomValue(lackAtom("edits"));
  useTrouble(
    advice === null
      ? undefined
      : {
          id: "edits",
          spot: "edits",
          isToldThere: true,
          what: t("compat.edits.broken"),
          help: t(advice),
        },
  );
  return null;
}
