import { useAtomValue } from "@effect/atom-react";
import { StudioPanel } from "@shikanime-studio/design";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { deliveriesAtom } from "../../lib/atoms";
import { Connect } from "./Connect";
import { DeliveryRow } from "./DeliveryRow";
import { OldFolder } from "./OldFolder";
import { SendFiles } from "./SendFiles";

/**
 * The files of a sortie, sent with Transfert for a week. For the people who are
 * on it: to anyone else the server does not say that there are any.
 */
export function FilesPanel({
  sortieId,
  token,
}: {
  sortieId: string;
  token: string;
}) {
  const t = useWords();
  const found = getOrElse(useAtomValue(deliveriesAtom(token)), () => null);
  // What was allowed may have been taken back in Accounts since.
  const [isRefused, setIsRefused] = useState(false);
  if (!found) return null;
  const { canSend, isConnected, deliveries, folder } = found;

  return (
    <StudioPanel
      aside={<span className="studio-label">{deliveries.length}</span>}
      label={t("files.title")}
    >
      {deliveries.length === 0 && folder === null ? (
        <p className="text-secondary text-sm">{t("files.none")}</p>
      ) : (
        <ul className="flex flex-col">
          {deliveries.map((delivery) => (
            <DeliveryRow
              delivery={delivery}
              key={delivery.id}
              onRefused={() => {
                setIsRefused(true);
              }}
              token={token}
            />
          ))}
          {folder === null ? null : <OldFolder project={folder} />}
        </ul>
      )}
      <p className="text-secondary text-xs">{t("files.who")}</p>
      {!canSend ? null : isConnected && !isRefused ? (
        <SendFiles
          onRefused={() => {
            setIsRefused(true);
          }}
          sortieId={sortieId}
          token={token}
        />
      ) : (
        <Connect
          access="transfert"
          hint={t("files.connectHint")}
          label={t("files.connect")}
        />
      )}
    </StudioPanel>
  );
}
