import { useAtom } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Images, List } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { viewAtom } from "../../lib/files/view";

/** From pictures to a list, and back. */
export function ViewSwitch() {
  const t = useWords();
  const [view, setView] = useAtom(viewAtom);
  return view === "list" ? (
    <StudioIconButton
      icon={<Images className="size-4" />}
      label={t("files.asPictures")}
      onClick={() => setView("pictures")}
      variant="ghost"
    />
  ) : (
    <StudioIconButton
      icon={<List className="size-4" />}
      label={t("files.asList")}
      onClick={() => setView("list")}
      variant="ghost"
    />
  );
}
