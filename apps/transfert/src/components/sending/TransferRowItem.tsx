import type { TransferRow } from "../../rpc/contract";
import { Badge } from "@astryxdesign/core/Badge";
import { missedOf } from "@shikanime-studio/app/sending/recipients";
import { useCopy } from "@shikanime-studio/app/use-copy";
import { StudioIconButton } from "@shikanime-studio/design";
import { Check, Link2, Mail, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";
import { EmailLink } from "../emailing/EmailLink";
import { ChangeLink } from "../links/ChangeLink";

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
  const { copied, copy } = useCopy(`${window.location.origin}/t/${row.id}`);
  const [isChanging, setIsChanging] = useState(false);
  const [isEmailing, setIsEmailing] = useState(false);
  const missed = missedOf(row.recipients).length;
  const day = useDay();
  const Icon = copied ? Check : Link2;
  return (
    <div className="border-border flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b py-2">
      <span className="flex min-w-0 grow basis-44 flex-col">
        <span className="truncate text-sm">{name}</span>
        <span className="text-secondary flex flex-wrap items-center gap-x-3 text-xs">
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
        </span>
      </span>
      <span className="ml-auto flex shrink-0 items-center">
        <StudioIconButton
          icon={<Mail className="h-4 w-4" />}
          label={t("emails.open", { name })}
          onClick={() => setIsEmailing(true)}
          size="sm"
          tooltip={t("emails.title")}
          variant="ghost"
        />
        <StudioIconButton
          icon={<Pencil className="h-4 w-4" />}
          label={t("change.open", { name })}
          onClick={() => setIsChanging(true)}
          size="sm"
          tooltip={t("change.title")}
          variant="ghost"
        />
        <StudioIconButton
          icon={<Icon className="h-4 w-4" />}
          label={t("home.copy", { name })}
          onClick={copy}
          size="sm"
          tooltip={t(copied ? "link.copied" : "link.copy")}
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
      </span>
      <EmailLink
        isOpen={isEmailing}
        onClose={() => setIsEmailing(false)}
        row={row}
      />
      <ChangeLink
        isOpen={isChanging}
        onChanged={onChanged}
        onClose={() => setIsChanging(false)}
        row={row}
      />
    </div>
  );
}
