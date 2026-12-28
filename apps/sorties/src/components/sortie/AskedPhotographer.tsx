import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";

/** Who gets the request, and the way to ask someone else. */
export function AskedPhotographer({
  name,
  onRemove,
}: {
  name: string;
  onRemove: () => void;
}) {
  const t = useWords();
  return (
    <div className="border-border flex items-center justify-between gap-3 border-y py-2">
      <div className="min-w-0">
        <p className="studio-label">{t("role.photographer")}</p>
        <p className="truncate text-sm font-semibold">{name}</p>
      </div>
      <Button
        label={t("form.photographerRemove")}
        onClick={onRemove}
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
