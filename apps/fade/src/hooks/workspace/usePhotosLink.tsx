import type { StudioHeaderLink } from "@shikanime-studio/design";
import { useAtomValue } from "@effect/atom-react";
import { useSearch } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { WorkspaceIcons } from "../../lib/icons";
import { projectIdOf } from "../../lib/projects/project-place";
import { currentPlaceAtom } from "../../lib/ui-atoms";
import { middleAtom } from "../../lib/workspace/middle-atoms";
import { addressOf, photosAddress } from "../../lib/workspace/workspaces";

/**
 * The photos of the project, greyed until one is open. In the editor that is all
 * of them, and from any other page what was shown before.
 */
export function usePhotosLink(
  /** The place that is open, in the editor. */
  place?: string,
): StudioHeaderLink {
  const t = useWords();
  const current = useAtomValue(currentPlaceAtom);
  const before = useAtomValue(middleAtom);
  const { workspace } = useSearch({ strict: false });
  const project = projectIdOf(current);
  const Icon = WorkspaceIcons.library;
  return {
    href:
      place === undefined
        ? photosAddress(project, workspace, before)
        : photosAddress(project, addressOf(place), "all"),
    label: t("panel.photos"),
    icon: <Icon aria-hidden />,
    active: place !== undefined,
    disabledMessage: current ? undefined : t("fade.openFirst"),
  };
}
