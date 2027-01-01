import { homedir } from "node:os";
import { LocalKeySchema } from "@shikanime-studio/accounts-sdk/local-key";
import { Config, Effect, FileSystem, Option, Path, Schema } from "effect";

/**
 * What a sign-in gave is kept, so that a user signs in once, for every program
 * of the studio on this computer, and needs no connection after that.
 */

const KeptSchema = Schema.Struct({
  /** What the open tabs of the same person know too. */
  key: LocalKeySchema,
  /** Gets the next token for the apps online. Accounts can take it back. */
  renewal: Schema.NullOr(Schema.NonEmptyString),
});
export type Kept = typeof KeptSchema.Type;

/** Where programs keep what is theirs, as each system says it. */
const folderOf = Effect.gen(function* () {
  const { join } = yield* Path.Path;
  const base = yield* Config.String("XDG_CONFIG_HOME").pipe(
    Config.orElse(() => Config.String("APPDATA")),
    Config.withDefault(join(homedir(), ".config")),
  );
  return join(base, "shikanime-studio");
});

const KeptText = Schema.fromJsonString(KeptSchema);
const readKept = Schema.decodeUnknownOption(KeptText);
const writeKept = Schema.encodeSync(KeptText);

/** Reads the file each time, as another program may have signed in since. */
export const keyFile = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;
  const { join } = yield* Path.Path;
  const folder = yield* folderOf;
  const file = join(folder, "sign-in.json");
  /** For a computer where nothing can be kept. */
  let last: Kept | null = null;

  return {
    read: files.readFileString(file).pipe(
      Effect.map((text) => Option.getOrElse(readKept(text), () => last)),
      Effect.orElseSucceed(() => last),
    ),
    write: Effect.fnUntraced(
      function* (kept: Kept) {
        last = kept;
        yield* files.makeDirectory(folder, { recursive: true, mode: 0o700 });
        // Another program never reads half of it, and nobody else any of it.
        const draft = join(folder, `sign-in.${crypto.randomUUID()}`);
        yield* files.writeFileString(draft, writeKept(kept), { mode: 0o600 });
        yield* files.rename(draft, file);
      },
      Effect.catchTag("PlatformError", (error) =>
        Effect.logWarning("The sign-in lasts until this program stops:", error),
      ),
    ),
  };
});
