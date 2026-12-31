import type { ReactNode } from "react";
import { useAtomValue } from "@effect/atom-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { exportedItemsAtom } from "../../lib/export/export-atoms";

/**
 * The places that photos can go to, under how many of them do. On a computer the
 * tab over it says the rest.
 */
export function ExportTo({ children }: { children: ReactNode }) {
  const t = useWords();
  const isPhone = useIsPhone();
  const count = useAtomValue(exportedItemsAtom).length;
  const title = t("export.toCount", { count });
  return (
    <div
      role="group"
      aria-label={title}
      className="flex flex-col items-stretch gap-2"
    >
      <span className="studio-label">
        {isPhone ? title : t("photos.count", { count })}
      </span>
      {children}
    </div>
  );
}
