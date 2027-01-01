import type {
  MyRequest,
  ReceivedRow,
} from "@shikanime-studio/transfert-sdk/requests";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { copyLabel } from "@shikanime-studio/foundation/sending/words";
import { useCopy } from "@shikanime-studio/foundation/use-copy";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { FileSize } from "@shikanime-studio/std";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { Check, Link2, Trash2, X } from "lucide-react";
import { useAttempt } from "../../hooks/useAttempt";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";
import { requestUrl } from "../../lib/requests/request-url";
import { requestsAtom } from "../../lib/requests/requests-atoms";
import { requestsClient } from "../../lib/requests/requests-client";
import { client } from "../../rpc/client";
import { LinkRow } from "../links/LinkRow";

/** What someone asked for, and what others sent them. */
export function RequestLists() {
  const t = useWords();
  const read = useAtomValue(requestsAtom);
  const { received, requests } = getOrElse(read, () => ({
    received: [],
    requests: [],
  }));
  return (
    <>
      {received.length > 0 ? (
        <div className="flex w-full flex-col gap-2">
          <h2 className="studio-label">{t("received.title")}</h2>
          {received.map((row) => (
            <ReceivedItem key={row.id} row={row} />
          ))}
        </div>
      ) : null}
      {requests.length > 0 ? (
        <div className="flex w-full flex-col gap-2">
          <h2 className="studio-label">{t("requests.title")}</h2>
          {requests.map((request) => (
            <RequestItem key={request.id} request={request} />
          ))}
        </div>
      ) : null}
    </>
  );
}

function ReceivedItem({ row }: { row: ReceivedRow }) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const day = useDay();
  const language = useLanguage();
  const attempt = useAttempt();
  const refresh = useAtomRefresh(requestsAtom);
  const { id, title, from } = row;
  return (
    <LinkRow
      id={id}
      about={
        <>
          <span>
            {t("received.about", {
              name: from,
              count: row.fileCount,
              size: FileSize.format(row.sizeBytes, language),
            })}
          </span>
          <span>{t("home.ends", { date: day(row.expiresAt) })}</span>
        </>
      }
      actions={
        <StudioIconButton
          icon={<Trash2 className="h-4 w-4" />}
          label={t("received.delete", { name: title, from })}
          onClick={async () => {
            await attempt(client.revokeTransfer(id));
            refresh();
          }}
          size="sm"
          tooltip={t("received.deleteHint")}
          {...onlineOnly}
          variant="ghost"
        />
      }
      name={
        <RouterLink
          className="text-primary flex min-h-11 items-center underline"
          href={`/t/${id}`}
        >
          {title}
        </RouterLink>
      }
    />
  );
}

function RequestItem({ request }: { request: MyRequest }) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const day = useDay();
  const attempt = useAttempt();
  const refresh = useAtomRefresh(requestsAtom);
  const { id, title: name } = request;
  const { state, copy } = useCopy();
  const Icon = state._tag === "Copied" ? Check : Link2;
  return (
    <LinkRow
      id={id}
      about={
        <>
          <span>{t("home.ends", { date: day(request.expiresAt) })}</span>
          <span>{t("requests.answers", { count: request.answerCount })}</span>
        </>
      }
      actions={
        <>
          <StudioIconButton
            icon={<Icon className="h-4 w-4" />}
            label={t("requests.copy", { name })}
            onClick={() => copy(requestUrl(id))}
            size="sm"
            tooltip={t(copyLabel[state._tag])}
            variant="ghost"
          />
          <StudioIconButton
            icon={<X className="h-4 w-4" />}
            label={t("requests.close", { name })}
            onClick={async () => {
              await attempt(requestsClient.close(id));
              refresh();
            }}
            size="sm"
            tooltip={t("requests.closeHint")}
            {...onlineOnly}
            variant="ghost"
          />
        </>
      }
      name={name}
    />
  );
}
