import type { Findings } from "./shoot";
import { Effect, Schema } from "effect";
import { makeDatabase } from "../database";
import { FindingsSchema } from "./shoot";

/** Keeps what was found in photos, so that none is looked at twice. */

const { ask } = makeDatabase("fade-shoot", ["findings"]);

const isKept = typeof indexedDB !== "undefined";

/** Goes up when photos are looked at in another way. */
const Version = 1;

const KeptSchema = Schema.Struct({
  version: Schema.Literal(Version),
  findings: FindingsSchema,
});
const decode = Schema.decodeUnknownOption(KeptSchema);

/** What was found in a photo, if someone looked. */
export const loadFindings = (key: string) =>
  isKept
    ? ask("findings", "readonly", (store) => store.get(key)).pipe(
        Effect.map(decode),
        Effect.map((kept) =>
          kept._tag === "Some" ? kept.value.findings : null,
        ),
      )
    : Effect.succeed(null);

export const saveFindings = (key: string, findings: Findings) =>
  isKept
    ? ask("findings", "readwrite", (store) =>
        store.put({ version: Version, findings }, key),
      )
    : Effect.void;
