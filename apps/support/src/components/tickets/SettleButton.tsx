import type {
  SideType,
  TicketType,
} from "@shikanime-studio/support-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useRefusal } from "../../hooks/useRefusal";
import { useWords } from "../../i18n/messages";
import { settleTicketAtom, TicketKeys } from "../../rpc/client";

/** Closes a ticket, or opens it again. */
export function SettleButton({
  as,
  ticket: { id, state },
}: {
  as: SideType;
  ticket: TicketType;
}) {
  const t = useWords();
  const refusal = useRefusal();
  const settle = useAtomSet(settleTicketAtom, { mode: "promiseExit" });
  const { change, isChanging } = useChange();
  const onlineOnly = useOnlineOnly();
  const next = state === "closed" ? "open" : "closed";
  return (
    <Button
      isLoading={isChanging}
      label={t(`ticket.settle.${next}`)}
      onClick={() =>
        void change(
          () =>
            settle({
              payload: { id, as, state: next },
              reactivityKeys: TicketKeys,
            }),
          refusal,
        )
      }
      size="sm"
      variant="secondary"
      {...onlineOnly}
    />
  );
}
