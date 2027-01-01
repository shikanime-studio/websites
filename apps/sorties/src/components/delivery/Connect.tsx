import type { Permission } from "@shikanime-studio/foundation/access/permission";
import { Button } from "@astryxdesign/core/Button";
import { useAtom } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";

/** Asks them to let Sorties do something, in a window of its own. */
export function Connect({
  permission,
  hint,
  label,
  onAllowed,
}: {
  permission: Permission;
  hint: string;
  label: string;
  /** Once they are back. Whoever said no is told the same again. */
  onAllowed: () => void;
}) {
  const onlineOnly = useOnlineOnly();
  const [allowing, allow] = useAtom(permission.openAtom, {
    mode: "promiseExit",
  });
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-secondary text-sm">{hint}</p>
      <Button
        isLoading={allowing.waiting}
        label={label}
        {...onlineOnly}
        onClick={async () => {
          await allow();
          onAllowed();
        }}
        variant="secondary"
      />
    </div>
  );
}
