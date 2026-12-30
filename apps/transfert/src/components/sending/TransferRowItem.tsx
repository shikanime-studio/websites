import type { TransferRow } from "../../rpc/contract";
import { Badge } from "@astryxdesign/core/Badge";
import { StudioIconButton } from "@shikanime-studio/design";
import { Check, Link2, Trash2 } from "lucide-react";
import { useCopy } from "../../hooks/useCopy";
import { useWords } from "../../i18n/messages";

/** How an app is called, from what Accounts knows it by. */
const appName = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

/** One live link: how often it was used, to copy it and to revoke it. */
export function TransferRowItem({
  row,
  onRevoke,
}: {
  row: TransferRow;
  onRevoke: () => void;
}) {
  const t = useWords();
  const name = row.title || row.filename;
  const { copied, copy } = useCopy(`/t/${row.id}`);
  const Icon = copied ? Check : Link2;
  return (
    <div className="border-border flex w-full items-center justify-between gap-2 border-b py-2">
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm">{name}</span>
        {row.sentWith ? (
          <span className="text-secondary text-xs">
            {t("home.sentWith", { app: appName(row.sentWith) })}
          </span>
        ) : null}
      </span>
      <span className="flex shrink-0 items-center gap-2">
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
    </div>
  );
}
