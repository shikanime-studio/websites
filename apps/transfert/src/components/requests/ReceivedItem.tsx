import type { StudioListPlace } from "@shikanime-studio/design/list";
import type { ReceivedRow } from "@shikanime-studio/transfert-sdk/requests";
import { useAtomRefresh } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { FileSize } from "@shikanime-studio/std";
import { Trash2 } from "lucide-react";
import { useAttempt } from "../../hooks/useAttempt";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";
import { requestsAtom } from "../../lib/requests/requests-atoms";
import { client } from "../../rpc/client";
import { LinkRow } from "../links/LinkRow";

/** Who sent how much, and until when it is there. */
function About({ row }: { row: ReceivedRow }) {
  const t = useWords();
  const day = useDay();
  const language = useLanguage();
  return (
    <>
      <span>
        {t("received.about", {
          name: row.from,
          count: row.fileCount,
          size: FileSize.format(row.sizeBytes, language),
        })}
      </span>
      <span>{t("home.ends", { date: day(row.expiresAt) })}</span>
    </>
  );
}

/** What someone sent, which its name opens. */
export function ReceivedItem({
  place,
  row,
}: {
  place: StudioListPlace;
  row: ReceivedRow;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const attempt = useAttempt();
  const refresh = useAtomRefresh(requestsAtom);
  const { id, title, from } = row;
  return (
    <LinkRow
      id={id}
      place={place}
      about={<About row={row} />}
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
