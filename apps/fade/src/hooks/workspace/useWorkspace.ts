import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { layoutAtom } from "../../lib/workspace/layout-atoms";
import {
  addressOf,
  isOwnPlace,
  isWorkspace,
  placeAt,
  searchOf,
} from "../../lib/workspace/workspaces";
import { useIsPhone } from "../useIsPhone";

/**
 * The workspace in the address, so that a refresh and the back button keep to
 * it. Without one a phone shows only the photos, and any other window has Edit.
 */
export function useWorkspace() {
  const { workspace: address } = useSearch({ from: "/" });
  const places = useAtomValue(placesAtom);
  const navigate = useNavigate();
  const isPhone = useIsPhone();

  const changeLayout = useAtomSet(layoutAtom);
  const place = placeAt(address, places);

  const go = (workspace: string | undefined) => {
    void navigate({
      to: "/",
      search: (prev: Record<string, unknown>) => ({ ...prev, workspace }),
    });
  };
  const openPlace = (next: string) => go(addressOf(next));
  /** A place of a plugin need not have the tab of the export. */
  const openExport = () => {
    const at = isOwnPlace(place) ? place : "edit";
    changeLayout({ _tag: "reveal", place: at, id: "export" });
    if (at !== place) openPlace(at);
  };
  const open = (next: Workspace | undefined) => {
    if (next === "export" && !isPhone) openExport();
    else go(next);
  };

  return {
    workspace: isWorkspace(address) ? address : undefined,
    place,
    open,
    openPlace,
  };
}

/** The settings, which lead back to this workspace. */
export function useSettingsAddress(): string {
  const { workspace } = useSearch({ from: "/" });
  return `/settings${searchOf(workspace)}`;
}
