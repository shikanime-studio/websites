import type { Platform } from "../testings/platform";
import { Buffer } from "node:buffer";
import * as Files from "@shikanime-studio/boites-sdk/files";
import { contentsOf, Vfs } from "@shikanime-studio/vfs";
import { Effect, Layer } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startPlatform } from "../testings/platform";
import { provideServer, Site, tokenOf } from "../testings/service";
import { newPerson, storeOf } from "../testings/stores";
import { answerFile } from "./file-answer";

vi.setConfig({ testTimeout: 60_000 });

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

/** A new file of someone new. */
const keep = async (name: string, bytes: Uint8Array<ArrayBuffer>) => {
  const person = await newPerson(platform);
  const file = await Effect.runPromise(
    Effect.gen(function* () {
      const vfs = yield* Vfs;
      const contents = contentsOf(new File([bytes], name));
      return yield* vfs.create({ folder: vfs.root, name, ...contents });
    }).pipe(
      Effect.provide(Files.layer({ site: Site, token: tokenOf(person) })),
      provideServer(platform),
    ),
  );
  return { person, id: file.id };
};

const get = (
  id: string,
  person: string | null,
  { range, search = "" }: { range?: string; search?: string } = {},
) =>
  answerFile(
    new Request(`${Site}/api/files/${id}${search}`, {
      headers: range === undefined ? {} : { range },
    }),
    id,
    {
      store: storeOf(platform),
      callerOf: () =>
        Effect.succeed(person === null ? null : { app: "boites", person }),
      telemetry: Layer.empty,
    },
  );

const bytes = fc.uint8Array({ minLength: 1, maxLength: 2000 });

it("gives any file whole, or the part that is asked for", async () => {
  await fc.assert(
    fc.asyncProperty(bytes, fc.nat(), fc.nat(), async (given, one, other) => {
      const own = Uint8Array.from(given);
      const { person, id } = await keep("a.bin", own);
      const whole = await get(id, person);
      expect(whole.status).toBe(200);
      expect(Buffer.from(await whole.arrayBuffer())).toEqual(Buffer.from(own));

      const [first, last] = [one % own.length, other % own.length].toSorted(
        (a, b) => a - b,
      );
      const part = await get(id, person, { range: `bytes=${first}-${last}` });
      expect(part.status).toBe(206);
      expect(Buffer.from(await part.arrayBuffer())).toEqual(
        Buffer.from(own.slice(first, (last ?? 0) + 1)),
      );
      const past = await get(id, person, { range: `bytes=${own.length}-` });
      expect(past.status).toBe(416);
    }),
    { numRuns: 15 },
  );
});

it("refuses everyone else, and lets no file run as a page", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom("a.html", "a.svg", "a.js", "a.xhtml", "a.jpg"),
      async (name) => {
        const { person, id } = await keep(name, new Uint8Array([60]));
        expect((await get(id, null)).status).toBe(403);
        const other = await newPerson(platform);
        expect((await get(id, other)).status).toBe(404);
        const nobody = await newPerson(platform, "none");
        expect((await get(id, nobody)).status).toBe(403);
        for (const search of ["", "?preview"]) {
          const { headers } = await get(id, person, { search });
          const type = headers.get("content-type") ?? "";
          const isSaved = headers
            .get("content-disposition")
            ?.startsWith("attachment");
          const isKept = headers
            .get("content-security-policy")
            ?.endsWith("sandbox");
          const mayRun = /html|svg|script|xml/.test(type);
          expect(isSaved || isKept || !mayRun).toBe(true);
          expect(headers.get("x-content-type-options")).toBe("nosniff");
          expect(headers.get("cache-control")).toContain("no-store");
        }
      },
    ),
    { numRuns: 10 },
  );
});
