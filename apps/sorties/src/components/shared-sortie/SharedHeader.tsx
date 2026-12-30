import type { SharedSortie } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { StudioKicker } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { authorsOf } from "../../lib/sortie/sharing";
import { StatusBadge } from "../sortie/StatusBadge";
import { SharedProgress } from "./SharedProgress";

/** What the sortie is, who it is from, and how far it is. */
export function SharedHeader({
  sortie,
  isOnIt,
}: {
  sortie: SharedSortie;
  isOnIt: boolean;
}) {
  const t = useWords();
  const { key, names } = authorsOf(sortie);
  const isShoot = sortie.kind === "shoot";
  return (
    <header className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StudioKicker>{t(`kind.${sortie.kind}`)}</StudioKicker>
        <StatusBadge kind={sortie.kind} status={sortie.status} />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="studio-title">{sortie.title}</h1>
        <p className="text-secondary">{t(key, names)}</p>
      </div>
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
      {isShoot ? <SharedProgress sortie={sortie} /> : null}
    </header>
  );
}
