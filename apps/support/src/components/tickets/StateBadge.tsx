import type {
  SideType,
  TicketStateType,
} from "@shikanime-studio/support-sdk/contract";
import { Badge } from "@astryxdesign/core/Badge";
import { useWords } from "../../i18n/messages";

const looks = {
  open: "warning",
  answered: "info",
  closed: "neutral",
} as const satisfies Record<TicketStateType, string>;

/** Whose turn it is, in the words of who looks at it. */
export function StateBadge({
  as,
  state,
}: {
  as: SideType;
  state: TicketStateType;
}) {
  const t = useWords();
  return <Badge label={t(`state.${as}.${state}`)} variant={looks[state]} />;
}
