import type { Planned } from "../../lib/actions/run-action";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";
import { useWords } from "../../i18n/messages";
import { PlannedPhoto } from "./PlannedPhoto";

const Width = 176;
const Gap = 8;

interface PlannedRowProps {
  planned: readonly Planned[];
  isAfter: boolean;
}

/** The chosen photos in a row. Only those in sight are drawn. */
export function PlannedRow({ planned, isAfter }: PlannedRowProps) {
  const t = useWords();
  const ref = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line react-hooks/incompatible-library
  const row = useVirtualizer({
    horizontal: true,
    count: planned.length,
    getScrollElement: () => ref.current,
    estimateSize: () => Width,
    gap: Gap,
    overscan: 1,
  });
  return (
    <div ref={ref} className="scrollbar-thin overflow-x-auto pb-2">
      <ul
        aria-label={t("actions.row")}
        className="relative m-0 h-44 list-none p-0"
        style={{ width: row.getTotalSize() }}
      >
        {row.getVirtualItems().map(({ index, start }) => {
          const photo = planned[index];
          return (
            photo && (
              <li
                key={photo.item.id}
                aria-label={photo.item.name}
                aria-posinset={index + 1}
                aria-setsize={planned.length}
                className="absolute top-0 left-0 h-full"
                style={{ width: Width, transform: `translateX(${start}px)` }}
              >
                <PlannedPhoto planned={photo} isAfter={isAfter} />
              </li>
            )
          );
        })}
      </ul>
    </div>
  );
}
