import { StudioIconButton } from "@shikanime-studio/design";
import { Bookmark } from "lucide-react";
import { useWords } from "../../i18n/messages";

export function CardBookmark() {
  const t = useWords();
  return (
    <div className="absolute top-3 right-3 z-20">
      <StudioIconButton
        icon={<Bookmark className="h-4 w-4" />}
        label={t("card.save")}
        size="sm"
        variant="secondary"
      />
    </div>
  );
}
