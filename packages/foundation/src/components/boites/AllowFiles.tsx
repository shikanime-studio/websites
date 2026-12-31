import { Button } from "@astryxdesign/core/Button";
import { useAtom } from "@effect/atom-react";
import { allowFilesAtom } from "../../boites/permission";
import { useBoitesWords } from "../../boites/words";

/** Asks for the permission to use Boites, in a window of its own. */
export function AllowFiles({ onAllowed }: { readonly onAllowed: () => void }) {
  const t = useBoitesWords();
  const [allowing, allow] = useAtom(allowFilesAtom, { mode: "promiseExit" });
  return (
    <Button
      isLoading={allowing.waiting}
      label={t("boites.connect")}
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
