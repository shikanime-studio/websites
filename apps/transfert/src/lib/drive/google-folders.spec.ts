import type { Vfs as VfsService } from "@shikanime-studio/vfs";
import type { Schema } from "../../schema";
import type { Known } from "../projects/project-folders";
import type { Platform } from "./drive-fixture";
import { contentsOf, Vfs } from "@shikanime-studio/vfs";
import { layerDrive, NotConnected } from "@shikanime-studio/vfs/drive";
import { makeGoogleServer } from "@shikanime-studio/vfs/google-fixture";
import { describeLaws } from "@shikanime-studio/vfs/laws-fixture";
import { drizzle } from "drizzle-orm/d1";
import { Effect } from "effect";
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
  makeGoogles,
  plenty,
  newPerson as somebody,
  startPlatform,
} from "./drive-fixture";
import { ownersIn } from "./drive-owner";
import { driveHttp } from "./drive-server";
import { HomeName } from "./google-folders";

// Each request goes to a real database, and the laws make hundreds.
vi.setConfig({ testTimeout: 120_000 });

const Site = "https://transfert.test";
const Day = 24 * 60 * 60 * 1000;

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterEach(() => vi.useRealTimers());
afterAll(() => platform.dispose());

const googles = makeGoogles(() => platform);
const newPerson = () => somebody(platform);

interface Asking {
  /** Who has room in our storage. */
  readonly owners?: string;
  readonly project?: string;
  /** Whose project it is, for a guest. */
  readonly owner?: string;
}

type Files = typeof VfsService.Service;

/** A drive, or the folder of a project that is named like its id. */
const open = (
  person: string,
  { owners, project, owner = person }: Asking = {},
): Effect.Effect<Files> => {
  const known: Known = {
    askedAt: 0,
    projects:
      project === undefined
        ? []
        : [
            {
              id: project,
              name: project,
              role: owner === person ? "owner" : "editor",
              owner: { id: `accounts-${owner}`, name: owner },
            },
          ],
  };
  const fetchHere: typeof fetch = (input, init) =>
    driveHttp(new Request(input, init), {
      ...plenty,
      db: drizzle<Schema>(platform.env.DB),
      bucket: platform.env.BUCKET,
      whoIs: () =>
        Promise.resolve({
          id: person,
          email: emailOf(person),
          emailVerified: true,
        }),
      owners: ownersIn(owners ?? ""),
      google: googles.google,
      origins: [Site],
      projectsOf: () =>
        project === undefined
          ? Effect.fail(new NotConnected())
          : Effect.succeed(known),
    });
  return Effect.provide(
    Vfs,
    layerDrive({ url: Site, ...(project !== undefined && { project }) }),
  ).pipe(Effect.provideService(FetchHttpClient.Fetch, fetchHere));
};

const run = Effect.runPromise;
const text = (value: string) => contentsOf(new Blob([value]));
const add = (vfs: Files, name: string, folder = vfs.root) =>
  vfs.create({ folder, name, ...text(name) });
const read = (vfs: Files, id: string) =>
  Effect.flatMap(vfs.file(id), (file) => Effect.promise(() => file.text()));
const outcome = (effect: Effect.Effect<unknown, { readonly _tag: string }>) =>
  Effect.match(effect, {
    onSuccess: () => "done",
    onFailure: ({ _tag }) => _tag,
  });
/** What our own storage holds of drives. */
const stored = async () =>
  (await platform.env.BUCKET.list({ prefix: "drive/" })).objects.length;

describeLaws(
  "a drive in someone's Google Drive",
  Effect.gen(function* () {
    const id = yield* Effect.promise(newPerson);
    yield* Effect.promise(() => googles.connect(id));
    return yield* open(id);
  }),
  { numRuns: 12 },
);

const name = fc.stringMatching(/^[a-z]{1,8}$/);

