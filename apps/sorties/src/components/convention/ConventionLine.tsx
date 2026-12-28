import type { SortieDraft } from "../../lib/draft";
import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";

/** Which convention a new sortie goes to, and the way to forget it. */
export function ConventionLine({
  convention,
  onRemove,
}: {
  convention: SortieDraft["convention"];
  onRemove: () => void;
}) {
  const t = useWords();
  if (convention === null) return null;
  return (
    <div className="border-border flex items-center justify-between gap-3 border-y py-2">
      <div className="min-w-0">
        <p className="studio-label">{t("convention.title")}</p>
        <p className="truncate text-sm font-semibold">{convention.name}</p>
      </div>
      <Button
        label={t("convention.remove")}
        onClick={onRemove}
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
