import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { SignInButton, useStudioUser } from "@shikanime-studio/app/auth/client";
import { StudioLoading } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useEffect } from "react";
import { Panel } from "../components/pages/Panel";
import { TransferRowItem } from "../components/sending/TransferRowItem";
import { TransfertForm } from "../components/sending/TransfertForm";
import { WaitingFiles } from "../components/sending/WaitingFiles";
import { useWaitingFiles } from "../hooks/useWaitingFiles";
import { useWords } from "../i18n/messages";
import { transfersAtom } from "../lib/transfers-atoms";
import { MAX_UPLOAD_SIZE } from "../lib/transfert";
import { client } from "../rpc/client";

const APP_NAME = "Transfert";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  const t = useWords();
  const user = useStudioUser();

  return (
    <Panel label={t("home.label")} title={APP_NAME}>
      <Text color="secondary">{t("home.lead")}</Text>
      {user ? (
        <SignedInArea email={user.email} />
      ) : user === null ? (
        <div className="flex flex-col items-start gap-3">
          <SignInButton size="md" />
          <Text color="secondary" size="sm">
            {t("home.signIn")}
          </Text>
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

  // A link to files that did not all arrive is not one to give to anyone.
  const waiting = useWaitingFiles();
  const linkRows = (transfers ?? []).filter(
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
      {linkRows.length > 0 ? (
        <div className="flex w-full flex-col gap-2">
          <h2 className="studio-label">{t("home.transfers")}</h2>
          {linkRows.map((row) => (
            <TransferRowItem
              key={row.id}
              onChanged={refresh}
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
