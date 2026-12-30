import { Model, OwnKey } from "@shikanime-studio/harness";
import { Effect, Schema } from "effect";
import { makeDatabase } from "../database";

/**
 * What a sign-in gave, sealed on this device. It is shut with a lock of the
 * browser, which opens it for Fade but hands itself out to nobody, Fade included.
 * So whoever reads what is stored finds nothing of use. It is not safe from a script
 * that runs in Fade itself, which can ask to open it too, nor from a program on the
 * computer that takes the browser's whole folder, where the lock is as well.
 */

const { ask, change } = makeDatabase("fade-accounts", ["locks", "sealed"]);

const Algorithm = "AES-GCM";
const Bytes = Schema.instanceOf(Uint8Array<ArrayBuffer>);
const Sealed = Schema.Struct({ start: Bytes, text: Bytes });
const readSealed = Schema.decodeUnknownEffect(Sealed);
const isLock = Schema.is(Schema.instanceOf(CryptoKey));

const Written = Schema.fromJsonString(OwnKey.Access);
const read = Schema.decodeUnknownOption(Written);
const write = Schema.encodeEffect(Written);

/** This browser stores nothing, so the access would be gone with the page. */
export class NotKept extends Schema.TaggedError<NotKept>()("NotKept", {}) {}

/** One for all, made by the first tab that needs it. */
const lock = Effect.gen(function* () {
  const isExtractable = false;
  const made = yield* Effect.tryPromise(() =>
    crypto.subtle.generateKey({ name: Algorithm, length: 256 }, isExtractable, [
      "encrypt",
      "decrypt",
    ]),
  );
  const kept = yield* change("locks", "own", (before) =>
    isLock(before) ? before : made,
  );
  return kept ?? made;
});

/** The name goes into the seal, so one can't take the place of another. */
const sealing = (name: string, start: Uint8Array<ArrayBuffer>) => ({
  ...{ name: Algorithm, iv: start },
  additionalData: new TextEncoder().encode(name),
});

/** Seals it, and gives the name to open it by. */
export const keepAccess = Effect.fnUntraced(
  function* (access: OwnKey.Access) {
    const name = crypto.randomUUID();
    const start = crypto.getRandomValues(new Uint8Array(12));
    const own = yield* lock;
    const words = new TextEncoder().encode(yield* write(access));
    const text = yield* Effect.tryPromise(() =>
      crypto.subtle.encrypt(sealing(name, start), own, words),
    );
    yield* ask("sealed", "readwrite", (store) =>
      store.put({ start, text: new Uint8Array(text) }, name),
    );
    return name;
  },
  Effect.mapError(() => new NotKept()),
);

/** Without it one has to sign in again, as when the provider refuses it. */
export const openAccess = Effect.fnUntraced(
  function* (name: string) {
    const kept = yield* ask("sealed", "readonly", (store) => store.get(name));
    const { start, text } = yield* readSealed(kept);
    const own = yield* lock;
    const words = yield* Effect.tryPromise(() =>
      crypto.subtle.decrypt(sealing(name, start), own, text),
    );
    return yield* Effect.fromOption(read(new TextDecoder().decode(words)));
  },
  Effect.mapError(
    () =>
      new Model.ModelFailed({
        ...{ reason: "refused", message: "There is no access any more" },
      }),
  ),
);

export const forgetAccess = (name: string) =>
  ask("sealed", "readwrite", (store) => store.delete(name)).pipe(
    Effect.ignore({ log: true }),
  );
