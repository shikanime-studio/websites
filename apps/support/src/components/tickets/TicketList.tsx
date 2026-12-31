import type { Common } from "@shikanime-studio/foundation/failure";
import type {
  RolesUnknown,
  SideType,
  TicketLineType,
} from "@shikanime-studio/support-sdk/contract";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { StudioContentLoading } from "@shikanime-studio/design";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { match } from "effect/reactivity/AsyncResult";
import { useRefusal } from "../../hooks/useRefusal";
import { TicketRow } from "./TicketRow";

/** Tickets under each other, the last changed first. */
export function TicketList({
  as,
  found,
  none,
}: {
  as: SideType;
  found: AsyncResult<readonly TicketLineType[], Common | RolesUnknown>;
  /** What to say when there are none. */
  none: string;
}) {
  const refusal = useRefusal();
  return match(found, {
    onInitial: () => <StudioContentLoading />,
    onFailure: ({ cause }) => <FailureText cause={cause} own={refusal} />,
    onSuccess: ({ value }) =>
      value.length === 0 ? (
        <Text color="secondary" size="sm">
          {none}
        </Text>
      ) : (
        <Card padding={0}>
          <ul className="divide-border divide-y">
            {value.map((ticket) => (
              <TicketRow as={as} key={ticket.id} ticket={ticket} />
            ))}
          </ul>
        </Card>
      ),
  });
}
