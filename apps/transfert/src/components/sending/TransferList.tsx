import type { TransferRow } from "@shikanime-studio/transfert-sdk/contract";
import { useAtomRefresh } from "@effect/atom-react";
import { useAttempt } from "../../hooks/useAttempt";
import { useWords } from "../../i18n/messages";
import { transfersAtom } from "../../lib/transfers-atoms";
import { client } from "../../rpc/client";
import { LinkRows } from "../links/LinkRows";
import { TransferRowItem } from "./TransferRowItem";
import { TransferWindows } from "./TransferWindows";

/** The live links of someone, with what can be done with each. */
export function TransferList({ rows }: { rows: readonly TransferRow[] }) {
  const t = useWords();
  const attempt = useAttempt();
  const refresh = useAtomRefresh(transfersAtom);
  async function revoke(linkId: string) {
    await attempt(client.revokeTransfer(linkId));
    refresh();
  }
  return (
    <>
      <LinkRows rows={rows} title={t("home.transfers")}>
        {(row, place) => (
          <TransferRowItem
            onRevoke={() => revoke(row.id)}
            place={place}
            row={row}
          />
        )}
      </LinkRows>
      <TransferWindows onChanged={refresh} rows={rows} />
    </>
  );
}
