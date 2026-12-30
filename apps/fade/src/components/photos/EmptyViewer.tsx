import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomValue } from "@effect/atom-react";
import { ImageOff } from "lucide-react";
import { useLastFolder } from "../../hooks/projects/useLastFolder";
import { useWords } from "../../i18n/messages";
import { hiddenCountAtom } from "../../lib/library/shown-atoms";
import { silentPlaceAtom } from "../../lib/photos/gallery-atoms";
import { isInDrive } from "../../lib/projects/place";
import { openedProjectAtom } from "../../lib/projects/project-atoms";
import { SilentDrive } from "../drive/SilentDrive";
import { NoneShown } from "../library/NoneShown";
import { EmptyProject } from "../projects/EmptyProject";
import { ReopenFolder } from "../projects/ReopenFolder";

/** Why there is no photo to see, and what to do about it. */
export function EmptyViewer() {
  const t = useWords();
  const last = useLastFolder();
  const silent = useAtomValue(silentPlaceAtom);
  const project = useAtomValue(openedProjectAtom);
  const isFiltered = useAtomValue(hiddenCountAtom) > 0;
  return (
    <div className="bg-surface/50 relative flex min-h-0 min-w-0 flex-1 items-center justify-center">
      {isFiltered ? (
        <NoneShown />
      ) : last ? (
        <ReopenFolder {...last} />
      ) : silent && isInDrive(silent.kept) ? (
        <SilentDrive place={silent} />
      ) : project ? (
        <EmptyProject project={project} />
      ) : (
        <EmptyState
          title={t("photos.none")}
          icon={<ImageOff className="h-16 w-16 opacity-30" />}
          actions={
            <Button
              label={t("fade.projects")}
              href="/projects"
              variant="primary"
            />
          }
        />
      )}
    </div>
  );
}
