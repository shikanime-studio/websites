import type { Vfs } from "@shikanime-studio/vfs";
import type { NewPhoto } from "../lib/projects/projects";
import type { DrawSmall } from "../lib/ratings/write-files";
import { Effect } from "effect";
import { scanPlace } from "../lib/photos/fs";
import { makeProjectPlace } from "../lib/projects/project-place";
import { addPhotos, createProject, sourceOf } from "../lib/projects/projects";
import { memoryPlace } from "./place";

/** Photos whose files are written, and read again. */

const { runPromise } = Effect;
const stamp = { id: () => crypto.randomUUID(), now: () => 1 };

/** A JPEG as short as can be: a picture, and no notes at all. */
export const jpeg = (picture: readonly number[]) =>
  new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2, ...picture, 0xff, 0xd9]);

/** What the engine would draw of any photo. */
export const draw: DrawSmall = () =>
  Effect.promise(async () => {
    const canvas = new OffscreenCanvas(3, 2);
    canvas.getContext("2d")!.fillRect(0, 0, 3, 2);
    return canvas.convertToBlob();
  });

/** A project of one folder with these files, all alike, in memory. */
export async function projectWith(
  names: readonly string[],
  picture: readonly number[],
  around: (files: typeof Vfs.Service) => typeof Vfs.Service = (files) => files,
) {
  const { vfs: files } = await memoryPlace(
    names.map((name) => [name, jpeg(picture)] as const),
  );
  // Only the name of a real folder: the files are in memory.
  const folder = await navigator.storage.getDirectory();
  const source = sourceOf("s", "s", folder);
  const entries = await runPromise(files.list(files.root));
  const photos = entries.map(({ id, name }): NewPhoto => ({
    ...{ file: id, fileName: name, size: 1 },
  }));
  const project = addPhotos(
    createProject("p", stamp),
    ...([source, photos, stamp] as const),
  );
  const place = makeProjectPlace(project, new Map([["s", around(files)]]));
  const look = () => runPromise(scanPlace(place.vfs, place));
  const contents = async () => {
    const all = new Map<string, readonly number[]>();
    for (const { id, name } of await runPromise(files.list(files.root))) {
      const file = await runPromise(files.file(id));
      all.set(name, [...(await file.bytes())]);
    }
    return all;
  };
  return { place, look, contents };
}
