import type { Project } from "@shikanime-studio/fade-sdk/project";
import type { ProjectRole } from "@shikanime-studio/fade-sdk/roles";
import type { Entry } from "@shikanime-studio/vfs";
import type { Schema as Tables } from "../../schema";
import type { Platform } from "../drive/drive-fixture";
import type { Hosting } from "../drive/drive-host";
import type { Known } from "./project-folders";
import { contentsOf, Unavailable, Vfs } from "@shikanime-studio/vfs";
import {
  layerDrive,
  NotConnected,
  projectFolders,
} from "@shikanime-studio/vfs/drive";
import { describeLaws } from "@shikanime-studio/vfs/laws-fixture";
import { drizzle } from "drizzle-orm/d1";
import { Effect, Exit, Schema } from "effect";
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
} from "../drive/drive-fixture";
import { ownersIn } from "../drive/drive-owner";
import { driveHttp } from "../drive/drive-server";

// Each request goes to a real database, and there are hundreds.
vi.setConfig({ testTimeout: 120_000 });

/**
 * The folders of projects, from the client that Fade uses to a database and a
 * bucket that are Cloudflare's own, run here. Who is in a project is what
 * Fade says, which is made up here, as is the sign-in.
 */

const Site = "https://transfert.test";
/** Another site, for the folders of projects alone. */
const Guest = "https://guest.test";
const Minute = 60 * 1000;

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterEach(() => vi.useRealTimers());
afterAll(() => platform.dispose());

const decodeBegun = Schema.decodeUnknownSync(
  Schema.Struct({ upload: Schema.String }),
);
let count = 0;

const newPerson = () => somebody(platform);

/** What Fade knows: the owner and the roles of the others. */
interface Shared {
  readonly id: string;
  readonly owner: string;
  readonly people: Map<string, ProjectRole>;
}
/** Its answers, which the tests change as people do there. */
const shared: Shared[] = [];
let isAway = false;
const strangers = new Set<string>();

const projectsOf = (
  id: string,
): Effect.Effect<Known, NotConnected | Unavailable> =>
  Effect.gen(function* () {
    if (isAway) return yield* new Unavailable({ message: "Away" });
    if (strangers.has(id)) return yield* new NotConnected();
    return {
      askedAt: Date.now(),
      projects: shared.flatMap(({ id: project, owner, people }): Project[] => {
        const role = people.get(id);
        return role
          ? [
              {
                id: project,
                name: project,
                role,
                owner: { id: `accounts-${owner}`, name: owner },
              },
            ]
          : [];
      }),
    };
  });

function newProject(owner: string, others: Record<string, ProjectRole> = {}) {
  const project: Shared = {
    id: `project-${String(count++)}`,
    owner,
    people: new Map([[owner, "owner"], ...Object.entries(others)]),
  };
  shared.push(project);
  return project;
}

/** Where the files of an owner are, which changes no rule. */
const hosts = ["studio", "google"] as const;
type Host = (typeof hosts)[number];
const anyHost = fc.constantFrom<Host>(...hosts);

/** Only these people have room in our storage. */
const owners = new Set<string>();
const googles = makeGoogles(() => platform);
async function newOwner(host: Host = "studio") {
  const id = await newPerson();
  if (host === "studio") owners.add(emailOf(id));
  else await googles.connect(id);
  return id;
}

type Quota = Hosting["quota"];

const ask = (person: string | null, request: Request, quota?: Quota) => {
  if (!request.headers.has("origin")) request.headers.set("origin", Site);
  return driveHttp(request, {
    ...plenty,
    db: drizzle<Tables>(platform.env.DB),
    bucket: platform.env.BUCKET,
    whoIs: () =>
      Promise.resolve(
        person === null
          ? null
          : { id: person, email: emailOf(person), emailVerified: true },
      ),
    owners: ownersIn([...owners].join()),
    google: googles.google,
    origins: [Site],
    projectOrigins: [Guest],
    projectsOf,
    ...(quota !== undefined && { quota }),
  });
};
const fetchAs =
  (person: string | null, quota?: Quota): typeof fetch =>
  (input, init) =>
    ask(person, new Request(input, init), quota);

