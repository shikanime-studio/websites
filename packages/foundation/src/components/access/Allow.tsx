import type { Permission } from "../../access/permission";
import { Button } from "@astryxdesign/core/Button";
import { useAtom } from "@effect/atom-react";
import { useAccessWords } from "../../access/words";
import { useOnlineOnly } from "../../use-online-only";

/** Asks for a permission, in a window of its own. */
export function Allow({
  permission: { other, openAtom },
  onAllowed,
}: {
  readonly permission: Permission;
  readonly onAllowed: () => void;
}) {
  const t = useAccessWords();
  const onlineOnly = useOnlineOnly();
  const [allowing, allow] = useAtom(openAtom, { mode: "promiseExit" });
  return (
    <Button
      isLoading={allowing.waiting}
      label={t("access.connect", { other })}
      onClick={async () => {
        await allow();
        // Whoever said no is told the same again.
        onAllowed();
      }}
      size="sm"
      variant="secondary"
      {...onlineOnly}
    />
  );
}
