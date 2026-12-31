import type { SearchedProps } from "@shikanime-studio/foundation/search";
import { useAtomValue } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { page } from "@shikanime-studio/foundation/pointing";
import { useSectionEntries } from "@shikanime-studio/foundation/search/sections";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { Download, HardDrive, Inbox, Link2, Plus } from "lucide-react";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";
import { requestsAtom } from "../../lib/requests/requests-atoms";
import { transfersAtom } from "../../lib/transfers-atoms";
import { LinkAttribute } from "../links/LinkRow";

/** What the search finds in Transfert: one's links, requests and settings. */
export function SearchedLinks({ children }: SearchedProps) {
  const t = useWords();
  const settings = useSectionEntries([
    { id: "storage", title: t("storage.section"), icon: <HardDrive /> },
  ]);
  return useStudioUser() ? (
    <OwnLinks>{(links) => children([...links, ...settings])}</OwnLinks>
  ) : (
    children(settings)
  );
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
      ...{ id: "ask", group: t("asks.title"), label: t("ask.open") },
      icon: <Plus />,
      where: [page("/")],
      run: () => void navigate({ to: "/", search: { new: "request" } }),
    },
    ...sent.map(({ id, title, filename, expiresAt }) => ({
      ...row(id, expiresAt),
      ...{ group: t("home.transfers"), label: title || filename },
      icon: <Link2 />,
    })),
    ...received.map(({ id, title, expiresAt }) => ({
      ...row(id, expiresAt),
      ...{ group: t("received.title"), label: title },
      icon: <Download />,
    })),
    ...requests.map(({ id, title, expiresAt }) => ({
      ...row(id, expiresAt),
      ...{ group: t("asks.title"), label: title },
      icon: <Inbox />,
    })),
  ]);
}
