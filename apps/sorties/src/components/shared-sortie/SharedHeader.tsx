import type { SharedSortie } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { StudioKicker } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { authorsOf } from "../../lib/sortie/sharing";
import { StatusBadge } from "../sortie/StatusBadge";
import { SharedProgress } from "./SharedProgress";

/** What the sortie is, who a shoot is by, and how far it is. */
export function SharedHeader({
  sortie,
  isOnIt,
}: {
  sortie: SharedSortie;
  isOnIt: boolean;
}) {
  const t = useWords();
  const isShoot = sortie.kind === "shoot";
  const { key, names } = authorsOf(sortie);
  return (
    <header className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StudioKicker>{t(`kind.${sortie.kind}`)}</StudioKicker>
        <StatusBadge kind={sortie.kind} status={sortie.status} />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="studio-title">{sortie.title}</h1>
        {isShoot ? <p className="text-secondary">{t(key, names)}</p> : null}
      </div>
      {isShoot ? <SharedProgress sortie={sortie} /> : null}
      {/* Last, as it is known later than the rest. */}
      {isShoot && isOnIt ? (
        <div>
          <Button
            href={`/sorties/${String(sortie.id)}`}
            label={t("sortie.open")}
            size="sm"
            variant="secondary"
          />
        </div>
      ) : null}
    </header>
  );
}
