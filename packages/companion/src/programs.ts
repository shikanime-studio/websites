import type { AssistantId, Found } from "./messages";
import { delimiter } from "node:path";
import { Config, Effect, FileSystem, Path, Struct } from "effect";
import { assistants } from "./assistants";

/** What is installed on this computer. */

/** The folders in which this computer looks for programs. */
export const searched = Config.String("PATH").pipe(Config.withDefault(""));

/** What a program may end with: nothing, or what Windows says. */
const places = Effect.gen(function* () {
  const folders = yield* searched;
  const ends = yield* Config.String("PATHEXT").pipe(Config.withDefault(""));
  return {
    folders: folders.split(delimiter).filter((folder) => folder !== ""),
    ends: ["", ...ends.split(";").filter((end) => end !== "")],
  };
});

/** Where a program is, or null when it is not installed. */
export const findProgram = Effect.fnUntraced(function* (name: string) {
  const files = yield* FileSystem.FileSystem;
  const { join } = yield* Path.Path;
  const { folders, ends } = yield* places;
  const candidates = folders.flatMap((folder) =>
    ends.toReversed().map((end) => join(folder, `${name}${end}`)),
  );
  for (const candidate of candidates) {
    const isThere = yield* files.stat(candidate).pipe(
      Effect.match({
        onFailure: () => false,
        onSuccess: ({ type }) => type === "File",
      }),
    );
    if (isThere) return candidate;
  }
  return null;
});

/** All assistants, each with whether it is here. */
export const findAll = Effect.forEach(
  Struct.keys(assistants),
  (id: AssistantId) =>
    Effect.map(findProgram(assistants[id].program), (program): Found => ({
      id,
      state: program ? "ready" : "missing",
    })),
);
