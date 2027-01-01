import { RegistryContext, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { use, useEffect, useLayoutEffect } from "react";
import { currentDeskAtom, desksAtom } from "../../lib/desks/desk-atoms";
import { openedProjectAtom } from "../../lib/projects/project-atoms";

/**
 * The workspace in the address, so that a refresh, the back button and another
 * window each keep to their own. An address without one, or from another device,
 * leads to where its project was open last.
 */
export function useDeskInAddress() {
  const project = useAtomValue(openedProjectAtom)?.id;
  const { desk, workspace, photos, photo, only } = useSearch({
    from: "/project/{-$project}",
  });
  const registry = use(RegistryContext);
  const change = useAtomSet(desksAtom);
  const navigate = useNavigate();

  // Before it is painted, or the tiles of the one before would be seen.
  useLayoutEffect(() => {
    if (project === undefined) return change({ _tag: "leave" });
    change({ _tag: "enter", project, asked: desk });
    const entered = registry.get(currentDeskAtom)?.id;
    if (entered === desk) return;
    void navigate({
      to: ".",
      search: (prev: Record<string, unknown>) => ({ ...prev, desk: entered }),
      ...{ replace: true, resetScroll: false, state: true },
    });
  }, [change, desk, navigate, project, registry]);

  useEffect(() => {
    if (desk === undefined) return;
    const at = { workspace, photos, photo, only };
    change({ _tag: "follow", id: desk, at });
  }, [change, desk, only, photo, photos, workspace]);
}
