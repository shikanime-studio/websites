import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { Download } from "lucide-react";
import { useWords } from "../../i18n/messages";
import {
  exportAtom,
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
  const isBusy = useAtomValue(exportProgressAtom) !== null;
  const [result, run] = useAtom(exportAtom);
  return (
    <Button
      aria-describedby={describedBy}
      variant={variant}
      icon={<Download aria-hidden className="h-4 w-4" />}
      label={t("export.here")}
      isLoading={result.waiting}
      isDisabled={!isReady || (isBusy && !result.waiting)}
      onClick={() => run(options)}
    />
  );
}