/** A drive or the folder of a project, as an app sees it. */
const open = (person: string | null, project?: string, quota?: Quota) =>
  Effect.provide(
    Vfs,
    layerDrive({ url: Site, ...(project !== undefined && { project }) }),
  ).pipe(Effect.provideService(FetchHttpClient.Fetch, fetchAs(person, quota)));
const foldersFor = (person: string | null) =>
  projectFolders({ url: Site }).pipe(
    Effect.provideService(FetchHttpClient.Fetch, fetchAs(person)),
  );

const run = Effect.runPromise;
type Files = typeof Vfs.Service;
const text = (value: string) => contentsOf(new Blob([value]));
const add = (vfs: Files, name: string, folder = vfs.root) =>
  vfs.create({ folder, name, ...text(name) });
/** What came of it: `done`, or the name of what went wrong. */
const outcome = (effect: Effect.Effect<unknown, { _tag: string }>) =>
  Effect.match(effect, {
    onSuccess: () => "done",
    onFailure: ({ _tag }) => _tag,
  });
const names = (entries: readonly Entry[]) =>
  entries.map(({ name }) => name).sort();

for (const host of hosts) {
  describeLaws(
    `the folder of a project, in the owner's drive (${host})`,
    Effect.gen(function* () {
      const [owner, editor] = yield* Effect.promise(() =>
        Promise.all([newOwner(host), newPerson()]),
      );
      const { id } = newProject(owner, { [editor]: "editor" });
      return yield* open(editor, id);
    }),
    { numRuns: 8 },
  );
}

/** Every way to change what is there. */
const changes = {
  replace: (vfs: Files, id: string) => vfs.replace(id, text("other")),
  remove: (vfs: Files, id: string) => vfs.remove(id),
} as const;

