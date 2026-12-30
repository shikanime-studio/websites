import type { SortieDraft } from "../../lib/draft";
import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";

/** What a new sortie is about, and the way to forget it. */
export function SubjectLine({
  about,
  onRemove,
}: {
  about: SortieDraft["about"];
  onRemove: () => void;
}) {
  const t = useWords();
  if (about === null) return null;
  return (
    <div className="border-border flex items-center justify-between gap-3 border-y py-2">
      <div className="min-w-0">
        <p className="studio-label">{t("subject.title")}</p>
        <p className="truncate text-sm font-semibold">{about.title}</p>
      </div>
      <Button
        label={t("subject.remove")}
        onClick={onRemove}
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
