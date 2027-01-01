/** Ids that are paths, for places where a file is found by its name. */

/** The id of the folder that holds everything else. */
export const Root = "";

export function split(id: string) {
  const at = id.lastIndexOf("/");
  return { folder: id.slice(0, Math.max(0, at)), name: id.slice(at + 1) };
}

export const join = (folder: string, name: string): string =>
  folder === Root ? name : `${folder}/${name}`;
