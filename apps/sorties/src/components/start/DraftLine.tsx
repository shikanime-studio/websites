import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";

/** What a link said of the new sortie, and the way to forget it. */
export function DraftLine({
  label,
  text,
  onRemove,
}: {
  label: string;
  text: string;
  onRemove: () => void;
}) {
  const t = useWords();
  return (
    <div className="border-border flex items-center justify-between gap-3 border-y py-2">
      <div className="min-w-0">
        <p className="studio-label">{label}</p>
        <p className="truncate text-sm font-semibold">{text}</p>
      </div>
      <Button
        label={t("start.remove")}
        onClick={onRemove}
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
