import type { StudioListPlace } from "@shikanime-studio/design/list";
import type { MyRequest } from "@shikanime-studio/transfert-sdk/requests";
import { useAtomRefresh } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { copyLabel } from "@shikanime-studio/foundation/sending/words";
import { useCopy } from "@shikanime-studio/foundation/use-copy";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Check, Link2, X } from "lucide-react";
import { useAttempt } from "../../hooks/useAttempt";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";
import { requestUrl } from "../../lib/requests/request-url";
import { requestsAtom } from "../../lib/requests/requests-atoms";
import { requestsClient } from "../../lib/requests/requests-client";
import { LinkRow } from "../links/LinkRow";

/** Copies the address to send files to, and closes it. */
function Actions({ request: { id, title: name } }: { request: MyRequest }) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const attempt = useAttempt();
  const refresh = useAtomRefresh(requestsAtom);
  const { state, copy } = useCopy();
  const Icon = state._tag === "Copied" ? Check : Link2;
  return (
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
  );
}

/** One thing that was asked for, and how many answered. */
export function RequestItem({
  place,
  request,
}: {
  place: StudioListPlace;
  request: MyRequest;
}) {
  const t = useWords();
  const day = useDay();
  return (
    <LinkRow
      id={request.id}
      place={place}
      about={
        <>
          <span>{t("home.ends", { date: day(request.expiresAt) })}</span>
          <span>{t("requests.answers", { count: request.answerCount })}</span>
        </>
      }
      actions={<Actions request={request} />}
      name={request.title}
    />
  );
}
