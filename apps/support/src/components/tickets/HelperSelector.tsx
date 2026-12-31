import type { TicketType } from "@shikanime-studio/support-sdk/contract";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useRefusal } from "../../hooks/useRefusal";
import { useWords } from "../../i18n/messages";
import { assignTicketAtom, helpersAtom, TicketKeys } from "../../rpc/client";

/** No id of Accounts looks like this. */
const nobody = "-";

/** Who looks after a ticket, and the way to give it to someone. */
export function HelperSelector({
  ticket: { helper, id },
}: {
  ticket: TicketType;
}) {
  const t = useWords();
  const refusal = useRefusal();
  const assign = useAtomSet(assignTicketAtom, { mode: "promiseExit" });
  const { change, isChanging } = useChange();
  const known = getOrElse(useAtomValue(helpersAtom), () => []);
  // Who gave up the role still has it, until someone else does.
  const helpers =
    helper && !known.some((one) => one.id === helper.id)
      ? [helper, ...known]
      : known;
  return (
    <Selector
      isLabelHidden
      isLoading={isChanging}
      label={t("ticket.helper")}
      onChange={(next) =>
        void change(
          () =>
            assign({
              payload: { id, helper: next === nobody ? null : next },
              reactivityKeys: TicketKeys,
            }),
          refusal,
        )
      }
      options={[
        { label: t("ticket.nobody"), value: nobody },
        ...helpers.map(({ id: value, name: label }) => ({ label, value })),
      ]}
      size="sm"
      value={helper?.id ?? nobody}
    />
  );
}
