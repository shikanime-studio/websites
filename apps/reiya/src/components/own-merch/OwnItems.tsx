import type { OwnItemType } from "@shikanime-studio/reiya-sdk/own-merch";
import { Button } from "@astryxdesign/core/Button";
import { StudioLongList } from "@shikanime-studio/design/list";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { OwnItemRow } from "./OwnItemRow";
import { RemoveItem } from "./RemoveItem";

/** All that they make, and the way to add more. */
export function OwnItems({
  items,
  onAdd,
  onEdit,
}: {
  items: readonly OwnItemType[];
  onAdd: () => void;
  onEdit: (id: string) => void;
}) {
  const t = useWords();
  const [removed, setRemoved] = useState<OwnItemType | null>(null);
  return (
    <section aria-label={t("kind.merchs")} className="flex flex-col gap-4">
      <Button
        icon={<Plus aria-hidden className="h-4 w-4" />}
        label={t("own.addItem")}
        onClick={onAdd}
        variant="primary"
        width="100%"
        {...useOnlineOnly()}
      />
      {items.length === 0 ? (
        <p className="text-secondary">{t("featured.none")}</p>
      ) : (
        <StudioLongList
          aria-label={t("kind.merchs")}
          className="studio-grid grid-cols-1"
          items={items}
          keyOf={({ id }) => id}
        >
          {(item, place) => (
            <OwnItemRow
              item={item}
              onEdit={() => onEdit(item.id)}
              onRemove={() => setRemoved(item)}
              place={place}
            />
          )}
        </StudioLongList>
      )}
      <RemoveItem item={removed} onDone={() => setRemoved(null)} />
    </section>
  );
}
