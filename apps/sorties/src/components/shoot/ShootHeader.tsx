import type { SortieDetail } from "../../lib/types";
import { StudioKicker } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { StatusBadge } from "../sortie/StatusBadge";
import { ShootProgress } from "./ShootProgress";

/** What the shoot is, and how far it is. */
export function ShootHeader({ sortie }: { sortie: SortieDetail }) {
  const t = useWords();
  return (
    <header className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StudioKicker>{t("kind.shoot")}</StudioKicker>
        <StatusBadge kind="shoot" status={sortie.status} />
      </div>
      <h1 className="studio-title">{sortie.title}</h1>
      <ShootProgress status={sortie.status} />
    </header>
  );
}
