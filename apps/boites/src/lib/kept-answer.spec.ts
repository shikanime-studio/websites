import type { KeptFile } from "@shikanime-studio/boites-sdk/boxes";
import type { Platform } from "../testings/platform";
import { Buffer } from "node:buffer";
import { keptUrl } from "@shikanime-studio/boites-sdk/boxes";
import * as Files from "@shikanime-studio/boites-sdk/files";
import { Vfs } from "@shikanime-studio/vfs";
import { Effect, Layer } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startPlatform } from "../testings/platform";
import {
  apiOf,
  provideServer,
  Secret,
  Site,
  textFile,
  tokenOf,
} from "../testings/service";
import { newPerson, storeOf } from "../testings/stores";
import { answerKept } from "./kept-answer";

vi.setConfig({ testTimeout: 60_000 });

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const run = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(effect.pipe(provideServer(platform)));

/** A file that Fade keeps for Transfert, and one that nobody keeps. */
const keepFor = (text: string) =>
  run(
    Effect.gen(function* () {
      const person = yield* Effect.promise(() => newPerson(platform));
      const api = yield* apiOf(person);
      const { id: box } = yield* api.box({ box: "drive" });
      const [kept, other] = yield* Effect.gen(function* () {
        const vfs = yield* Vfs;
        const kept = yield* textFile(vfs, "kept", text);
        const other = yield* textFile(vfs, "other", text);
        yield* vfs.remove(kept.id);
        return [kept.revision, other.revision] as const;
      }).pipe(
        Effect.provide(Files.layer({ site: Site, token: tokenOf(person) })),
      );
      const id = crypto.randomUUID();
      const what = { box, id, revisions: [kept], reader: "transfert" };
      yield* api.keep(what);
      const reader = yield* apiOf("", "transfert");
      const { token } = yield* reader.showKept({ box, id });
      return { token, kept, other, letGo: reader.letGo({ box, id }) };
    }),
  );

const get = (
  pass: string,
  file: KeptFile,
  headers: Record<string, string> = {},
) =>
  answerKept(
    new Request(keptUrl(Site, pass, file), { headers }),
    { pass, revision: file.revision },
    { store: storeOf(platform), secret: Secret, telemetry: Layer.empty },
  );

it("gives what is kept to whoever has its pass, until it is let go", () =>
  fc.assert(
    fc.asyncProperty(
      ...([
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.string({ unit: "grapheme", minLength: 1, maxLength: 20 }),
        fc.nat(),
        fc.constantFrom("save", "show"),
      ] as const),
      async (text, name, at, use) => {
        const { token, kept, other, letGo } = await keepFor(text);
        const bytes = Buffer.from(text);
        const file = { revision: kept, name, use };

        const whole = await get(token, file);
        expect(whole.status).toBe(200);
        expect(Buffer.from(await whole.arrayBuffer())).toEqual(bytes);

        const from = at % bytes.length;
        const range = `bytes=${String(from)}-`;
        const part = await get(token, file, { range });
        expect(part.status).toBe(206);
        expect(Buffer.from(await part.arrayBuffer())).toEqual(
          bytes.subarray(from),
        );

        const wrong = await get(token, { ...file, revision: other });
        expect(wrong.status).toBe(404);
        expect((await get(`${token}0`, file)).status).toBe(403);

        await run(letGo);
        expect((await get(token, file)).status).toBe(404);
      },
    ),
    { numRuns: 15 },
  ));

it("may be read by the page that was sent there", async () => {
  const { token, kept } = await keepFor("a");
  const file = { revision: kept, name: "a.html", use: "show" } as const;
  await fc.assert(
    fc.asyncProperty(
      fc.option(fc.constantFrom("null", "https://transfert.test")),
      async (origin) => {
        const { headers } = await get(token, file, origin ? { origin } : {});
        expect(headers.get("access-control-allow-origin")).toBe(origin);
        // It is shown as text, whoever wrote it.
        expect(headers.get("content-type")).toContain("text/plain");
      },
    ),
  );
});
