import { StudioLeavingButton } from "@shikanime-studio/design";
import { Aperture } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { FADE_SITE } from "../../lib/config";
import { useDrivePlace } from "../../lib/drive/drive-place";

/** Fade opens the photos of a project, and sends finished ones back. */
export function OpenInFade() {
  const t = useWords();
  const { project } = useDrivePlace();
  return project === null ? null : (
    <StudioLeavingButton
      href={`${FADE_SITE}/projects?shared=${encodeURIComponent(project)}`}
      icon={<Aperture className="size-4" />}
      label={t("projects.openInFade")}
      variant="secondary"
    />
  );
}
