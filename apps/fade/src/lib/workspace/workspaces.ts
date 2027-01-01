import type { RenderPlugin } from "@shikanime-studio/images";
import type { Middle } from "./middle-address";
import { Option, Schema } from "effect";
import { Homes, joinedWith } from "./joined-tools";
import { askedMiddle } from "./middle-address";

/**
 * One kind of work each, in the order of work. A phone shows them one at a
 * time, and a window with room for more has all of them as panels.
 */
export const Workspaces = [
  "library",
  "frame",
  "color",
  "people",
  "retouch",
  "effects",
  "export",
] as const;
export type Workspace = (typeof Workspaces)[number];

export const isWorkspace = Schema.is(Schema.Literals(Workspaces));

/** The place that Fade comes with. Plugins can add more, see `places.ts`. */
export const OwnPlace = "edit";

/** What Edit holds, as groups of tools under each other. */
export const EditGroups = [
  "frame",
  "color",
  "people",
  "retouch",
  "effects",
] as const satisfies readonly Workspace[];
export type EditGroup = (typeof EditGroups)[number];

export const isEditGroup = Schema.is(Schema.Literals(EditGroups));

/**
 * Where an address leads, of the places there are. Each workspace is in Fade's
 * own, and so is what leads to a place that is not there now.
 */
export const placeAt = (
  address: string | undefined,
  places: readonly { readonly id: string }[],
): string =>
  !isWorkspace(address) && places.some(({ id }) => id === address)
    ? (address ?? OwnPlace)
    : OwnPlace;

/**
 * Where a project opens, the first time and every other: among all its photos,
 * with the tools beside them. Its last photo is marked there.
 */
export const firstPageOf = (project: string) =>
  ({
    to: "/project/{-$project}",
    params: { project },
    search: { photos: "all" satisfies Middle },
  }) as const;

/** What the address of a place says. Fade's own is there without. */
export const addressOf = (place: string): string | undefined =>
  place === OwnPlace ? undefined : place;

/** The end of a link that keeps to what the address says. */
export const searchOf = (address: string | undefined): string =>
  address ? `?${new URLSearchParams({ workspace: address }).toString()}` : "";

const EditorPath = "/project";

/**
 * Where a project is open, in one of its places. Without a project it is what
 * is open: a folder of a Fade that had no projects yet.
 */
export const editorAddress = (
  project: string | undefined,
  address?: string,
): string =>
  `${EditorPath}${project === undefined ? "" : `/${encodeURIComponent(project)}`}${searchOf(address)}`;

/** All photos of a project or the one opened, in a layout of its address. */
export function photosAddress(
  project: string | undefined,
  workspace: string | undefined,
  middle: Middle,
): string {
  const photos = askedMiddle(workspace, middle);
  const search = new URLSearchParams({
    ...(workspace !== undefined && { workspace }),
    ...(photos !== undefined && { photos }),
  }).toString();
  return `${editorAddress(project)}${search && `?${search}`}`;
}

/** The id of the project that a path leads to, if it does. */
export function projectIn(pathname: string): string | undefined {
  const [, root, id, ...rest] = pathname.split("/");
  if (`/${root}` !== EditorPath || !id || rest.some(Boolean)) return undefined;
  return Option.getOrUndefined(Option.liftThrowable(decodeURIComponent)(id));
}

/** Where the settings of a module are. It is an effect unless it says. */
export function workspaceOf({
  id,
  kind,
  workspace = "effects",
}: Pick<RenderPlugin, "id" | "kind" | "workspace">): Workspace {
  if (kind === "frame" || kind === "lens") return "frame";
  return joinedWith(id)?.group ?? Homes[id] ?? workspace;
}

export const modulesOf = (
  workspace: Workspace,
  plugins: readonly RenderPlugin[],
): readonly RenderPlugin[] =>
  plugins.filter((plugin) => workspaceOf(plugin) === workspace);

/** Whether a step can be worked on there. Crop is of the whole photo. */
export const hasSteps = (workspace: string | undefined): boolean =>
  workspace === OwnPlace || (isEditGroup(workspace) && workspace !== "frame");

/** Whether the tools of a group are for the photo, whatever step is chosen. */
export const isForPhoto = (group: string | undefined): boolean =>
  group === "frame" || group === "retouch";
