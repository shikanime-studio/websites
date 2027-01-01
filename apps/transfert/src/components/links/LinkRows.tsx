import type { ReactNode } from "react";
import {
  type StudioListPlace,
  StudioLongList,
} from "@shikanime-studio/design/list";
import { useId } from "react";
import { LinkAttribute } from "./LinkRow";

/** Links of one kind under what they are called, unless there are none. */
export function LinkRows<Row extends { readonly id: string }>({
  title,
  rows,
  children,
}: {
  title: string;
  rows: readonly Row[];
  children: (row: Row, place: StudioListPlace) => ReactNode;
}) {
  const id = useId();
  if (rows.length === 0) return null;
  return (
    <div className="flex w-full flex-col gap-2">
      <h2 className="studio-label" id={id}>
        {title}
      </h2>
      <StudioLongList
        aria-labelledby={id}
        className="m-0 flex w-full list-none flex-col gap-2 p-0"
        items={rows}
        keyOf={(row) => row.id}
        mark={{ by: LinkAttribute, as: (row) => row.id }}
      >
        {children}
      </StudioLongList>
    </div>
  );
}
