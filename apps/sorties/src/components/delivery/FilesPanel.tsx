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
import { SendFiles } from "./SendFiles";

/**
 * The files of a sortie, sent with Transfert for a week. For the people who are
 * on it: to anyone else the server does not say that there are any.
 */
export function FilesPanel({ token }: { token: string }) {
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
  const { isConnected, deliveries } = found;
  const isEmpty = deliveries.length === 0;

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
        {isEmpty ? null : (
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
          </ul>
        )}
        {isEmpty ? null : (
          <p className="text-secondary text-xs">{t("files.who")}</p>
        )}
        {isConnected && !isRefused ? (
          <SendFiles
            onRefused={() => {
              setIsRefused(true);
            }}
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
