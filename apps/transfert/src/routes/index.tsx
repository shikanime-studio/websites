import type { TransferRow } from "../rpc/contract";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { SignInButton, useStudioUser } from "@shikanime-studio/app/auth/client";
import { GuideOffer } from "@shikanime-studio/app/guide/offer";
import { publicHome } from "@shikanime-studio/app/public-page";
import { StudioLoading } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { studioWords } from "@shikanime-studio/design/i18n/studio-words";
import { createFileRoute } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useEffect } from "react";
import { Panel } from "../components/pages/Panel";
import { TransferRowItem } from "../components/sending/TransferRowItem";
import { TransfertForm } from "../components/sending/TransfertForm";
import { WaitingFiles } from "../components/sending/WaitingFiles";
import { useWaitingFiles } from "../hooks/useWaitingFiles";
import { useWords, wordIn } from "../i18n/messages";
import { SITE } from "../lib/config";
import { transfersAtom } from "../lib/transfers-atoms";
import { MAX_UPLOAD_SIZE, TRANSFER_TTL_DAYS } from "../lib/transfert";
import { client } from "../rpc/client";

const APP_NAME = "Transfert";

export const Route = createFileRoute("/")({
  head: () => {
    const language = currentLanguage();
    return publicHome({
      site: SITE,
      name: APP_NAME,
      title: `${APP_NAME} — ${studioWords[language]["purpose.Transfert"]}`,
      description: wordIn(language, "app.description"),
      language,
    });
  },
  component: HomePage,
});

function HomePage() {
  const t = useWords();
  const user = useStudioUser();

  return (
    <Panel label={t("home.label")} title={APP_NAME}>
      <Text color="secondary">
        {t("home.lead", { days: TRANSFER_TTL_DAYS })}
      </Text>
      {user ? (
        <SignedInArea email={user.email} />
      ) : user === null ? (
        <div className="flex flex-col items-start gap-3">
          <SignInButton size="md" />
          <Text color="secondary" size="sm">
            {t("home.signIn")}
          </Text>
          <GuideOffer />
        </div>
      ) : (
        <StudioLoading />
      )}
    </Panel>
  );
}

function SignedInArea({ email }: { email: string }) {
  const t = useWords();
  const read = useAtomValue(transfersAtom);
  const transfers = isInitial(read) ? null : getOrElse(read, () => []);
  const refresh = useAtomRefresh(transfersAtom);

  const unseen = transfers?.some((row) => row.unseen > 0) ?? false;
  useEffect(() => {
    if (unseen) {
      client.markSeen().catch(() => {});
    }
  }, [unseen]);

  // One card per share link: batch files (`id/pos`) collapse onto `id`.
  const links = new Map<string, TransferRow>();
  for (const row of transfers ?? []) {
    const linkId = row.id.includes("/")
      ? row.id.slice(0, row.id.indexOf("/"))
      : row.id;
    const existing = links.get(linkId);
    if (existing) {
      links.set(linkId, {
        ...existing,
        downloads: existing.downloads + row.downloads,
        unseen: existing.unseen + row.unseen,
        size: existing.size + row.size,
      });
    } else {
      links.set(linkId, { ...row, id: linkId });
    }
  }
  // A link to files that did not all arrive is not one to give to anyone.
  const waiting = useWaitingFiles();
  const linkRows = [...links.values()].filter(
    ({ id }) => !waiting.some((transfer) => transfer.id === id),
  );

  async function revoke(linkId: string) {
    await client.revokeTransfer(linkId);
    refresh();
  }

  return (
    <div className="flex w-full flex-col gap-5">
      <TransfertForm maxBytes={MAX_UPLOAD_SIZE} />
      <WaitingFiles transfers={waiting} />
      {transfers === null ? <StudioLoading /> : null}
      {transfers?.length === 0 && waiting.length === 0 ? <GuideOffer /> : null}
      {linkRows.length > 0 ? (
        <div className="flex w-full flex-col gap-2">
          <h2 className="studio-label">{t("home.transfers")}</h2>
          {linkRows.map((row) => (
            <TransferRowItem
              key={row.id}
              onRevoke={() => revoke(row.id)}
              row={row}
            />
          ))}
        </div>
      ) : null}
      <Text color="secondary" size="sm">
        {email}
      </Text>
    </div>
  );
}