describe("the folders in Google Drive", () => {
  it("look like those of the drive, with nothing kept in our storage", async () => {
    const way = fc.array(name, { maxLength: 3 });
    const files = fc.uniqueArray(fc.record({ way, name }), {
      minLength: 1,
      maxLength: 5,
      selector: ({ way, name }) => [...way, name].join("/"),
    });
    const place = fc.constantFrom(undefined, "Summer");
    await fc.assert(
      fc.asyncProperty(files, place, async (files, project) => {
        const person = await newPerson();
        const server = await googles.connect(person);
        const before = await stored();
        await run(
          Effect.gen(function* () {
            const vfs = yield* open(
              person,
              project === undefined ? {} : { project },
            );
            const folders = new Map([["", vfs.root]]);
            for (const file of files) {
              let path = "";
              for (const step of file.way) {
                const parent = folders.get(path)!;
                path += `/${step}-`;
                if (folders.has(path)) continue;
                const made = yield* vfs.makeFolder(parent, `${step}-`);
                folders.set(path, made.id);
              }
              yield* add(vfs, file.name, folders.get(path)!);
            }
          }),
        );
        const top = `/${HomeName}${project === undefined ? "" : `/${project}`}`;
        const found = server.paths().filter((path) => path.includes("="));
        expect(found).toEqual(
          files
            .map(
              ({ way, name }) =>
                `${[top, ...way.map((step) => `${step}-`), name].join("/")}=${name}`,
            )
            .sort(),
        );
        // One folder for each, however many files went there.
        expect(new Set(server.paths()).size).toBe(server.paths().length);
        expect(await stored()).toBe(before);
      }),
      { numRuns: 20 },
    );
  });

  it("are made once, also for files that come together", async () => {
    const person = await newPerson();
    const server = await googles.connect(person);
    await run(
      Effect.gen(function* () {
        const vfs = yield* open(person, { project: "Summer" });
        const { id } = yield* vfs.makeFolder(vfs.root, "Day");
        yield* Effect.forEach(
          ["a", "b", "c", "d"],
          (name) => add(vfs, name, id),
          { concurrency: "unbounded" },
        );
        expect(yield* vfs.list(id)).toHaveLength(4);
      }),
    );
    const named = (name: string) =>
      server.names().filter((other) => other === name);
    expect(named(HomeName)).toHaveLength(1);
    expect(named("Summer")).toHaveLength(1);
    expect(named("Day")).toHaveLength(1);
  });

  it("are made again when their owner put them in the bin", async () => {
    const paths = fc.constantFrom("", "/Summer", "/Summer/Day");
    await fc.assert(
      fc.asyncProperty(paths, async (path) => {
        const person = await newPerson();
        const server = await googles.connect(person);
        await run(
          Effect.gen(function* () {
            const vfs = yield* open(person, { project: "Summer" });
            const { id } = yield* vfs.makeFolder(vfs.root, "Day");
            const old = yield* add(vfs, "old", id);
            server.bin(`/${HomeName}${path}`);
            // What the owner took away there is not shown to anyone here.
            expect(yield* outcome(vfs.file(old.id))).toBe("NotFound");
            const file = yield* add(vfs, "new", id);
            expect(yield* read(vfs, file.id)).toBe("new");
          }),
        );
        expect(server.paths()).toContain(`/${HomeName}/Summer/Day/new=new`);
      }),
      { numRuns: 6 },
    );
  });

  it("keep what their owner put there when a guest removes one", async () => {
    const [owner, guest] = [await newPerson(), await newPerson()];
    const server = await googles.connect(owner);
    const project = "Summer";
    const removed = (person: string) =>
      run(
        Effect.gen(function* () {
          const vfs = yield* open(person, { project, owner });
          const { id } = yield* vfs.makeFolder(vfs.root, person);
          yield* add(vfs, "a", id);
          yield* vfs.remove(id);
          return server.paths();
        }),
      );
    expect(await removed(guest)).toContain(`/${HomeName}/${project}/${guest}`);
    expect(await removed(owner)).not.toContain(
      `/${HomeName}/${project}/${owner}`,
    );
    expect(server.paths().filter((path) => path.includes("="))).toEqual([]);
  });
});

