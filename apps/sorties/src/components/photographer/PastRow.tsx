import type { PublicProfile } from "../../lib/types";
import { Images } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { WorkRow } from "./WorkRow";

/** A shoot that is done, and how many photos came of it. */
export function PastRow({ item }: { item: PublicProfile["past"][number] }) {
  const t = useWords();
  return (
    <WorkRow
      details={[
        item.locationName,
        t("public.photoCount", { count: item.photoCount }),
      ]}
      icon={<Images className="text-secondary" size={16} />}
      title={item.title}
    >
      {item.shootingDate ? (
        <span className="text-secondary hidden shrink-0 text-xs sm:block">
          {item.shootingDate.slice(0, 10)}
        </span>
      ) : null}
    </WorkRow>
  );
}
