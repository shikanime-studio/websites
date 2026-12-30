import type { FileEntry } from "@shikanime-studio/vfs";
import type { Schema } from "../../schema";
import type { Platform } from "./drive-fixture";
import type { DriveUser } from "./drive-owner";
import type { DriveServerOptions } from "./drive-server";
import { Buffer } from "node:buffer";
import { contentsOf, StudioFull, Vfs } from "@shikanime-studio/vfs";
import { layerDrive, NotConnected } from "@shikanime-studio/vfs/drive";
import { describeLaws } from "@shikanime-studio/vfs/laws-fixture";
import { PartSize } from "@shikanime-studio/vfs/server";
import { drizzle } from "drizzle-orm/d1";
import { Effect, Stream } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  emailOf,
  plenty,
  newPerson as somebody,
  startPlatform,
} from "./drive-fixture";
import { TransfertDriveApi } from "./drive-link";
import { ownersIn } from "./drive-owner";
import { driveHttp } from "./drive-server";

// Each request goes to a real database, and the laws make hundreds.
vi.setConfig({ testTimeout: 120_000 });

/**
 * The whole drive, from the client that Fade uses to a database and a bucket
 * that are Cloudflare's own, run here. Only the network and the sign-in are
 * made up: who asks is said by a header.
 */

type ValueOf<T> = T extends fc.Arbitrary<infer Value> ? Value : never;

const Site = "https://transfert.test";
const Fade = "https://fade.test";
const Day = 24 * 60 * 60 * 1000;

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterEach(() => vi.useRealTimers());
afterAll(() => platform.dispose());

const newPerson = () => somebody(platform);

function ask(
  request: Request,
  options: Partial<DriveServerOptions> = {},
): Promise<Response> {
  const id = request.headers.get("x-person");
  const user: DriveUser | null = id
    ? { id, email: emailOf(id), emailVerified: true }
    : null;
  return driveHttp(request, {
    db: drizzle<Schema>(platform.env.DB),
    bucket: platform.env.BUCKET,
    whoIs: () => Promise.resolve(user),
    owners: ownersIn(user?.email ?? ""),
    origins: [Site, Fade],
    projectsOf: () => Effect.fail(new NotConnected()),
    ...plenty,
    ...options,
  });
}

/** The drive of this person, as Fade sees it. */
const driveOf = (id: string, options?: Partial<DriveServerOptions>) =>
  Effect.gen(function* () {
    const fetchHere: typeof fetch = (input, init) => {
      const request = new Request(input, init);
      request.headers.set("x-person", id);
      request.headers.set("origin", Fade);
      return ask(request, options);
    };
    return yield* Effect.provide(Vfs, layerDrive({ url: Site })).pipe(
      Effect.provideService(FetchHttpClient.Fetch, fetchHere),
    );
  });

const bytesOf = (vfs: typeof Vfs.Service, id: string) =>
  Effect.flatMap(vfs.file(id), (file) => Effect.promise(() => file.bytes()));
const objects = async () =>
  (await platform.env.BUCKET.list({ prefix: "drive/" })).objects.map(
    ({ key }) => key,
  );

describeLaws(
  "the studio's drive",
  Effect.flatMap(Effect.promise(newPerson), (id) => driveOf(id)),
  { numRuns: 15 },
);

