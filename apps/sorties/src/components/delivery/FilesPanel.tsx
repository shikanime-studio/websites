import type { Delivery, Making } from "../../lib/types";
import { useAtomValue } from "@effect/atom-react";
import { StudioPanel } from "@shikanime-studio/design";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { Files } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useHash } from "../../hooks/useHash";
import { useWords } from "../../i18n/messages";
import { deliveriesAtom } from "../../lib/atoms";
import { FILES_HASH } from "../../lib/sortie/sharing";
import { Connect } from "./Connect";
import { DeliveryRow } from "./DeliveryRow";
import { ProjectRow } from "./ProjectRow";
import { Releases } from "./Releases";
import { SendFiles } from "./SendFiles";

/** Whether there are photos of one's own to take into Fade. */
const canEdit = (making: Making, deliveries: readonly Delivery[]) =>
  making !== "none" &&
  deliveries.some(
    ({ isMine, isReady, isExpired }) => isMine && isReady && !isExpired,
  );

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
  // The browser looked for this part before it was there.
  const hostRef = useRef<HTMLDivElement>(null);
  const isAsked = useHash() === FILES_HASH;
  const isFound = found !== null;
  useEffect(() => {
    if (isAsked && isFound) hostRef.current?.scrollIntoView();
  }, [isAsked, isFound]);
  if (!found) return null;
  const { canSend, isConnected, deliveries, project, making } = found;
  const isEmpty = deliveries.length === 0 && project === null;

  return (
    <div className="scroll-mt-32" ref={hostRef}>
      <StudioPanel
        icon={<Files />}
        aside={
          isEmpty ? null : (
            <span className="studio-label">{deliveries.length}</span>
          )
        }
        label={t("files.title")}
      >
        {isEmpty ? (
          // Who can send some reads how, right below.
          canSend ? null : (
            <p className="text-secondary text-sm">{t("files.none")}</p>
          )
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
        {isEmpty ? null : (
          <p className="text-secondary text-xs">{t("files.who")}</p>
        )}
        {canEdit(making, deliveries) ? (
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
    </div>
  );
}
