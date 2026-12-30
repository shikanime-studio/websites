import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { ArrowLeft } from "lucide-react";
import { useIsWide } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { openPlaceAtom, waitingFolderAtom } from "../../lib/ui-atoms";

/** In the header of every page but the editor, while photos are open. */
export function BackToPhotos({
  search = "",
}: {
  /** Of the address, to lead back to where one was. */
  search?: string;
}) {
  const t = useWords();
  const isWide = useIsWide();
  const place = useAtomValue(openPlaceAtom);
  const waiting = useAtomValue(waitingFolderAtom);
  if (place === null && waiting === null) return null;
  return (
    <StudioIconButton
      href={`/${search}`}
      icon={<ArrowLeft aria-hidden className="h-4 w-4" />}
      isIconOnly={!isWide}
      label={t("fade.back")}
      size="sm"
      variant="secondary"
    />
  );
}
