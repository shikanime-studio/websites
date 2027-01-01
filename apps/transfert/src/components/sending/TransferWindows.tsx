import type { TransferRow } from "@shikanime-studio/transfert-sdk/contract";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useState } from "react";
import { EmailLink } from "../emailing/EmailLink";
import { ChangeLink } from "../links/ChangeLink";

/** The link that the address names, or the last one while its window closes. */
function useOpened(rows: readonly TransferRow[], name: string) {
  const [id, open] = useWindowInAddress(name);
  const named = rows.find((row) => row.id === id);
  const [last, setLast] = useState(named);
  if (named && named !== last) setLast(named);
  return {
    row: named ?? last,
    isOpen: named !== undefined,
    onClose: () => open(null),
  };
}

/** The windows on one link. Its row may be out of sight, and not drawn. */
export function TransferWindows({
  rows,
  onChanged,
}: {
  rows: readonly TransferRow[];
  /** What is known of the links is out of date. */
  onChanged: () => void;
}) {
  const { row: emailed, ...email } = useOpened(rows, "email");
  const { row: changed, ...change } = useOpened(rows, "change");
  return (
    <>
      {emailed && <EmailLink {...email} row={emailed} />}
      {changed && (
        <ChangeLink {...change} onChanged={onChanged} row={changed} />
      )}
    </>
  );
}
