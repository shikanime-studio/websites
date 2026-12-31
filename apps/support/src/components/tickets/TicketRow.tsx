import type {
  SideType,
  TicketLineType,
} from "@shikanime-studio/support-sdk/contract";
import { Text } from "@astryxdesign/core/Text";
import { subjectOf } from "@shikanime-studio/foundation/feedback/subject";
import { Link } from "@tanstack/react-router";
import { useWhen } from "../../hooks/useWhen";
import { useWords } from "../../i18n/messages";
import { StateBadge } from "./StateBadge";

const look =
  "flex min-h-16 flex-col justify-center gap-1.5 px-4 py-3 hover:bg-overlay-hover aria-[current=page]:bg-overlay-hover";

/** One ticket in a list. All of the row opens it. */
export function TicketRow({
  as,
  ticket,
}: {
  as: SideType;
  ticket: TicketLineType;
}) {
  const t = useWords();
  const when = useWhen();
  const { app, changedAt, helper, id, state, title, writer } = ticket;
  const about = [
    subjectOf(app),
    ...(as === "helper" ? [writer ?? t("ticket.stranger")] : []),
    when(changedAt),
  ].join(" · ");
  const inside = (
    <>
      <span className="flex items-center gap-3">
        <span className="min-w-0 flex-1 truncate font-semibold">{title}</span>
        {/* A list for helpers holds one state only, which stands over it. */}
        {as === "writer" && <StateBadge as={as} state={state} />}
      </span>
      <Text color="secondary" maxLines={1} size="sm">
        {helper && as === "helper"
          ? `${about} · ${t("ticket.with", { name: helper.name })}`
          : about}
      </Text>
    </>
  );
  return (
    <li>
      {as === "helper" ? (
        <Link className={look} params={{ id }} search to="/inbox/$id">
          {inside}
        </Link>
      ) : (
        <Link className={look} params={{ id }} to="/tickets/$id">
          {inside}
        </Link>
      )}
    </li>
  );
}
