import type { Access } from "@shikanime-studio/sdk/scopes";
import { Button } from "@astryxdesign/core/Button";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useConnect } from "../../hooks/delivery/useConnect";

/** Asks Accounts to let Sorties do this in someone's name. */
export function Connect({
  access,
  hint,
  label,
  section,
}: {
  access: Access;
  hint: string;
  label: string;
  /** The part of the page to come back to. */
  section?: string;
}) {
  const onlineOnly = useOnlineOnly();
  const { isConnecting, connect } = useConnect(access, section);

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-secondary text-sm">{hint}</p>
      <Button
        isLoading={isConnecting}
        label={label}
        {...onlineOnly}
        onClick={() => {
          void connect();
        }}
        variant="secondary"
      />
    </div>
  );
}
