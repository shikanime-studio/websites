import type { SearchedProps } from "@shikanime-studio/foundation/search";
import { useAtomValue } from "@effect/atom-react";
import { ListIcon } from "@shikanime-studio/design";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { subjectOf } from "@shikanime-studio/foundation/feedback/subject";
import { page } from "@shikanime-studio/foundation/pointing";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { ownTicketsAtom, partAtom } from "../../rpc/client";

/** What the search finds in Support: one's own tickets, and all for helpers. */
export function SearchedTickets({ children }: SearchedProps) {
  return useStudioUser() ? <OwnTickets>{children}</OwnTickets> : children([]);
}

function OwnTickets({ children }: SearchedProps) {
  const t = useWords();
  const navigate = useNavigate();
  const tickets = getOrElse(useAtomValue(ownTicketsAtom), () => []);
  const part = getOrElse(useAtomValue(partAtom), () => "visitor");
  const group = t("own.title");
  return children([
    ...tickets.map(({ id, app, title }) => ({
      ...{ id: `ticket:${id}`, group, label: title, detail: subjectOf(app) },
      icon: <ListIcon />,
      where: [page(`/tickets/${id}`), page("/")],
      run: () => void navigate({ to: "/tickets/$id", params: { id } }),
    })),
    ...(part === "helper"
      ? [
          {
            ...{ id: "inbox", group, label: t("inbox.title") },
            icon: <ListIcon />,
            where: [page("/inbox"), page("/")],
            run: () => void navigate({ to: "/inbox" }),
          },
        ]
      : []),
  ]);
}
