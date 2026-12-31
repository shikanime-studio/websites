import type { TransferRow } from "@shikanime-studio/transfert-sdk/contract";
import { Badge } from "@astryxdesign/core/Badge";
import { StudioIconButton } from "@shikanime-studio/design";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { copyLabel } from "@shikanime-studio/foundation/sending/words";
import { useCopy } from "@shikanime-studio/foundation/use-copy";
import { missedOf } from "@shikanime-studio/transfert-sdk/recipients";
import { Check, Link2, Mail, Pencil, Trash2 } from "lucide-react";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";
import { EmailLink } from "../emailing/EmailLink";
import { ChangeLink } from "../links/ChangeLink";
import { LinkRow } from "../links/LinkRow";

/** How an app is called, from what Accounts knows it by. */
const appName = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

/** One live link: how often it was used, to change, copy and revoke it. */
export function TransferRowItem({
  row,
  onChanged,
  onRevoke,
}: {
  row: TransferRow;
  /** What is known of the links is out of date. */
  onChanged: () => void;
  onRevoke: () => void;
}) {
  const t = useWords();
  const name = row.title || row.filename;
  const { state, copy } = useCopy();
  const [changed, change] = useWindowInAddress("change");
  const [emailed, email] = useWindowInAddress("email");
  const missed = missedOf(row.recipients).length;
  const day = useDay();
  const Icon = state === "copied" ? Check : Link2;
  return (
    <LinkRow
      id={row.id}
      name={name}
      about={
        <>
          <span>
            {[
              t("home.ends", { date: day(row.expiresAt) }),
              ...(row.access === "password" ? [t("details.password")] : []),
              ...(row.recipients.length > 0
                ? [t("emails.emailed", { count: row.recipients.length })]
                : []),
              ...(missed > 0 ? [t("emails.missed", { count: missed })] : []),
              ...(row.sentWith
                ? [t("home.sentWith", { app: appName(row.sentWith) })]
                : []),
            ].join(" · ")}
          </span>
          {row.unseen > 0 ? (
            <Badge
              label={t("home.unseen", { count: row.unseen })}
              variant="success"
            />
          ) : (
            <span className="text-secondary font-mono text-xs">
              {t("home.downloads", { count: row.downloads })}
            </span>
          )}
        </>
      }
      actions={
        <>
          <StudioIconButton
            icon={<Mail className="h-4 w-4" />}
            label={t("emails.open", { name })}
            onClick={() => email(row.id)}
            size="sm"
            tooltip={t("emails.title")}
            variant="ghost"
          />
          <StudioIconButton
            icon={<Pencil className="h-4 w-4" />}
            label={t("change.open", { name })}
            onClick={() => change(row.id)}
            size="sm"
            tooltip={t("change.title")}
            variant="ghost"
          />
          <StudioIconButton
            icon={<Icon className="h-4 w-4" />}
            label={t("home.copy", { name })}
            onClick={() => copy(`${window.location.origin}/t/${row.id}`)}
            size="sm"
            tooltip={t(copyLabel[state])}
            variant="ghost"
          />
          <StudioIconButton
            icon={<Trash2 className="h-4 w-4" />}
            label={t("home.revoke", { name })}
            onClick={onRevoke}
            size="sm"
            tooltip={t("home.revokeHint")}
            variant="ghost"
          />
        </>
      }
    >
      <EmailLink
        isOpen={emailed === row.id}
        onClose={() => email(null)}
        row={row}
      />
      <ChangeLink
        isOpen={changed === row.id}
        onChanged={onChanged}
        onClose={() => change(null)}
        row={row}
      />
    </LinkRow>
  );
}