describe("whose drive it is", () => {
  it("answers about someone else's file as if there were none", async () => {
    const [mine, theirs] = [await newPerson(), await newPerson()];
    await Effect.runPromise(
      Effect.gen(function* () {
        const [me, other] = [yield* driveOf(mine), yield* driveOf(theirs)];
        const folder = yield* me.makeFolder(me.root, "Photos");
        const file = yield* me.create({
          folder: folder.id,
          name: "a.RAF",
          ...contentsOf(new Blob(["private"])),
        });
        const some = contentsOf(new Blob(["x"]));
        const { id } = file;
        const attempts: Effect.Effect<unknown, unknown>[] = [
          other.stat(id),
          other.stat(folder.id),
          other.list(folder.id),
          other.file(id),
          Stream.runCollect(other.read(id)),
          other.replace(id, some),
          other.replace(id, { ...some, over: file.revision }),
          other.remove(id),
          other.remove(folder.id),
          other.create({ folder: folder.id, name: "b", ...some }),
          other.makeFolder(folder.id, "b"),
        ];
        for (const attempt of attempts) {
          const error = yield* Effect.flip(attempt);
          expect(error).toMatchObject({ _tag: "NotFound" });
        }
        expect(yield* other.list(other.root)).toEqual([]);
        expect(yield* me.list(folder.id)).toEqual([file]);
        const held = yield* bytesOf(me, id);
        expect(new TextDecoder().decode(held)).toBe("private");
      }),
    );
  });

  it("hands a file to the browser of its owner, whole or in part", async () => {
    const [mine, theirs] = [await newPerson(), await newPerson()];
    const page = "<script>alert(1)</script>";
    const { id } = await Effect.runPromise(
      Effect.flatMap(driveOf(mine), (vfs) =>
        vfs.create({
          folder: vfs.root,
          name: "é.html",
          ...contentsOf(new Blob([page])),
        }),
      ),
    );
    const get = (person: string, query = "", range?: string) =>
      ask(
        new Request(`${Site}/api/drive/entries/${id}/file${query}`, {
          headers: { "x-person": person, ...(range && { range }) },
        }),
      );
    const all = await get(mine);
    expect(all.headers.get("content-disposition")).toContain("attachment");
    expect(all.headers.get("cache-control")).toBe("private, no-store");
    expect(await all.text()).toBe(page);
    // A page is shown as text, and nothing in it runs.
    const shown = await get(mine, "?preview");
    expect(shown.headers.get("content-type")).toContain("text/plain");
    expect(shown.headers.get("content-security-policy")).toContain("sandbox");
    const part = await get(mine, "", "bytes=1-6");
    expect([part.status, await part.text()]).toEqual([206, "script"]);
    expect((await get(mine, "", "bytes=999-")).status).toBe(416);
    for (const query of ["", "?preview"]) {
      expect((await get(theirs, query)).status).toBe(404);
    }
  });

  it("lets nobody touch an upload of someone else", async () => {
    const [mine, theirs] = [await newPerson(), await newPerson()];
    const send = (
      person: string,
      method: string,
      path: string,
      body?: BodyInit,
    ) =>
      ask(
        new Request(`${Site}/api/drive${path}`, {
          method,
          ...(body !== undefined && { body }),
          headers: {
            "x-person": person,
            "content-type":
              typeof body === "string"
                ? "application/json"
                : "application/octet-stream",
          },
        }),
      );
    const what = { kind: "create", folder: "root", name: "a", size: 1 };
    const begun = await send(mine, "POST", "/uploads", JSON.stringify(what));
    const { upload } = (await begun.json()) as { upload: string };
    const byte = Uint8Array.of(7);

    const statuses = [
      (await send(theirs, "PUT", `/uploads/${upload}/0`, byte)).status,
      (await send(theirs, "POST", `/uploads/${upload}`)).status,
    ];
    expect(statuses).toEqual([404, 404]);
    await send(theirs, "DELETE", `/uploads/${upload}`);

    await send(mine, "PUT", `/uploads/${upload}/0`, byte);
    const finished = await send(mine, "POST", `/uploads/${upload}`);
    expect(finished.status).toBe(200);
    // Again, as when the answer was lost on its way.
    const again = await send(mine, "POST", `/uploads/${upload}`);
    expect(await again.json()).toEqual(await finished.json());
  });

  /**
   * All that can be asked, read from the API itself: what is added to it is
   * covered from then on. Only the files for the browser are not part of it.
   */
  const questions = [
    ...Object.values(TransfertDriveApi.groups).flatMap(({ endpoints }) =>
      Object.values(endpoints).map(({ method, path }) => ({ method, path })),
    ),
    { method: "GET", path: "/api/drive/entries/:id/file" },
    { method: "GET", path: "/api/drive/entries/:id/file?preview" },
  ];
  const ids = fc.stringMatching(/^[a-z0-9-]{1,36}$/);
  /** Any question with any words in it, sensible or not. */
  const asked = fc.record({
    question: fc.constantFrom(...questions),
    id: fc.oneof(fc.constant("root"), ids),
    part: fc.nat({ max: 9 }).map(String),
    body: fc.oneof(
      fc.json(),
      fc.string(),
      fc.constant('{"kind":"create","folder":"root","name":"a","size":1}'),
      fc.constant('{"files":["x"]}'),
      fc.constant('{"name":"a"}'),
    ),
    type: fc.constantFrom("application/json", "application/octet-stream"),
  });
  const toRequest = (
    { question, id, part, body, type }: ValueOf<typeof asked>,
    headers: Record<string, string>,
  ) => {
    const { method, path } = question;
    const url = Site + path.replace(":id", id).replace(":part", part);
    return new Request(url, {
      method,
      ...(["POST", "PUT"].includes(method) && { body }),
      headers: { "content-type": type, ...headers },
    });
  };

  it("gives nothing to who has no drive, whatever they ask", async () => {
    const id = await newPerson();
    const strangers = fc.oneof(
      fc.constant({ headers: {}, owners: emailOf(id) }),
      fc.record({
        headers: fc.constant({ "x-person": id }),
        owners: fc.oneof(
          fc.constantFrom("", ","),
          fc.array(fc.emailAddress()).map((all) => all.join(",")),
        ),
      }),
    );
    await fc.assert(
      fc.asyncProperty(asked, strangers, async (what, { headers, owners }) => {
        const answer = await ask(toRequest(what, headers), {
          owners: ownersIn(owners),
        });
        expect(answer.status).toBe(403);
        expect(await answer.text()).not.toContain(id);
      }),
      { numRuns: 300 },
    );
  });

  it("turns away the pages of other sites, whatever they ask", async () => {
    const id = await newPerson();
    /** Sites that look like Fade, and any other. */
    const others = fc
      .oneof(
        fc.webUrl().map((url) => new URL(url).origin),
        ids.map((word) => `${Fade}.${word}.test`),
        ids.map((word) => `https://${word}.fade.test`),
        fc
          .integer({ min: 1, max: 65_535 })
          .map((port) => `${Fade}:${String(port)}`),
        fc.constantFrom("null", Fade.replace("https", "http"), `${Fade}/`),
      )
      .filter((origin) => origin !== Fade && origin !== Site);
    await fc.assert(
      fc.asyncProperty(asked, others, async (what, origin) => {
        const request = toRequest(what, { "x-person": id, origin });
        for (const each of [
          request,
          new Request(request.url, { method: "OPTIONS", headers: { origin } }),
        ]) {
          const answer = await ask(each);
          expect(answer.status).toBe(403);
          expect(answer.headers.has("access-control-allow-origin")).toBe(false);
        }
      }),
    );
  });

  it("answers the pages of Fade, whatever they ask", async () => {
    const id = await newPerson();
    await fc.assert(
      fc.asyncProperty(asked, async (what) => {
        const request = toRequest(what, { "x-person": id, origin: Fade });
        const allowed = await ask(
          new Request(request.url, {
            method: "OPTIONS",
            headers: { origin: Fade },
          }),
        );
        expect(allowed.status).toBe(204);
        expect(
          allowed.headers.get("access-control-allow-methods")?.split(", "),
        ).toContain(request.method);
        const answer = await ask(request);
        expect(answer.status).not.toBe(403);
        expect(answer.status).toBeLessThan(500);
        expect(answer.headers.get("access-control-allow-origin")).toBe(Fade);
      }),
    );
  });
});

