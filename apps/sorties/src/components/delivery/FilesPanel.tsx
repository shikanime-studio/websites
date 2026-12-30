import type { Delivery } from "../../lib/types";
import { useAtomValue } from "@effect/atom-react";
import { StudioPanel } from "@shikanime-studio/design";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { deliveriesAtom } from "../../lib/atoms";
import { Connect } from "./Connect";
import { DeliveryRow } from "./DeliveryRow";
import { ProjectRow } from "./ProjectRow";
import { Releases } from "./Releases";
import { SendFiles } from "./SendFiles";

const isEditable = ({ isMine, isReady, isExpired }: Delivery) =>
  isMine && isReady && !isExpired;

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
  const { canSend, isConnected, deliveries, project, making } = found;

  return (
    <StudioPanel
      aside={<span className="studio-label">{deliveries.length}</span>}
      label={t("files.title")}
    >
      {deliveries.length === 0 && project === null ? (
        <p className="text-secondary text-sm">{t("files.none")}</p>
      ) : (
        <ul className="flex flex-col">
          <Releases token={token} />
          {deliveries.map((delivery) => (
            <DeliveryRow
              delivery={delivery}
              making={making}
              project={project}
              key={delivery.id}
              onRefused={() => {
                setIsRefused(true);
              }}
              token={token}
            />
          ))}
          {project === null ? null : <ProjectRow project={project} />}
        </ul>
      )}
      <p className="text-secondary text-xs">{t("files.who")}</p>
      {deliveries.some(isEditable) && making !== "none" ? (
        <p className="text-secondary text-xs">{t("files.editHint")}</p>
      ) : null}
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
