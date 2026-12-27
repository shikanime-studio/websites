import { useAtomValue } from "@effect/atom-react";
import { StudioPath } from "@shikanime-studio/design";
import { useWords } from "../i18n/messages";
import { openedProjectAtom } from "../lib/projects/project-atoms";
import { openPlaceAtom, waitingFolderAtom } from "../lib/ui-atoms";

/** From the projects to the open one, and to a page next to its photos. */
export function FadePath({
  back = "/",
  current,
}: {
  /** The address of the photos, as they were left. */
  back?: string;
  current?: string;
}) {
  const t = useWords();
  const project = useAtomValue(openedProjectAtom);
  const place = useAtomValue(openPlaceAtom);
  const waiting = useAtomValue(waitingFolderAtom);
  const open = (project ?? place ?? waiting)?.name;
  const projects = { href: "/projects", label: t("fade.projects") };
  return (
    <StudioPath
      current={current ?? open}
      levels={
        current !== undefined && open !== undefined
          ? [projects, { href: back, label: open }]
          : [projects]
      }
    />
  );
}