describe("links to files", () => {
  const link = (
    person: string,
    files: readonly string[],
    options?: Partial<DriveServerOptions>,
  ) =>
    ask(
      new Request(`${Site}/api/drive/links`, {
        method: "POST",
        body: JSON.stringify({ files }),
        headers: { "x-person": person, "content-type": "application/json" },
      }),
      options,
    );
  const add = (person: string, contents: readonly BlobPart[]) =>
    Effect.runPromise(
      Effect.flatMap(driveOf(person), (vfs) =>
        Effect.forEach(contents, (part, index) =>
          vfs.create({
            folder: vfs.root,
            name: `${String(index)}.txt`,
            ...contentsOf(new Blob([part])),
          }),
        ),
      ),
    );
  /** What is behind a link, by name. */
  const behind = async (url: string) => {
    const { results } = await platform.env.DB.prepare(
      "select filename, object_key as key from transfer_file where transfer_id = ? order by position",
    )
      .bind(url.slice("/t/".length))
      .all<{ filename: string; key: string }>();
    return Promise.all(
      results.map(async ({ filename, key }) => {
        const object = await platform.env.BUCKET.get(key);
        return [filename, await object?.text()];
      }),
    );
  };
  const rowsOf = (person: string) =>
    platform.env.DB.prepare(
      "select count(*) as count from transfer where user_id = ?",
    )
      .bind(person)
      .first("count");

  it("holds copies, which outlive the files", async () => {
    const person = await newPerson();
    // As many as a link takes, which is more than one statement does.
    const texts = Array.from({ length: 50 }, (_, index) => `n${String(index)}`);
    const files = await add(person, texts);
    const answer = await link(
      person,
      files.map(({ id }) => id),
    );
    expect(answer.status).toBe(200);
    const { url } = (await answer.json()) as { url: string };
    const [first] = files;
    await Effect.runPromise(
      Effect.flatMap(driveOf(person), (vfs) =>
        vfs.replace(first!.id, contentsOf(new Blob(["other"]))),
      ),
    );
    expect(await behind(url)).toEqual(
      texts.map((text, index) => [`${String(index)}.txt`, text]),
    );
  });

  it("is not made for files of someone else, or for more than it holds", async () => {
    const [mine, theirs] = [await newPerson(), await newPerson()];
    const [file] = await add(mine, ["private"]);
    const [other] = await add(theirs, ["x"]);
    const stolen = await link(theirs, [other!.id, file!.id]);
    expect(stolen.status).toBe(404);
    expect((await link(theirs, [])).status).toBe(400);
    // No need to upload a hundred megabytes to say that they are there.
    await platform.env.DB.prepare(
      "update drive_entry set size = 104857601 where id = ?",
    )
      .bind(other!.id)
      .run();
    expect((await link(theirs, [other!.id])).status).toBe(413);
    expect(await rowsOf(theirs)).toBe(0);
  });

  it("is made when the plan has room, and not too many at once", async () => {
    const person = await newPerson();
    const [file] = await add(person, ["1234"]);
    const refused = fc.record({ most: fc.nat(8), isFast: fc.boolean() });
    await fc.assert(
      fc.asyncProperty(refused, async ({ most, isFast }) => {
        await platform.env.DB.prepare("delete from transfer where user_id = ?")
          .bind(person)
          .run();
        const { status } = await link(person, [file!.id], {
          mostFor: () => Effect.succeed(most),
          isTooFast: () => Effect.succeed(isFast),
        });
        const isMade = !isFast && most >= 4;
        expect(status === 200).toBe(isMade);
        expect(await rowsOf(person)).toBe(isMade ? 1 : 0);
      }),
      { numRuns: 20 },
    );
  });

  it("leaves nothing behind when a copy fails", async () => {
    const person = await newPerson();
    const [kept, lost] = await add(person, ["a", "b"]);
    await platform.env.BUCKET.delete(`drive/${lost!.revision}`);
    const before = (await platform.env.BUCKET.list()).objects.length;
    expect((await link(person, [kept!.id, lost!.id])).status).toBe(404);
    expect(await rowsOf(person)).toBe(0);
    expect((await platform.env.BUCKET.list()).objects.length).toBe(before);
  });
});

