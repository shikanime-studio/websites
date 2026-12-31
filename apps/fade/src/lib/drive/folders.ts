import type { Vfs } from "@shikanime-studio/vfs";
import { Effect } from "effect";

/** What Fade puts in the drive of a person, and how it writes there. */

type Drive = typeof Vfs.Service;

/** All that Fade puts in the drive is in this folder. */
export const Home = "Fade";
/** In there, that of the effects. */
export const PluginsFolder = "Plugins";

/** The folder of this name, which is made when it is not there. */
export const folderIn = Effect.fnUntraced(function* (
  drive: Drive,
  parent: string,
  name: string,
) {
  const find = Effect.map(drive.list(parent), (entries) =>
    entries.find((entry) => entry.kind === "folder" && entry.name === name),
  );
  const found = yield* find;
  if (found) return found.id;
  return yield* drive.makeFolder(parent, name).pipe(
    Effect.map(({ id }) => id),
    // Another device made it just now. Or it is a file.
    Effect.catchTag("NameTaken", (taken) =>
      Effect.flatMap(find, (entry) =>
        entry ? Effect.succeed(entry.id) : Effect.fail(taken),
      ),
    ),
  );
});

interface Tagged {
  readonly _tag: string;
}

/** Someone else was first. */
export const isOvertaken = ({ _tag }: Tagged): boolean =>
  _tag === "Changed" || _tag === "NameTaken" || _tag === "NotFound";

/** Whether the next file would meet this as well. */
export const stopsAll = ({ _tag }: Tagged): boolean =>
  _tag === "Denied" ||
  _tag === "Full" ||
  _tag === "StudioFull" ||
  _tag === "Unavailable";
