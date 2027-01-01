import type { AuthorizedClient } from "@shikanime-studio/accounts-sdk/contract";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomSet } from "@effect/atom-react";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { programsClient } from "@shikanime-studio/sdk/assistants";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";
import { authorizedClientsAtom } from "../../lib/atoms";
import { Client } from "../../rpc/client";

interface AuthorizedAppProps {
  app: AuthorizedClient;
}

/** An app that was let in: since when, to what, and the way to end it. */
export function AuthorizedApp({
  app: { authorizedAt, clientId, name, scopes },
}: AuthorizedAppProps) {
  const t = useWords();
  const day = useDay();

  return (
    <li className="flex flex-col gap-3 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <Text size="sm" weight="medium">
            {clientId === programsClient
              ? t("consent.programs")
              : (name ?? clientId)}
          </Text>
          <Text size="sm" color="secondary">
            {authorizedAt
              ? t("security.authorized", { date: day(authorizedAt) })
              : t("security.authorizedUndated")}
          </Text>
        </div>
        <ShutOut clientId={clientId} />
      </div>
      {scopes.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {scopes.map((scope) => (
            <Badge key={scope} variant="neutral" label={scope} />
          ))}
        </div>
      ) : null}
    </li>
  );
}

function ShutOut({ clientId }: Pick<AuthorizedClient, "clientId">) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const revoke = useAtomSet(Client.mutation("revokeClientAccess"), {
    mode: "promiseExit",
  });
  const refresh = useAtomRefresh(authorizedClientsAtom);
  const { change, isChanging } = useChange();

  const shutOut = async () => {
    const isDone = await change(
      () => revoke({ payload: { clientId } }),
      nothingOwn,
    );
    if (isDone) refresh();
  };

  return (
    <Button
      label={t("security.removeAccess")}
      variant="secondary"
      size="sm"
      isLoading={isChanging}
      {...onlineOnly}
      onClick={() => {
        void shutOut();
      }}
    />
  );
}
