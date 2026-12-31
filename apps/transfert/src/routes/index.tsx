import type { TransferRow } from "@shikanime-studio/transfert-sdk/contract";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { currentLanguage, useLanguage } from "@shikanime-studio/design/i18n";
import { studioWords } from "@shikanime-studio/design/i18n/studio-words";
import {
  SignInButton,
  useStudioUser,
} from "@shikanime-studio/foundation/auth/client";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { GuideOffer } from "@shikanime-studio/foundation/guide/offer";
import { publicHome } from "@shikanime-studio/foundation/public-page";
import { failureWords } from "@shikanime-studio/foundation/sending/failures";
import { useSendingWords } from "@shikanime-studio/foundation/sending/words";
import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { getOrElse, isFailure, isInitial } from "effect/reactivity/AsyncResult";
import { useEffect } from "react";
import { HandoverNote } from "../components/handover/HandoverNote";
import { Panel } from "../components/pages/Panel";
import { AskForFiles } from "../components/requests/AskForFiles";
import { RequestLists } from "../components/requests/RequestLists";
import { TransferRowItem } from "../components/sending/TransferRowItem";
import { TransfertForm } from "../components/sending/TransfertForm";
import { WaitingFiles } from "../components/sending/WaitingFiles";
import { useAttempt } from "../hooks/useAttempt";
import { useWaitingFiles } from "../hooks/useWaitingFiles";
import { useWords, wordIn } from "../i18n/messages";
import { SITE } from "../lib/config";
import { handoverAtom } from "../lib/handover/handover-atoms";
import { homeSearch } from "../lib/links/home-search";
import { requestsAtom } from "../lib/requests/requests-atoms";
import { transfersAtom } from "../lib/transfers-atoms";
import { MAX_UPLOAD_SIZE } from "../lib/transfert";
import { client } from "../rpc/client";

const APP_NAME = "Transfert";

export const Route = createFileRoute("/")({
  validateSearch: homeSearch,
  component: HomePage,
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
});

function HomePage() {
  const t = useWords();
  const user = useStudioUser();
  const { handover } = Route.useSearch();

  return (
    <Panel label={t("home.label")} title={APP_NAME}>
      {user ? (
        <SignedInArea email={user.email} handover={handover} />
      ) : user === null ? (
        <div className="flex flex-col items-start gap-3">
          {handover ? (
            <HandoverNote id={handover} isSignedIn={false} />
          ) : (
            <Text color="secondary">{t("home.lead")}</Text>
          )}
          <SignInButton size="md" />
          <GuideOffer />
        </div>
      ) : (
        <StudioLoading />
      )}
    </Panel>
  );
}

const causeOf = <A, E>(read: AsyncResult<A, E>) =>
  isFailure(read) ? read.cause : null;

/** Says why the lists are not there, which would look empty otherwise. */
function NotRead() {
  const t = useSendingWords();
  const language = useLanguage();
  const links = useAtomValue(transfersAtom);
  const requests = useAtomValue(requestsAtom);
  const cause = causeOf(links) ?? causeOf(requests);
  return cause ? (
    <FailureText
      cause={cause}
      own={(error) => failureWords(error, t, language)}
    />
  ) : null;
}

/** The form, with what an app handed over once that is read. */
function HandedForm({ id }: { id: string }) {
  const read = useAtomValue(handoverAtom(id));
  return (
    <>
      <HandoverNote id={id} isSignedIn />
      <TransfertForm
        arrived={getOrElse(read, () => null)}
        maxBytes={MAX_UPLOAD_SIZE}
      />
    </>
  );
}

/** The links, which count as seen once they show. Null until they are read. */
function useTransfers(): readonly TransferRow[] | null {
  const read = useAtomValue(transfersAtom);
  const transfers = isInitial(read) ? null : getOrElse(read, () => []);
  const unseen = transfers?.some((row) => row.unseen > 0) ?? false;
  useEffect(() => {
    if (unseen) {
      Effect.runFork(Effect.ignore(client.markSeen, { log: true }));
    }
  }, [unseen]);
  return transfers;
}

function LinkList({ rows }: { rows: readonly TransferRow[] }) {
  const t = useWords();
  const attempt = useAttempt();
  const refresh = useAtomRefresh(transfersAtom);
  async function revoke(linkId: string) {
    await attempt(client.revokeTransfer(linkId));
    refresh();
  }
  return (
    <div className="flex w-full flex-col gap-2">
      <h2 className="studio-label">{t("home.transfers")}</h2>
      {rows.map((row) => (
        <TransferRowItem
          key={row.id}
          onChanged={refresh}
          onRevoke={() => revoke(row.id)}
          row={row}
        />
      ))}
    </div>
  );
}

function SignedInArea({
  email,
  handover,
}: {
  email: string;
  handover: string | undefined;
}) {
  const transfers = useTransfers();
  const hasRequests = !isInitial(useAtomValue(requestsAtom));
  // A link to files that did not all arrive is not one to give to anyone.
  const waiting = useWaitingFiles();
  const linkRows = (transfers ?? []).filter(
    ({ id }) => !waiting.some((transfer) => transfer.id === id),
  );
  return (
    <div className="flex w-full flex-col gap-5">
      {handover ? (
        <HandedForm id={handover} />
      ) : (
        <TransfertForm arrived={null} maxBytes={MAX_UPLOAD_SIZE} />
      )}
      <WaitingFiles transfers={waiting} />
      <AskForFiles />
      {/* All at once, or each list would push down those before it. */}
      {transfers === null || !hasRequests ? (
        <StudioLoading />
      ) : (
        <>
          <RequestLists />
          {transfers.length === 0 && waiting.length === 0 ? (
            <GuideOffer />
          ) : null}
          <NotRead />
          {linkRows.length > 0 ? <LinkList rows={linkRows} /> : null}
          <Text color="secondary" size="sm">
            {email}
          </Text>
        </>
      )}
    </div>
  );
}
