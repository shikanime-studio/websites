import type { TransferMeta } from "@shikanime-studio/transfert-sdk/contract";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import * as Address from "@shikanime-studio/foundation/address";
import { SignInButton } from "@shikanime-studio/foundation/auth/client";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { Panel } from "../../components/pages/Panel";
import { PasswordForm } from "../../components/receiving/PasswordForm";
import { ReceivedFiles } from "../../components/receiving/ReceivedFiles";
import { useWords, wordIn } from "../../i18n/messages";
import { transferAtom } from "../../lib/transfers-atoms";

export const Route = createFileRoute("/t/$id")({
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({ open: Address.orNothing(Address.text) }),
  ),
  component: DownloadPage,
  head: () => pageHead(wordIn(currentLanguage(), "receive.label"), "Transfert"),
});

function DownloadPage() {
  const { id } = Route.useParams();
  const t = useWords();
  const read = useAtomValue(transferAtom(id));
  const label = t("receive.label");
  const transfer = getOrElse(read, () => null);
  if (transfer !== null) return <Received id={id} transfer={transfer} />;
  return isFailure(read) ? (
    <Panel label={label} title={t("receive.unknown")}>
      <Text color="secondary">{t("receive.noAnswer")}</Text>
    </Panel>
  ) : (
    <Panel label={label} title={null} />
  );
}

/** What a link leads to, for who is allowed to see it. */
function Received({ id, transfer }: { id: string; transfer: TransferMeta }) {
  const t = useWords();
  const refresh = useAtomRefresh(transferAtom(id));
  const label = t("receive.label");
  switch (transfer._tag) {
    case "open": {
      const count = transfer.files.length;
      return (
        <Panel
          label={label}
          title={transfer.title || t("receive.ready", { count })}
        >
          <ReceivedFiles id={id} transfer={transfer} />
        </Panel>
      );
    }
    case "locked":
      return (
        <Panel label={label} title={t("receive.locked")}>
          <PasswordForm id={id} onOpen={refresh} />
        </Panel>
      );
    case "private":
      return (
        <Panel label={label} title={t("receive.private")}>
          <Text color="secondary">{t("receive.privateBody")}</Text>
          <SignInButton size="md" />
        </Panel>
      );
    case "gone":
      return (
        <Panel label={label} title={t("receive.expired")}>
          <Text color="secondary">{t("receive.gone")}</Text>
        </Panel>
      );
  }
}
