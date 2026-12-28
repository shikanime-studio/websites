import type { PreviewFile } from "@shikanime-studio/preview";
import type { Entry, FileEntry } from "@shikanime-studio/vfs";

/** Where the contents of a file are, below the address of its drive. */
export const fileAddress = (files: string, { id }: Pick<Entry, "id">) =>
  `${files}/entries/${id}/file`;

/** The page of a folder, found by the ids on the way to it. */
export const folderAddress = (address: string, way: readonly string[]) =>
  [address, ...way].join("/");

/** A file as the previews want it. */
export function previewOf(files: string, file: FileEntry): PreviewFile {
  const address = fileAddress(files, file);
  return {
    name: file.name,
    size: file.size,
    // Another address for other contents, or the old picture stays.
    source: `${address}?preview&revision=${file.revision}`,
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
