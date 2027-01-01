import type { SearchedProps } from "@shikanime-studio/foundation/search";
import { useAtomValue } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { page } from "@shikanime-studio/foundation/pointing";
import { FullText } from "@shikanime-studio/std";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { Download, Inbox, Link2, Plus } from "lucide-react";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";
import { requestsAtom } from "../../lib/requests/requests-atoms";
import { transfersAtom } from "../../lib/transfers-atoms";
import { LinkAttribute } from "../links/LinkRow";

/** What the search finds in Transfert: one's links and requests. */
export function SearchedLinks({ children }: SearchedProps) {
  return useStudioUser() ? <OwnLinks>{children}</OwnLinks> : children([]);
}

function OwnLinks({ children }: SearchedProps) {
  const t = useWords();
  const day = useDay();
  const navigate = useNavigate();
  const sent = getOrElse(useAtomValue(transfersAtom), () => []);
  const { received, requests } = getOrElse(useAtomValue(requestsAtom), () => ({
    received: [],
    requests: [],
  }));
  /** A row of the first page. Its keys do the rest. */
  const row = (id: string, expiresAt: Parameters<typeof day>[0]) => ({
    ...{ id: `link:${id}`, detail: t("home.ends", { date: day(expiresAt) }) },
    where: [{ by: LinkAttribute, id }, page("/")],
    run: () => void navigate({ to: "/" }),
  });
  return children([
    {
      ...{
        id: "request",
        group: t("requests.title"),
        label: t("request.open"),
      },
      icon: <Plus />,
      where: [page("/")],
      run: () => void navigate({ to: "/", search: { new: "request" } }),
    },
    ...sent.map(({ id, title, filename, message, recipients, expiresAt }) => ({
      ...row(id, expiresAt),
      text: FullText.read(
        [filename, message, ...recipients.map(({ address }) => address)].join(
          " ",
        ),
      ),
      ...{ group: t("home.transfers"), label: title || filename },
      icon: <Link2 />,
    })),
    ...received.map(({ id, title, from, expiresAt }) => ({
      ...row(id, expiresAt),
      text: FullText.read(from),
      ...{ group: t("received.title"), label: title },
      icon: <Download />,
    })),
    ...requests.map(({ id, title, message, expiresAt }) => ({
      ...row(id, expiresAt),
      text: FullText.read(message),
      ...{ group: t("requests.title"), label: title },
      icon: <Inbox />,
    })),
  ]);
}