describe("what it keeps", () => {
  it("puts a file of several parts back together", async () => {
    const all = new Uint8Array(2 * PartSize + 5).map((_, at) => at % 251);
    const person = await newPerson();
    await Effect.runPromise(
      Effect.gen(function* () {
        const vfs = yield* driveOf(person);
        const { id } = yield* vfs.create({
          folder: vfs.root,
          name: "big.RAF",
          ...contentsOf(new Blob([all])),
        });
        const held = yield* bytesOf(vfs, id);
        expect(Buffer.compare(held, all)).toBe(0);
        const across = { offset: PartSize - 2, length: 4 };
        const chunks = yield* Stream.runCollect(vfs.read(id, across));
        expect(chunks.flatMap((chunk) => [...chunk])).toEqual([
          ...all.slice(PartSize - 2, PartSize + 2),
        ]);
      }),
    );
  });

  it("never holds more than there is room for, even all at once", async () => {
    const person = await newPerson();
    const added = await Effect.runPromise(
      Effect.gen(function* () {
        const quota = (id: string) => Effect.succeed(id === person ? 100 : 0);
        const vfs = yield* driveOf(person, { quota });
        return yield* Effect.forEach(
          [0, 1, 2, 3, 4, 5],
          (index) =>
            vfs
              .create({
                folder: vfs.root,
                name: String(index),
                ...contentsOf(new Blob(["x".repeat(30)])),
              })
              .pipe(
                Effect.as("kept"),
                Effect.catchTag("Full", ({ _tag }) => Effect.succeed(_tag)),
              ),
          { concurrency: "unbounded" },
        );
      }),
    );
    expect(added.filter((result) => result === "kept")).toHaveLength(3);
  });

  it("says when it is everyone together who has no more room", async () => {
    const person = await newPerson();
    await Effect.runPromise(
      Effect.gen(function* () {
        const vfs = yield* driveOf(person, { mostOfAll: Effect.succeed(0) });
        const error = yield* Effect.flip(
          vfs.create({
            ...{ folder: vfs.root, name: "a" },
            ...contentsOf(new Blob(["a"])),
          }),
        );
        expect(error).toBeInstanceOf(StudioFull);
      }),
    );
  });

  it("keeps the contents of files, and of nothing else", async () => {
    const person = await newPerson();
    const before = await objects();
    const save = (vfs: typeof Vfs.Service, name: string) =>
      vfs.create({
        folder: vfs.root,
        name,
        ...contentsOf(new Blob([name])),
      });
    const kept = await Effect.runPromise(
      Effect.gen(function* () {
        const vfs = yield* driveOf(person);
        const first: FileEntry = yield* save(vfs, "a");
        const next = yield* vfs.replace(
          first.id,
          contentsOf(new Blob(["other"])),
        );
        const gone = yield* save(vfs, "b");
        yield* vfs.remove(gone.id);
        yield* Effect.flip(
          vfs.create({
            folder: vfs.root,
            name: "cut",
            size: 9,
            bytes: Stream.fail("cut"),
          }),
        );
        return [next.revision, gone.revision];
      }),
    );
    const added = async () => {
      const all = await objects();
      return all.filter((key) => !before.includes(key)).sort();
    };
    const keys = kept.map((revision) => `drive/${revision}`);
    expect(await added()).toEqual([...keys].sort());

    // What was deleted is gone a month later, when something else is added.
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 31 * Day });
    const last = await Effect.runPromise(
      Effect.flatMap(driveOf(person), (vfs) => save(vfs, "c")),
    );
    expect(await added()).toEqual([keys[0], `drive/${last.revision}`].sort());
  });
});
