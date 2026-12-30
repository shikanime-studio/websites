/** The files that were dropped on a page, with those in dropped folders. */

/** What systems leave in folders for themselves. */
const leftBehind = /^(?:\.DS_Store|Thumbs\.db|desktop\.ini|\._.*)$/i;

const isFile = (entry: FileSystemEntry): entry is FileSystemFileEntry =>
  entry.isFile;
const isFolder = (entry: FileSystemEntry): entry is FileSystemDirectoryEntry =>
  entry.isDirectory;

const fileOf = (entry: FileSystemFileEntry) =>
  new Promise<File>((resolve, reject) => {
    entry.file(resolve, reject);
  });

/** A browser gives what is in a folder a few at a time, and then none. */
async function entriesIn(
  folder: FileSystemDirectoryEntry,
): Promise<FileSystemEntry[]> {
  const reader = folder.createReader();
  const found: FileSystemEntry[] = [];
  for (;;) {
    const some = await new Promise<FileSystemEntry[]>((resolve, reject) => {
      reader.readEntries(resolve, reject);
    });
    if (some.length === 0) break;
    found.push(...some);
  }
  return found.sort((a, b) => a.name.localeCompare(b.name));
}

/** The files in an entry, up to `most` of them, in the order of their names. */
export async function filesIn(
  entry: FileSystemEntry,
  most: number,
): Promise<File[]> {
  if (most <= 0) return [];
  if (isFile(entry)) {
    return leftBehind.test(entry.name) ? [] : [await fileOf(entry)];
  }
  if (!isFolder(entry)) return [];
  const files: File[] = [];
  for (const one of await entriesIn(entry)) {
    files.push(...(await filesIn(one, most - files.length)));
  }
  return files;
}

/**
 * The files of a drop. It has to be asked during the event: the browser takes
 * them back once that is over.
 */
export function droppedFiles(
  { items, files }: DataTransfer,
  most: number,
): Promise<File[]> {
  const entries = Array.from(items, (item) => item.webkitGetAsEntry());
  const plain = [...files];
  return (async () => {
    if (entries.every((entry) => entry === null)) return plain;
    const found: File[] = [];
    for (const entry of entries) {
      if (entry) found.push(...(await filesIn(entry, most - found.length)));
    }
    return found;
  })();
}
