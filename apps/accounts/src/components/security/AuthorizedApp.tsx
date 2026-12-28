import type { AuthorizedClient } from "../../rpc/contract";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh } from "@effect/atom-react";
import { Effect } from "effect";
import { useState } from "react";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";
import { authorizedClientsAtom } from "../../lib/atoms";
import { run } from "../../rpc/client";

interface AuthorizedAppProps {
  app: AuthorizedClient;
}

/** An app that was let in: since when, to what, and the way to end it. */
export function AuthorizedApp({
  app: { authorizedAt, clientId, name, scopes },
}: AuthorizedAppProps) {
  const t = useWords();
  const day = useDay();
  const toast = useToast();
  const refresh = useAtomRefresh(authorizedClientsAtom);
  const [isWorking, setIsWorking] = useState(false);

  const shutOut = Effect.sync(() => setIsWorking(true)).pipe(
    Effect.andThen(
      Effect.tryPromise(() =>
        run((client) => client("revokeClientAccess", { clientId })),
      ),
    ),
    Effect.match({
      onFailure: () => {
        toast({ body: t("security.removeFailed"), type: "error" });
      },
      onSuccess: () => refresh(),
    }),
    Effect.ensuring(Effect.sync(() => setIsWorking(false))),
  );

  return (
    <li className="flex flex-col gap-3 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <Text size="sm" weight="medium">
            {name ?? clientId}
          </Text>
          <Text size="sm" color="secondary">
            {authorizedAt
              ? t("security.authorized", { date: day(authorizedAt) })
              : t("security.authorizedUndated")}
          </Text>
        </div>
        <Button
          label={t("security.removeAccess")}
          variant="secondary"
          size="sm"
          isLoading={isWorking}
          onClick={() => {
            void Effect.runPromise(shutOut);
          }}
        />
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
