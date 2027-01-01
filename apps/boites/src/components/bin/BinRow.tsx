import type { StudioListPlace } from "@shikanime-studio/design/list";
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
import { PAGE_POLICY } from "../../lib/config";

/** Its name, how large it is, and how long it stays. */
function Deleted({
  item: { entry, deletedAt },
  now,
}: {
  item: BinItem;
  now: number;
}) {
  const t = useWords();
  const language = useLanguage();
  const { binKeptFor } = PAGE_POLICY;
  const left = t("bin.left", {
    days: daysLeft(deletedAt, { now, binKeptFor }),
  });
  return (
    <span className="flex min-w-0 grow flex-col">
      <span className="truncate text-sm">{entry.name}</span>
      <span className="text-secondary font-mono text-xs">
        {entry.kind === "file"
          ? `${FileSize.format(entry.size, language)} · ${left}`
          : left}
      </span>
    </span>
  );
}

/** One deleted thing: how long it stays, and what can be done with it. */
export function BinRow({
  item,
  now,
  onErase,
  place,
}: {
  item: BinItem;
  now: number;
  onErase: () => void;
  place: StudioListPlace;
}) {
  const t = useWords();
  const toast = useToast();
  const reported = useReported();
  const online = useOnlineOnly();
  const putBack = useAtomSet(putBackAtom, { mode: "promiseExit" });
  const { entry } = item;
  const { id, name } = entry;
  const Icon = entry.kind === "folder" ? FolderClosed : FileIcon;
  return (
    <li
      {...place}
      className="border-border bg-body flex min-w-0 items-center gap-2 border p-2"
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <Deleted item={item} now={now} />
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
