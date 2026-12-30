import type { RenderPlugin } from "@shikanime-studio/images";
import { Schema } from "effect";

/**
 * One kind of work each, in the order of work. A phone shows them one at a
 * time. A window with room for more has places, of which Edit holds several.
 */
export const Workspaces = [
  "library",
  "frame",
  "color",
  "effects",
  "export",
] as const;
export type Workspace = (typeof Workspaces)[number];

export const isWorkspace = Schema.is(Schema.Literals(Workspaces));

/** The places that Fade comes with. Plugins can add more, see `places.ts`. */
export const OwnPlaces = ["library", "edit", "export"] as const;
export type OwnPlace = (typeof OwnPlaces)[number];
export const isOwnPlace = Schema.is(Schema.Literals(OwnPlaces));

/** What Edit holds, as groups of tools under each other. */
export const EditGroups = [
  "frame",
  "color",
  "effects",
] as const satisfies readonly Workspace[];
export type EditGroup = (typeof EditGroups)[number];

export const isEditGroup = Schema.is(Schema.Literals(EditGroups));

/** Where the tools of a workspace are. */
export const placeOf = (workspace: Workspace | undefined): OwnPlace =>
  workspace === "library" || workspace === "export" ? workspace : "edit";

/**
 * Where an address leads, of the places there are. One that is not there now,
 * or never was, is Edit.
 */
export const placeAt = (
  address: string | undefined,
  places: readonly { readonly id: string }[],
): string =>
  !isWorkspace(address) && places.some(({ id }) => id === address)
    ? (address ?? "edit")
    : placeOf(isWorkspace(address) ? address : undefined);

/**
 * Where a project opens, the first time and every other: among all its photos,
 * to choose the one to edit. Its last photo is marked there.
 */
export const FirstPlace = "library" satisfies OwnPlace;

/** What the address of a place says. Edit is there without. */
export const addressOf = (place: string): string | undefined =>
  place === "edit" ? undefined : place;

/** The end of a link that keeps to what the address says. */
export const searchOf = (address: string | undefined): string =>
  address ? `?${new URLSearchParams({ workspace: address }).toString()}` : "";

/** Where the settings of a module are. It is an effect unless it says. */
export function workspaceOf({
  kind,
  workspace = "effects",
}: Pick<RenderPlugin, "kind" | "workspace">): Workspace {
  if (kind === "frame" || kind === "lens") return "frame";
  return workspace;
}

export const modulesOf = (
  workspace: Workspace,
  plugins: readonly RenderPlugin[],
): readonly RenderPlugin[] =>
  plugins.filter((plugin) => workspaceOf(plugin) === workspace);

/** Whether the steps of the edit are shown, to choose which one is changed. */
export const hasSteps = (workspace: string | undefined): boolean =>
  workspace === "edit" || workspace === "color" || workspace === "effects";
