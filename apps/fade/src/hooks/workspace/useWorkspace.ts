import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomValue } from "@effect/atom-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import {
  addressOf,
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

  const go = (
    change:
      | { readonly modal: "export" }
      | { readonly workspace: string | undefined },
  ) => {
    void navigate({
      to: "/",
      search: (prev: Record<string, unknown>) => ({ ...prev, ...change }),
    });
  };
  // Where there is a button for it, the photo stays as it is behind it.
  const open = (next: Workspace | undefined) =>
    go(next === "export" && !isPhone ? { modal: next } : { workspace: next });
  const openPlace = (next: string) => go({ workspace: addressOf(next) });

  return {
    workspace: isWorkspace(address) ? address : undefined,
    place: placeAt(address, places),
    open,
    openPlace,
  };
}

/** The settings, which lead back to this workspace. */
export function useSettingsAddress(): string {
  const { workspace } = useSearch({ from: "/" });
  return `/settings${searchOf(workspace)}`;
}
