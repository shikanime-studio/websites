import type { BinItem } from "../../lib/bin/bin-atoms";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { FileSize } from "@shikanime-studio/std";
import { FileIcon, FolderClosed, Trash2, Undo2 } from "lucide-react";
import { useReported } from "../../hooks/useReported";
import { useWords } from "../../i18n/messages";
import { putBackAtom } from "../../lib/bin/bin-atoms";
import { daysLeft } from "../../lib/bin/days-left";

/** One deleted thing: how long it stays, and what can be done with it. */
export function BinRow({
  item: { entry, deletedAt },
  now,
  onErase,
}: {
  item: BinItem;
  now: number;
  onErase: () => void;
}) {
  const t = useWords();
  const language = useLanguage();
  const toast = useToast();
  const reported = useReported();
  const online = useOnlineOnly();
  const putBack = useAtomSet(putBackAtom, { mode: "promiseExit" });
  const { id, name } = entry;
  const Icon = entry.kind === "folder" ? FolderClosed : FileIcon;
  const left = t("bin.left", { days: daysLeft(deletedAt, now) });
  return (
    <li className="border-border bg-body flex min-w-0 items-center gap-2 border p-2">
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="flex min-w-0 grow flex-col">
        <span className="truncate text-sm">{name}</span>
        <span className="text-secondary font-mono text-xs">
          {entry.kind === "file"
            ? `${FileSize.format(entry.size, language)} · ${left}`
            : left}
        </span>
      </span>
      <StudioIconButton
        clickAction={async () => {
          if (await reported(putBack(id))) {
            toast({ body: t("bin.back", { name }) });
          }
        }}
        icon={<Undo2 className="size-4" />}
        label={t("bin.putBack", { name })}
        variant="ghost"
        {...online}
      />
      <StudioIconButton
        icon={<Trash2 className="size-4" />}
        label={t("bin.erase", { name })}
        onClick={onErase}
        variant="ghost"
        {...online}
      />
    </li>
  );
}
