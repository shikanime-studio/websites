import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import {
  exportAtom,
  exportedItemsAtom,
  exportProgressAtom,
  usedOptionsAtom,
} from "../../lib/export/export-atoms";

/** Saves the photos on this device. */
export function SaveHere({
  describedBy,
  isReady,
  variant,
}: {
  describedBy: string | undefined;
  isReady: boolean;
  variant: "primary" | "secondary";
}) {
  const t = useWords();
  const options = useAtomValue(usedOptionsAtom);
  const count = useAtomValue(exportedItemsAtom).length;
  const isBusy = useAtomValue(exportProgressAtom) !== null;
  const [result, run] = useAtom(exportAtom);
  return (
    <Button
      aria-describedby={describedBy}
      variant={variant}
      label={count > 1 ? t("export.photos", { count }) : t("export.photo")}
      isLoading={result.waiting}
      isDisabled={!isReady || (isBusy && !result.waiting)}
      onClick={() => run(options)}
    />
  );
}
