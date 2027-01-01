import { useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useTrouble } from "../../hooks/troubles/useTrouble";
import { useWords } from "../../i18n/messages";
import { lackAtom } from "../../lib/compatibility/compatibility-atoms";

/** Marks the tools, which are greyed with the reason, when none can work. */
export function EditsMissing() {
  const t = useWords();
  const { unsupported } = useStudioWords();
  const advice = useAtomValue(lackAtom("edits"));
  useTrouble(
    advice === null
      ? undefined
      : {
          id: "edits",
          label: unsupported,
          spot: "edits",
          isToldThere: true,
          what: t("compat.edits.broken"),
          help: t(advice),
        },
  );
  return null;
}
