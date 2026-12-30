import { homedir } from "node:os";
import process from "node:process";
import { Effect, FileSystem, Path } from "effect";
import { makeCode, readCode } from "./pairing";

/** The pairing code is kept, so that a user enters it once. */

const folderOf = Effect.map(Path.Path, ({ join }) => {
  const { XDG_CONFIG_HOME, APPDATA } = process.env;
  const base = XDG_CONFIG_HOME || APPDATA || join(homedir(), ".config");
  return join(base, "studio-mcp");
});

export const loadCode = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;
  const { join } = yield* Path.Path;
  const folder = yield* folderOf;
  const file = join(folder, "code");
  const read = files.readFileString(file).pipe(
    Effect.map(readCode),
    Effect.orElseSucceed(() => null),
  );

  const kept = yield* read;
  if (kept) return kept;
  const code = yield* makeCode;
  yield* files.makeDirectory(folder, { recursive: true, mode: 0o700 });
  yield* files.writeFileString(file, code, { mode: 0o600 });
  // Two that start at once go by what was written last.
  return (yield* read) ?? code;
}).pipe(
  Effect.catch((error) =>
    Effect.andThen(
      Effect.logWarning("The code lasts until this program stops:", error),
      makeCode,
    ),
  ),
);
