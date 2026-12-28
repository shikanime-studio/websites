import type { InviteLink } from "../../lib/types";
import { useWords } from "../../i18n/messages";
import { isInviteUsable } from "../../lib/cast";
import { InviteForm } from "./InviteForm";
import { InviteRow } from "./InviteRow";

/**
 * Invitations are links, not account lookups. Pick a role, get a URL, send it
 * however you like; the link is the capability and it can be revoked.
 */
export function InvitePanel({
  sortieId,
  shareToken,
  invites,
}: {
  sortieId: number;
  shareToken: string;
  invites: readonly InviteLink[];
}) {
  const t = useWords();
  const usable = invites.filter((invite) => isInviteUsable(invite));
  return (
    <div className="flex flex-col gap-4">
      <p className="text-secondary text-xs leading-relaxed">
        {t("invite.intro")}
      </p>
      <InviteForm sortieId={sortieId} />
      {usable.length === 0 ? (
        <p className="text-secondary text-[11.5px]">{t("invite.none")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {usable.map((invite) => (
            <InviteRow
              invite={invite}
              key={invite.id}
              shareToken={shareToken}
              sortieId={sortieId}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
