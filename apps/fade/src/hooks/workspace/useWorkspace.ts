import type { Middle } from "../../lib/workspace/middle-address";
import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomValue } from "@effect/atom-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { askedMiddle, middleAt } from "../../lib/workspace/middle-address";
import {
  addressOf,
  isWorkspace,
  placeAt,
  searchOf,
} from "../../lib/workspace/workspaces";
import { useIsPhone } from "../useIsPhone";

/**
 * What the address says of the page, so that a refresh and the back button keep
 * to it: the workspace, and whether the middle has all photos or one. Without a
 * workspace a phone shows only the photos. Any other window has all of them.
 */
export function useWorkspace() {
  const { workspace: address, photos } = useSearch({
    from: "/project/{-$project}",
  });
  const places = useAtomValue(placesAtom);
  const navigate = useNavigate();
  const isPhone = useIsPhone();
  const place = placeAt(address, places);
  const middle = middleAt(address, photos);

  const go = (
    workspace: string | undefined,
    next: Middle,
    details?: "open",
  ) => {
    void navigate({
      to: ".",
      search: (prev: Record<string, unknown>) => ({
        ...prev,
        ...{ workspace, details, photos: askedMiddle(workspace, next) },
      }),
    });
  };
  /** Another place, around the same photos. */
  const openPlace = (next: string) => go(addressOf(next), middle);
  /** A phone has the tools under one photo, but for those of all of them. */
  const open = (next: Workspace | undefined) => {
    if (!isPhone) return go(next, middle);
    return next === "library" ? go(next, "all", "open") : go(next, "one");
  };
  const show = (next: Middle) =>
    // A phone goes back to where one came from, with no tools open.
    go(next === "all" ? addressOf(place) : address, next);

  return {
    workspace: isWorkspace(address) ? address : undefined,
    ...{ place, middle, open, openPlace, show },
  };
}

/**
 * The end of a link to a page that leads back to this workspace. Any page may
 * ask, as the pages around the editor keep the workspace in their address too.
 */
export function useWorkspaceSearch(): string {
  const { workspace } = useSearch({ strict: false });
  return searchOf(workspace);
}
