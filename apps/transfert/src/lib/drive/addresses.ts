import type { PreviewFile } from "@shikanime-studio/preview";
import type { Entry } from "@shikanime-studio/vfs";
import type { ShownFile } from "./drive-atoms";
import { isWaiting } from "@shikanime-studio/vfs";

/** Whether a file or folder waits on this device, and the drive has it not. */
export const isOnlyHere = ({
  id,
  there = id,
}: Pick<ShownFile, "id" | "there">): boolean => isWaiting(there);

/** Where the contents of a file are, below the address of its drive. */
export const fileAddress = (
  files: string,
  { id, there = id }: Pick<ShownFile, "id" | "there">,
) => `${files}/entries/${there}/file`;

/** The page of a folder, found by the ids on the way to it. */
export const folderAddress = (address: string, way: readonly string[]) =>
  [address, ...way].join("/");

/** A file as the previews want it, from this device when it has it. */
export function previewOf(
  files: string,
  file: ShownFile,
  held?: File,
): PreviewFile {
  const address = fileAddress(files, file);
  const { name, size } = file;
  if (isOnlyHere(file)) return { name, size, source: held ?? new Blob() };
  return {
    name,
    size,
    // Another address for other contents, or the old picture stays.
    source: held ?? `${address}?preview&revision=${file.revision}`,
    downloadUrl: address,
  };
}

/** The pages above a folder and its own, from someone's own files down. */
export const levelsOf = (
  own: { readonly href: string; readonly label: string },
  { address, title }: { address: string; title: string | null },
  path: readonly Pick<Entry, "id" | "name">[],
) => [
  own,
  ...(title === null ? [] : [{ href: address, label: title }]),
  ...path.map(({ name }, index) => ({
    href: folderAddress(
      address,
      path.slice(0, index + 1).map(({ id }) => id),
    ),
    label: name,
  })),
];