describe("who reaches the files of a project", () => {
  it("is who is in it, as far as their role goes", async () => {
    const role = fc.constantFrom<ProjectRole | null>(
      "owner",
      "editor",
      "viewer",
      null,
    );
    await fc.assert(
      fc.asyncProperty(role, role, anyHost, async (as, by, host) => {
        // Nobody who is not in it, or only looks, can have added something.
        fc.pre(by === "owner" || by === "editor");
        const owner = await newOwner(host);
        const other = await newPerson();
        const project = newProject(owner, { [other]: "editor" });
        const adder = by === "owner" ? owner : other;
        const person = as === "owner" ? owner : await newPerson();
        if (as !== null) project.people.set(person, as);

        await run(
          Effect.gen(function* () {
            const theirs = yield* open(adder, project.id);
            const file = yield* add(theirs, "a.RAF");
            const folder = yield* theirs.makeFolder(theirs.root, "Folder");
            const inside = yield* add(theirs, "b.RAF", folder.id);
            const vfs = yield* open(person, project.id);
            const isIn = as !== null;
            const looks = isIn ? "done" : "Denied";
            expect(yield* outcome(vfs.list(vfs.root))).toBe(looks);
            for (const { id } of [file, folder, inside]) {
              expect(yield* outcome(vfs.stat(id))).toBe(looks);
            }
            expect(yield* outcome(vfs.file(file.id))).toBe(looks);

            const mayAdd = as === "owner" || as === "editor";
            const adds = mayAdd ? "done" : "Denied";
            expect(yield* outcome(add(vfs, "mine", folder.id))).toBe(adds);
            expect(yield* outcome(vfs.makeFolder(vfs.root, "m"))).toBe(adds);

            const mayChange = as === "owner";
            const { isLocked } = isIn
              ? yield* vfs.stat(file.id)
              : { isLocked: true };
            expect(isLocked === true).toBe(!mayChange);
            const changed = mayChange ? "done" : "Denied";
            for (const change of Object.values(changes)) {
              expect(yield* outcome(change(vfs, file.id))).toBe(changed);
            }
            expect(yield* outcome(vfs.remove(folder.id))).toBe(changed);
            // What was refused changed nothing.
            if (!mayChange) {
              const held = yield* theirs.file(file.id);
              expect(yield* Effect.promise(() => held.text())).toBe("a.RAF");
              yield* theirs.stat(inside.id);
            }
          }),
        );
      }),
      { numRuns: 40 },
    );
  });

  it.each(hosts)(
    "changes what they added themselves, and nothing around it (%s)",
    async (host) => {
      const owner = await newOwner(host);
      const [one, two] = [await newPerson(), await newPerson()];
      const { id } = newProject(owner, { [one]: "editor", [two]: "editor" });
      await run(
        Effect.gen(function* () {
          const [mine, other] = [yield* open(one, id), yield* open(two, id)];
          const folder = yield* mine.makeFolder(mine.root, "Mine");
          const file = yield* add(mine, "a", folder.id);
          const theirs = yield* add(other, "b", folder.id);
          yield* mine.replace(file.id, text("again"));
          // The folder is mine, but not all that is in it.
          expect(yield* outcome(mine.remove(folder.id))).toBe("Denied");
          expect(names(yield* mine.list(folder.id))).toEqual(["a", "b"]);
          yield* other.remove(theirs.id);
          yield* mine.remove(folder.id);
          expect(yield* mine.list(mine.root)).toEqual([]);
        }),
      );
    },
  );

  it.each(hosts)(
    "is let in to one project alone, and not to the owner's drive (%s)",
    async (host) => {
      const owner = await newOwner(host);
      const guest = await newPerson();
      const [here, there] = [
        newProject(owner, { [guest]: "editor" }),
        newProject(owner),
      ];
      await run(
        Effect.gen(function* () {
          const own = yield* open(owner);
          const elsewhere = yield* open(owner, there.id);
          const files = [
            yield* add(own, "private"),
            yield* own.makeFolder(own.root, "Private"),
            yield* add(elsewhere, "other"),
            yield* elsewhere.makeFolder(elsewhere.root, "Other"),
          ];
          // The owner may see them all, but each at its own address only.
          for (const person of [guest, owner]) {
            const vfs = yield* open(person, here.id);
            for (const { id, kind } of files) {
              const tries: Effect.Effect<unknown, { _tag: string }>[] = [
                vfs.stat(id),
                vfs.remove(id),
                ...(kind === "folder"
                  ? [vfs.list(id), add(vfs, "x", id), vfs.makeFolder(id, "x")]
                  : [vfs.file(id), vfs.replace(id, text("x"))]),
              ];
              for (const attempt of tries) {
                expect(yield* outcome(attempt)).toBe("NotFound");
              }
            }
            expect(yield* vfs.list(vfs.root)).toEqual([]);
          }
          expect(yield* outcome(foldersFor(guest))).toBe("done");
          const drive = yield* open(guest);
          expect(yield* outcome(drive.list(drive.root))).toBe("Denied");
          const other = yield* open(guest, there.id);
          expect(yield* outcome(other.list(other.root))).toBe("Denied");
          // The same name in each of the three is no clash.
          const vfs = yield* open(owner, here.id);
          yield* add(vfs, "private");
          expect(names(yield* own.list(own.root))).toEqual([
            "Private",
            "private",
          ]);
        }),
      );
    },
  );

  it("loses them with the project, the role or the owner's drive", async () => {
    const lose = fc.constantFrom<(project: Shared, person: string) => unknown>(
      ({ people }, person) => people.delete(person),
      (project) => shared.splice(shared.indexOf(project), 1),
      ({ owner }) => {
        owners.delete(emailOf(owner));
        return googles.disconnect(owner);
      },
      (_, person) => strangers.add(person),
    );
    await fc.assert(
      fc.asyncProperty(lose, anyHost, async (loses, host) => {
        const owner = await newOwner(host);
        const guest = await newPerson();
        const project = newProject(owner, { [guest]: "editor" });
        await run(
          Effect.gen(function* () {
            const vfs = yield* open(guest, project.id);
            const { id } = yield* add(vfs, "a");
            yield* Effect.promise(async () => loses(project, guest));
            for (const attempt of [
              vfs.list(vfs.root),
              vfs.file(id),
              vfs.replace(id, text("x")),
              vfs.remove(id),
              add(vfs, "b"),
            ]) {
              expect(yield* outcome(attempt)).toBe("Denied");
            }
          }),
        );
      }),
      { numRuns: 24 },
    );
  });

  it("is nobody while Fade does not answer, or who is not signed in", async () => {
    const owner = await newOwner();
    const { id } = newProject(owner);
    const signedOut = await run(open(null, id));
    expect(await run(outcome(signedOut.list("root")))).toBe("Denied");
    expect(await run(outcome(foldersFor(null)))).toBe("Denied");
    const get = (person: string | null) =>
      ask(person, new Request(`${Site}/projects/${id}/api/drive/folders/root`));
    expect((await get(owner)).status).toBe(200);
    isAway = true;
    const { status } = await get(owner);
    isAway = false;
    expect(status).toBe(503);
  });

  it("gets a file for the browser under the same rules", async () => {
    const owner = await newOwner();
    const [guest, stranger] = [await newPerson(), await newPerson()];
    const { id } = newProject(owner, { [guest]: "viewer" });
    const file = await run(
      Effect.flatMap(open(owner, id), (vfs) => add(vfs, "a.txt")),
    );
    const get = (person: string | null, at: string) =>
      ask(
        person,
        new Request(`${Site}${at}/api/drive/entries/${file.id}/file`),
      );
    const answer = await get(guest, `/projects/${id}`);
    expect(await answer.text()).toBe("a.txt");
    expect(answer.headers.get("cache-control")).toBe("private, no-store");
    expect((await get(stranger, `/projects/${id}`)).status).toBe(403);
    expect((await get(null, `/projects/${id}`)).status).toBe(403);
    // In the owner's own drive there is no such file.
    expect((await get(owner, "")).status).toBe(404);
    expect((await get(guest, "")).status).toBe(403);
  });

  it("asks from a page that may, which some may for projects alone", async () => {
    const owner = await newOwner();
    const { id } = newProject(owner);
    const own = "/api/drive/folders/root";
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(fc.constantFrom(Site, Guest), fc.webUrl()),
        fc.constantFrom(own, `/projects/${id}${own}`, "/api/projects"),
        fc.constantFrom("GET", "OPTIONS"),
        async (origin, path, method) => {
          const headers = { origin };
          const answer = await ask(
            owner,
            new Request(`${Site}${path}`, { method, headers }),
          );
          const mayAsk = origin === Site || (origin === Guest && path !== own);
          expect(answer.status === 403).toBe(!mayAsk);
          expect(answer.headers.get("access-control-allow-origin")).toBe(
            mayAsk ? origin : null,
          );
        },
      ),
      { numRuns: 60 },
    );
  });

  it("can't make a link that others could open", async () => {
    const owner = await newOwner();
    const { id } = newProject(owner);
    const file = await run(
      Effect.flatMap(open(owner, id), (vfs) => add(vfs, "a")),
    );
    const link = (at: string) =>
      ask(
        owner,
        new Request(`${Site}${at}/api/drive/links`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ files: [file.id] }),
        }),
      );
    expect((await link(`/projects/${id}`)).status).toBe(404);
    expect((await link("")).status).toBe(404);
  });

  it("leaves the upload of someone else alone", async () => {
    const owner = await newOwner();
    const [one, two] = [await newPerson(), await newPerson()];
    const { id, people } = newProject(owner, {
      [one]: "editor",
      [two]: "editor",
    });
    const send = (
      person: string,
      method: string,
      path: string,
      body?: object,
    ) =>
      ask(
        person,
        new Request(`${Site}/projects/${id}/api/drive/uploads${path}`, {
          method,
          headers: {
            "content-type":
              body instanceof Uint8Array
                ? "application/octet-stream"
                : "application/json",
          },
          ...(body && {
            body:
              body instanceof Uint8Array
                ? new Uint8Array(body)
                : JSON.stringify(body),
          }),
        }),
      );
    const what = { kind: "create", folder: "root", name: "a", size: 1 };
    const { upload } = decodeBegun(
      await (await send(one, "POST", "", what)).json(),
    );
    const byte = Uint8Array.of(7);
    for (const person of [two, owner]) {
      expect((await send(person, "PUT", `/${upload}/0`, byte)).status).toBe(
        404,
      );
      expect((await send(person, "POST", `/${upload}`)).status).toBe(404);
      await send(person, "DELETE", `/${upload}`);
    }
    expect((await send(one, "PUT", `/${upload}/0`, byte)).status).toBeLessThan(
      300,
    );
    // Who may not add any more can't finish what they began either.
    people.set(one, "viewer");
    expect((await send(one, "POST", `/${upload}`)).status).toBe(403);
    people.set(one, "editor");
    expect((await send(one, "POST", `/${upload}`)).status).toBe(200);
  });
});

