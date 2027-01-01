import type { Delivery } from "../../lib/types";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioPanel } from "@shikanime-studio/design";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { Files } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useHash } from "../../hooks/useHash";
import { useWords } from "../../i18n/messages";
import { deliveriesAtom } from "../../lib/atoms";
import { FILES_HASH } from "../../lib/sortie/sharing";
import { sendingPermission } from "../../lib/studio/studio";
import { Connect } from "./Connect";
import { DeliveryRow } from "./DeliveryRow";
import { SendFiles } from "./SendFiles";

/** Shows the part that was asked for, which was not there yet at first. */
function useShownOnceFound(isFound: boolean) {
  const hostRef = useRef<HTMLDivElement>(null);
  const isAsked = useHash() === FILES_HASH;
  useEffect(() => {
    if (isAsked && isFound) hostRef.current?.scrollIntoView();
  }, [isAsked, isFound]);
  return hostRef;
}

interface ListProps {
  token: string;
  deliveries: readonly Delivery[];
  onRefused: () => void;
}

function DeliveryList({ deliveries, onRefused, token }: ListProps) {
  const t = useWords();
  if (deliveries.length === 0) return null;
  return (
    <>
      <ul className="flex flex-col">
        {deliveries.map((delivery) => (
          <DeliveryRow
            delivery={delivery}
            key={delivery.id}
            onRefused={onRefused}
            token={token}
          />
        ))}
      </ul>
      <p className="text-secondary text-xs">{t("files.who")}</p>
    </>
  );
}

/**
 * The files of a sortie, sent with Transfert for a week. For the people who are
 * on it: to anyone else the server does not say that there are any.
 */
export function FilesPanel({ token }: { token: string }) {
  const t = useWords();
  const found = getOrElse(useAtomValue(deliveriesAtom(token)), () => null);
  const readAgain = useAtomRefresh(deliveriesAtom(token));
  // What was allowed may have been taken back in Accounts since.
  const [isRefused, setIsRefused] = useState(false);
  const hostRef = useShownOnceFound(found !== null);
  if (!found) return null;
  const { isConnected, deliveries } = found;
  const count = deliveries.length;
  const onRefused = () => {
    setIsRefused(true);
  };
  const onAllowed = () => {
    setIsRefused(false);
    readAgain();
  };

  return (
    <div className="scroll-mt-32" ref={hostRef}>
      <StudioPanel
        icon={<Files />}
        aside={
          count === 0 ? null : <span className="studio-label">{count}</span>
        }
        label={t("files.title")}
      >
        <DeliveryList
          deliveries={deliveries}
          onRefused={onRefused}
          token={token}
        />
        {isConnected && !isRefused ? (
          <SendFiles onRefused={onRefused} token={token} />
        ) : (
          <Connect
            hint={t("files.connectHint")}
            label={t("files.connect")}
            onAllowed={onAllowed}
            permission={sendingPermission}
          />
        )}
      </StudioPanel>
    </div>
  );
}
