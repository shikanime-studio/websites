import type { BinItem } from "../../lib/bin/bin-atoms";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { StudioPageHeader } from "@shikanime-studio/design";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Duration } from "effect";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { BinRow } from "./BinRow";
import { EraseDialog } from "./EraseDialog";

/** What was deleted, the last first. */
export function BinView({ items }: { items: readonly BinItem[] }) {
  const t = useWords();
  const online = useOnlineOnly();
  const [erasing, setErasing] = useState<BinItem | "all" | null>(null);
  // Once is enough: it is about days.
  const [now] = useState(Date.now);
  const isEmpty = items.length === 0;
  return (
    <div className="flex flex-col gap-6">
      <StudioPageHeader
        actions={
          <Button
            icon={<Trash2 className="size-4" />}
            label={t("bin.empty")}
            onClick={() => setErasing("all")}
            variant="secondary"
            {...(isEmpty ? { isDisabled: true } : online)}
          />
        }
        lede={t("bin.lead", {
          days: Math.ceil(Duration.toDays(PAGE_POLICY.binKeptFor)),
        })}
        title={t("bin.title")}
      />
      {isEmpty ? (
        <EmptyState title={t("bin.nothingTitle")} />
      ) : (
        <ul
          aria-label={t("bin.items")}
          className="m-0 flex list-none flex-col gap-2 p-0"
        >
          {items.map((item) => (
            <BinRow
              item={item}
              key={item.entry.id}
              now={now}
              onErase={() => setErasing(item)}
            />
          ))}
        </ul>
      )}
      <EraseDialog onDone={() => setErasing(null)} what={erasing} />
    </div>
  );
}
