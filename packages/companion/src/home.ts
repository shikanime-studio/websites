import { homedir } from "node:os";
import { Config, Effect, FileSystem, Path } from "effect";

/**
 * A folder of the companion for what has to outlast it: the sign-in of an
 * assistant, away from what is for code, or photos that no page has yet.
 */
export const homeOf = Effect.fnUntraced(function* (name: string) {
  const files = yield* FileSystem.FileSystem;
  const { join } = yield* Path.Path;
  const base = yield* Config.String("XDG_CONFIG_HOME").pipe(
    Config.orElse(() => Config.String("APPDATA")),
    Config.withDefault(join(homedir(), ".config")),
  );
  const home = join(base, "studio-companion", name);
  yield* files.makeDirectory(home, { recursive: true, mode: 0o700 });
  return home;
});
