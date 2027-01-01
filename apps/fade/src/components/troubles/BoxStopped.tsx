import { useAtomValue } from "@effect/atom-react";
import { useTrouble } from "../../hooks/troubles/useTrouble";
import { useWords } from "../../i18n/messages";
import { boxStateAtom } from "../../lib/box/box-atoms";
import { boxTrouble } from "../../lib/box/box-message";
import { BoxHelp } from "../box/BoxHelp";

/** Tells when the open project is no longer synced. */
export function BoxStopped() {
  const t = useWords();
  const state = useAtomValue(boxStateAtom);
  const trouble = boxTrouble(state);
  useTrouble(
    trouble
      ? {
          id: "box",
          label: t("problem.box"),
          spot: "photos",
          what: t(trouble),
          actions: <BoxHelp state={state} />,
        }
      : undefined,
  );
  return null;
}