describe("the room that projects take", () => {
  it("is the owner's, together with their own files", async () => {
    const owner = await newOwner();
    const guest = await newPerson();
    const { id } = newProject(owner, { [guest]: "editor" });
    await run(
      Effect.gen(function* () {
        // Whoever asks, it is the plan of the owner that counts.
        const quota = (person: string) =>
          Effect.succeed(person === owner ? 100 : 0);
        const own = yield* open(owner, undefined, quota);
        const inside = yield* open(guest, id, quota);
        const some = (name: string) => ({
          name,
          ...text("x".repeat(40)),
        });
        yield* own.create({ folder: own.root, ...some("a") });
        yield* inside.create({ folder: inside.root, ...some("b") });
        for (const vfs of [own, inside]) {
          const more = vfs.create({ folder: vfs.root, ...some("c") });
          expect(yield* outcome(more)).toBe("Full");
        }
      }),
    );
  });
});

describe("the list of folders", () => {
  it("has the projects whose owner has a drive, and what they allow", async () => {
    const [owner, poor, guest] = [
      await newOwner(),
      await newPerson(),
      await newPerson(),
    ];
    const seen = newProject(owner, { [guest]: "viewer" });
    const added = newProject(owner, { [guest]: "editor" });
    newProject(poor, { [guest]: "editor" });
    newProject(owner);
    const folders = await run(foldersFor(guest));
    expect(
      folders.map(({ id, canAdd, isMine }) => [id, canAdd, isMine]),
    ).toEqual([
      [seen.id, false, false],
      [added.id, true, false],
    ]);
    expect((await run(foldersFor(owner))).every(({ isMine }) => isMine)).toBe(
      true,
    );
    strangers.add(guest);
    expect(await run(outcome(foldersFor(guest)))).toBe("NotConnected");
  });

  it("puts the files of a deleted project away, and no others", async () => {
    const owner = await newOwner();
    const guest = await newPerson();
    const [gone, kept] = [
      newProject(owner, { [guest]: "editor" }),
      newProject(owner, { [guest]: "editor" }),
    ];
    const alive = async () => {
      const { results } = await platform.env.DB.prepare(
        `select name from drive_entry
         where user_id = ? and deleted_at is null order by name`,
      )
        .bind(owner)
        .all();
      return results.map(({ name }) => name);
    };
    await run(
      Effect.gen(function* () {
        yield* add(yield* open(owner), "own");
        yield* add(yield* open(guest, gone.id), "gone");
        yield* add(yield* open(guest, kept.id), "kept");
      }),
    );
    shared.splice(shared.indexOf(gone), 1);
    // Someone else looking says nothing of what the owner has.
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 2 * Minute });
    await run(foldersFor(guest));
    expect(await alive()).toEqual(["gone", "kept", "own"]);
    // An answer that did not come is not one without projects.
    strangers.add(owner);
    expect(Exit.isFailure(await Effect.runPromiseExit(foldersFor(owner)))).toBe(
      true,
    );
    strangers.delete(owner);
    expect(await alive()).toEqual(["gone", "kept", "own"]);
    await run(foldersFor(owner));
    expect(await alive()).toEqual(["kept", "own"]);
  });
});
