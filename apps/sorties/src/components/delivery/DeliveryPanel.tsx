import type { ReactNode } from "react";
import { useAtomValue } from "@effect/atom-react";
import { StudioPanel } from "@shikanime-studio/design";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { deliveriesAtom } from "../../lib/atoms";
import { Connect } from "./Connect";
import { DeliveryRow } from "./DeliveryRow";
import { SendFiles } from "./SendFiles";

/**
 * The files of a sortie, sent with Transfert for a week. For the people who are
 * on it: to anyone else the server does not say that there are any.
 */
export function DeliveryPanel({
  children,
  isOver = false,
  sortieId,
  token,
}: {
  /** Below what there is to send with. */
  children?: ReactNode;
  /** New files go to a folder: only what was sent before it is left to show. */
  isOver?: boolean;
  sortieId: string;
  token: string;
}) {
  const t = useWords();
  const found = getOrElse(useAtomValue(deliveriesAtom(token)), () => null);
  // What was allowed may have been taken back in Accounts since.
  const [isRefused, setIsRefused] = useState(false);
  if (!found || (isOver && found.deliveries.length === 0)) return null;
  const { canSend, isConnected, deliveries } = found;

  return (
    <StudioPanel
      aside={<span className="studio-label">{deliveries.length}</span>}
      label={t(isOver ? "folder.before" : "files.title")}
    >
      {deliveries.length === 0 ? (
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
        </ul>
      )}
      <p className="text-secondary text-xs">{t("files.who")}</p>
      {isOver || !canSend ? null : isConnected && !isRefused ? (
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
      {children}
    </StudioPanel>
  );
}
