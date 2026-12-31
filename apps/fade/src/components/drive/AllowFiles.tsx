import { Button } from "@astryxdesign/core/Button";
import { useAtom } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { allowFilesAtom } from "../../lib/boites/permission";

/** Asks for the permission to use Boites, in a window of its own. */
export function AllowFiles({ onAllowed }: { readonly onAllowed: () => void }) {
  const t = useWords();
  const [allowing, allow] = useAtom(allowFilesAtom, { mode: "promiseExit" });
  return (
    <Button
      isLoading={allowing.waiting}
      label={t("drive.connectNamed", { drive: "Boites" })}
      onClick={async () => {
        await allow();
        // Whoever said no is told the same again.
        onAllowed();
      }}
      size="sm"
      variant="secondary"
    />
  );
}
