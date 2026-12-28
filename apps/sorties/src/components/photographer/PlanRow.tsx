import type { PublicProfile } from "../../lib/types";
import { useLocale } from "@astryxdesign/core/i18n";
import { Camera } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { formatShootDate } from "../../lib/format";
import { isSortieStatus, statusKey } from "../../lib/sortie/sortie";
import { WorkRow } from "./WorkRow";

/** A shoot that is planned, and how far it has come. */
export function PlanRow({ plan }: { plan: PublicProfile["plans"][number] }) {
  const t = useWords();
  const lang = useLocale();
  const { characterName, shootingDate, status, title } = plan;
  return (
    <WorkRow
      details={[
        characterName,
        shootingDate ? formatShootDate(shootingDate, lang) : t("home.dateTbd"),
      ]}
      icon={<Camera className="text-accent" size={16} />}
      title={title}
    >
      <span className="studio-label shrink-0 border border-[var(--color-border)] px-2.5 py-1 text-xs">
        {isSortieStatus(status) ? t(statusKey("shoot", status)) : status}
      </span>
    </WorkRow>
  );
}
