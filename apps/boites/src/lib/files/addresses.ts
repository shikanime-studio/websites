import type { Whereabouts } from "@shikanime-studio/foundation/pointing";
import type { PreviewFile } from "@shikanime-studio/preview";
import type { Found } from "../search/names";
import type { ShownFile } from "./folder";
import { page } from "@shikanime-studio/foundation/pointing";
import { isWaiting } from "@shikanime-studio/vfs";

/** Whether a file or folder waits on this device, and Boites has it not. */
export const isOnlyHere = ({
  id,
  there = id,
}: Pick<ShownFile, "id" | "there">): boolean => isWaiting(there);

/** Where the browser itself asks for the contents of a file. */
export const fileAddress = ({
  id,
  there = id,
}: Pick<ShownFile, "id" | "there">) =>
  `/api/files/${encodeURIComponent(there)}`;

/** The page of a folder, found by the ids on the way to it. */
export const folderAddress = (way: readonly string[]): string =>
  way.length === 0 ? "/" : `/folders/${way.join("/")}`;

/** Where something that was found is shown: a file, over its folder. */
export const foundAddress = ({ entry, path }: Found): string => {
  const way = path.map(({ id }) => id);
  return entry.kind === "folder"
    ? folderAddress([...way, entry.id])
    : `${folderAddress(way)}?${new URLSearchParams({ open: entry.id })}`;
};

/** The ids in an address, from the top down. */
export const wayOf = (path: string): string[] =>
  path.split("/").filter((id) => id !== "");

/** A file as the previews want it, from this device when it has it. */
export function previewOf(file: ShownFile, held?: File): PreviewFile {
  const { name, size, revision } = file;
  if (isOnlyHere(file)) return { name, size, source: held ?? new Blob() };
  const address = fileAddress(file);
  return {
    name,
    size,
    // Another address for other contents, or the old picture stays.
    source: held ?? `${address}?preview&revision=${revision}`,
    downloadUrl: address,
  };
}

/** Marks a file on the page by what Boites calls it, for the search to point at. */
export const EntryAttribute = "data-entry";

/** Where on the page something is: itself, or the folder that leads to it. */
export const whereabouts = ({ entry, path }: Found): Whereabouts => {
  const way = path.map(({ id }) => id);
  return [
    entry.kind === "folder"
      ? page(folderAddress([...way, entry.id]))
      : { by: EntryAttribute, id: entry.id },
    ...way.map((_, at) => page(folderAddress(way.slice(0, way.length - at)))),
    page("/"),
  ];
};