describe("a Google Drive that is connected", () => {
  it("is only one whose files were allowed too", async () => {
    const scope = fc.constantFrom(
      "openid,email",
      "openid,https://www.googleapis.com/auth/drive.file.other",
      "https://www.googleapis.com/auth/drive",
      "",
    );
    await fc.assert(
      fc.asyncProperty(scope, async (scope) => {
        const person = await newPerson();
        await googles.connect(person, { scope });
        const vfs = await run(open(person));
        expect(await run(outcome(vfs.list(vfs.root)))).toBe("Denied");
      }),
      { numRuns: 8 },
    );
  });

  it("takes what is new, and leaves the rest where it was", async () => {
    const person = await newPerson();
    const owners = emailOf(person);
    await run(
      Effect.gen(function* () {
        const vfs = yield* open(person, { owners });
        const before = yield* add(vfs, "before");
        const server = yield* Effect.promise(() => googles.connect(person));
        const during = yield* add(vfs, "during");
        expect(yield* read(vfs, before.id)).toBe("before");
        expect(yield* read(vfs, during.id)).toBe("during");
        yield* vfs.replace(before.id, text("moved"));
        expect(server.paths()).toContain(`/${HomeName}/before=moved`);

        yield* Effect.promise(() => googles.disconnect(person));
        // Its name is still here, and its contents are out of reach.
        expect(yield* vfs.list(vfs.root)).toHaveLength(2);
        expect(yield* outcome(vfs.file(during.id))).toBe("Unavailable");
        const after = yield* add(vfs, "after");
        expect(yield* read(vfs, after.id)).toBe("after");
        expect(server.names()).not.toContain("after");
        yield* Effect.promise(() => googles.connect(person, { server }));
        expect(yield* read(vfs, during.id)).toBe("during");
      }),
    );
  });

  it("does not answer once its owner took the permission back", async () => {
    const [owner, guest] = [await newPerson(), await newPerson()];
    await googles.connect(owner);
    const files = (person: string) => open(person, { project: "p", owner });
    await run(
      Effect.gen(function* () {
        const vfs = yield* files(guest);
        const { id } = yield* add(vfs, "a");
        googles.revoked.add(owner);
        // The guest is still welcome, so this is no `Denied`.
        expect(yield* outcome(vfs.file(id))).toBe("Unavailable");
        expect(yield* vfs.list(vfs.root)).toHaveLength(1);
      }),
    );
  });

  it("is full when Google says so, before anything is sent", async () => {
    const person = await newPerson();
    const before = await stored();
    await googles.connect(person, { server: makeGoogleServer({ room: 5 }) });
    const vfs = await run(open(person));
    expect(await run(outcome(add(vfs, "123456")))).toBe("Full");
    expect(await run(outcome(add(vfs, "12345")))).toBe("done");
    expect(await stored()).toBe(before);
  });

  it("gets a file once when Google broke down on the way", async () => {
    const person = await newPerson();
    const before = await stored();
    const server = await googles.connect(person);
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.constantFrom(
          "lost" as const,
          "unanswered" as const,
          "busy" as const,
        ),
        async (name, fault) => {
          const vfs = await run(open(person));
          server.faults.push(fault);
          const { id } = await run(add(vfs, name));
          expect(await run(read(vfs, id))).toBe(name);
          expect(server.names().filter((one) => one === name)).toHaveLength(1);
        },
      ),
      { numRuns: 6 },
    );
    expect(await stored()).toBe(before);
  });

  it("has nothing left of what was deleted, once Google answers", async () => {
    const person = await newPerson();
    const server = await googles.connect(person);
    const vfs = await run(open(person));
    const { id } = await run(add(vfs, "gone"));
    googles.revoked.add(person);
    await run(vfs.remove(id));
    googles.revoked.delete(person);
    expect(server.names()).toContain("gone");
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 31 * Day });
    await run(add(vfs, "later"));
    expect(server.names()).toEqual([HomeName, "later"]);
  });
});
