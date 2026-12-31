import type { Platform } from "../testings/platform";
import { Buffer } from "node:buffer";
import { clientOf } from "@shikanime-studio/boites-sdk/boxes";
import { BoitesRpcs } from "@shikanime-studio/boites-sdk/contract";
import * as Files from "@shikanime-studio/boites-sdk/files";
import { contentsOf, Unavailable, Vfs } from "@shikanime-studio/vfs";
import { PartSize } from "@shikanime-studio/vfs/server";
import { describeLaws } from "@shikanime-studio/vfs/testings/laws";
import {
  Context,
  Effect,
  Layer,
  Option,
  Predicate,
  Result,
  Stream,
  Tracer,
} from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startPlatform } from "../testings/platform";
import {
  apiOf,
  ask,
  collect,
  Fade,
  lasting,
  provideServer,
  Site,
  textFile,
  tokenOf,
} from "../testings/service";
import { newPerson } from "../testings/stores";

// Each request goes to a real database, and the laws make hundreds.
vi.setConfig({ testTimeout: 120_000 });

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

/** Files of this person, as an app sees them through the client. */
const filesOf = (person: string, box?: string, app?: string) =>
  Files.layer({
    site: Site,
    token: tokenOf(person, app),
    ...(box !== undefined && { box }),
  }).pipe(
    Layer.build,
    Effect.map((made) => Context.get(made, Vfs)),
    lasting,
  );

const run = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(provideServer(platform)(effect));

describeLaws(
  "Boites",
  Effect.gen(function* () {
    const person = yield* Effect.promise(() => newPerson(platform));
    const vfs = yield* provideServer(platform)(filesOf(person));
    return vfs;
  }),
  { numRuns: 15 },
);

it("takes a file of several parts, and hands it out again", () =>
  run(
    Effect.gen(function* () {
      const person = yield* Effect.promise(() => newPerson(platform));
      const vfs = yield* filesOf(person);
      const all = new Uint8Array(PartSize + 5).map((_, at) => at % 251);
      const { id } = yield* vfs.create({
        folder: vfs.root,
        name: "large",
        ...contentsOf(new Blob([all])),
      });
      const held = yield* Stream.runCollect(vfs.read(id));
      expect(Buffer.concat(held).equals(all)).toBe(true);
    }),
  ));

type Api = Effect.Success<ReturnType<typeof apiOf>>;

/** Everything there is to ask about a box and what is in it. */
const requests = (
  api: Api,
  box: string,
  { file, folder }: { file: string; folder: string },
): Record<string, Effect.Effect<unknown, unknown>> => {
  const fresh = () => ({ box, id: crypto.randomUUID() });
  const make = { folder, name: "new" };
  const create = { kind: "create", ...make, size: 1 } as const;
  const replace = { kind: "replace", id: file, size: 1 } as const;
  return {
    box: api.box({ box }),
    changes: api.changes({ box }),
    list: api.list({ box, id: folder }),
    stat: api.stat({ box, id: file }),
    read: collect(api.read({ box, id: file })),
    readRevision: collect(api.readRevision({ box, id: file })),
    makeFolder: api.makeFolder({ ...fresh(), ...make }),
    create: api.begin({ ...fresh(), what: create }),
    replace: api.begin({ ...fresh(), what: replace }),
    keep: api.keep({ ...fresh(), revisions: [file] }),
    showKept: api.showKept({ box, id: file }),
    move: api.move({ box, id: file, ...make }),
    putBack: api.putBack({ box, id: file }),
    remove: api.remove({ box, id: file }),
  };
};

describe("who may open a box", () => {
  it("shows someone's box to nobody else, and never says that it is there", () =>
    run(
      Effect.gen(function* () {
        const [mine, theirs] = yield* Effect.promise(() =>
          Promise.all([newPerson(platform), newPerson(platform)]),
        );
        const me = yield* filesOf(mine);
        const file = yield* textFile(me, "a", "private");
        const folder = yield* me.makeFolder(me.root, "Photos");
        const there = { file: file.id, folder: folder.id };
        const { id: box } = yield* Effect.flatMap(apiOf(mine), (api) =>
          api.box({ box: "drive" }),
        );
        const other = yield* apiOf(theirs);
        for (const id of [box, crypto.randomUUID()]) {
          for (const request of Object.values(requests(other, id, there))) {
            expect(yield* Effect.flip(request)).toMatchObject({
              _tag: "Denied",
            });
          }
        }
        // Through their own box they don't reach it either.
        const own = requests(other, "drive", there);
        for (const [name, request] of Object.entries(own)) {
          if (name === "box" || name === "changes") continue;
          expect(yield* Effect.flip(request)).toMatchObject({
            _tag: "NotFound",
          });
        }
        expect(yield* other.changes({ box: "drive" })).toMatchObject({
          changed: [],
          removed: [],
        });
        expect(yield* me.list(me.root)).toEqual([folder, file]);
      }),
    ));

  it("opens a box that an app made for that app and that person only", () =>
    run(
      Effect.gen(function* () {
        const [mine, theirs] = yield* Effect.promise(() =>
          Promise.all([newPerson(platform), newPerson(platform)]),
        );
        const box = crypto.randomUUID();
        const maker = yield* apiOf(mine, "sorties");
        const made = yield* maker.makeBox({ box });
        expect(yield* maker.makeBox({ box })).toEqual(made);
        yield* textFile(yield* filesOf(mine, box, "sorties"), "a", "x");
        for (const [person, app] of [
          [mine, "fade"],
          [theirs, "sorties"],
          [theirs, "fade"],
        ] as const) {
          const api = yield* apiOf(person, app);
          for (const request of [api.box({ box }), api.makeBox({ box })]) {
            expect(yield* Effect.flip(request)).toMatchObject({
              _tag: "Denied",
            });
          }
        }
      }),
    ));

  it("refuses who is not listed, and who never had room", () =>
    run(
      Effect.gen(function* () {
        const without = yield* Effect.promise(() =>
          newPerson(platform, "none"),
        );
        for (const person of [without, "nobody"]) {
          const api = yield* apiOf(person);
          for (const request of [
            api.box({ box: "drive" }),
            api.makeBox({ box: crypto.randomUUID() }),
          ]) {
            expect(yield* Effect.flip(request)).toMatchObject({
              _tag: "Denied",
            });
          }
        }
      }),
    ));

  it("still hands out the files of who has no room any more", () =>
    run(
      Effect.gen(function* () {
        const person = yield* Effect.promise(() => newPerson(platform));
        const vfs = yield* filesOf(person);
        const { id } = yield* textFile(vfs, "a", "old");
        yield* Effect.promise(() =>
          platform.env.DB.prepare(
            "update person set storage_since = null where id = ?",
          )
            .bind(person)
            .run(),
        );
        expect(yield* collect(vfs.read(id))).toEqual([
          ...new TextEncoder().encode("old"),
        ]);
        expect(yield* Effect.flip(textFile(vfs, "b", "new"))).toMatchObject({
          _tag: "Full",
        });
        yield* vfs.remove(id);
        expect(yield* vfs.list(vfs.root)).toEqual([]);
      }),
    ));
});

describe("an app that asks in its own name", () => {
  const denied = { _tag: "Denied" };

  it("opens the boxes that it made for anyone, and no others", () =>
    run(
      Effect.gen(function* () {
        const person = yield* Effect.promise(() => newPerson(platform));
        const drive = yield* Effect.flatMap(apiOf(person, "sorties"), (api) =>
          api.box({ box: "drive" }),
        );
        const box = crypto.randomUUID();
        const sorties = yield* apiOf("", "sorties");
        const made = yield* sorties.makeBox({ box, owner: person });
        expect(made.quota).toBe(drive.quota);
        expect(yield* sorties.makeBox({ box, owner: person })).toEqual(made);
        const files = yield* filesOf("", box, "sorties");
        const { id: file } = yield* textFile(files, "a", "x");
        // It takes the room of that person, who sees it in this app.
        const theirs = yield* filesOf(person, box, "sorties");
        expect(yield* theirs.list(theirs.root)).toMatchObject([{ id: file }]);
        const { used } = yield* sorties.box({ box });
        expect(used).toBe(drive.used + 1);

        const there = { file, folder: "root" };
        const fade = yield* apiOf("", "fade");
        for (const request of [
          ...Object.values(requests(fade, box, there)),
          ...Object.values(requests(sorties, drive.id, there)),
          ...Object.values(requests(sorties, "drive", there)),
          fade.makeBox({ box, owner: person }),
        ]) {
          expect(yield* Effect.flip(request)).toMatchObject(denied);
        }
      }),
    ));

  it("makes a box only for someone with room, whom it names", () =>
    run(
      Effect.gen(function* () {
        const [mine, theirs, without] = yield* Effect.promise(() =>
          Promise.all([
            newPerson(platform),
            newPerson(platform),
            newPerson(platform, "none"),
          ]),
        );
        const own = yield* apiOf("", "sorties");
        const me = yield* apiOf(mine, "sorties");
        const box = crypto.randomUUID();
        yield* own.makeBox({ box, owner: mine });
        const fresh = () => ({ box: crypto.randomUUID() });
        for (const request of [
          own.makeBox(fresh()),
          own.makeBox({ ...fresh(), owner: without }),
          own.makeBox({ ...fresh(), owner: "nobody" }),
          own.makeBox({ box, owner: theirs }),
          me.makeBox({ ...fresh(), owner: theirs }),
        ]) {
          expect(yield* Effect.flip(request)).toMatchObject(denied);
        }
      }),
    ));

  it("reads what was kept for it until it lets go, and nothing else", () =>
    fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom("transfert", "sorties", undefined), {
          minLength: 1,
          maxLength: 4,
        }),
        (readers) =>
          run(
            Effect.gen(function* () {
              const person = yield* Effect.promise(() => newPerson(platform));
              const api = yield* apiOf(person);
              const files = yield* filesOf(person);
              const { id: box } = yield* api.box({ box: "drive" });
              const all = [];
              for (const reader of readers) {
                const id = crypto.randomUUID();
                const { revision } = yield* textFile(files, id, id);
                const what = {
                  ...{ box, id, revisions: [revision] },
                  ...(reader && { reader }),
                };
                yield* api.keep(what);
                expect(yield* api.keep(what)).toEqual([
                  { revision, size: id.length },
                ]);
                expect(
                  yield* Effect.flip(api.keep({ ...what, reader: "reiya" })),
                ).toMatchObject({ _tag: "Changed" });
                all.push({ id, revision, reader });
              }
              const transfert = yield* apiOf("", "transfert");
              const someone = yield* apiOf(person, "transfert");
              const stranger = yield* apiOf("person-of-nobody", "transfert");
              for (const { id, revision, reader } of all) {
                const asked = { box, id: revision };
                const read = collect(transfert.readRevision(asked));
                if (reader === "transfert") {
                  expect(yield* read).toEqual([
                    ...new TextEncoder().encode(id),
                  ]);
                } else {
                  expect(yield* Effect.flip(read)).toMatchObject(denied);
                  for (const request of [
                    transfert.showKept({ box, id }),
                    transfert.letGo({ box, id }),
                  ]) {
                    expect(yield* Effect.flip(request)).toMatchObject(denied);
                  }
                }
                expect(
                  yield* Effect.flip(collect(stranger.readRevision(asked))),
                ).toMatchObject(denied);
                // Kept for it or not, the box itself stays shut.
                const there = { file: revision, folder: "root" };
                const others = requests(transfert, box, there);
                for (const [name, request] of Object.entries(others)) {
                  if (name === "readRevision") continue;
                  expect(yield* Effect.flip(request)).toMatchObject(denied);
                }
                if (reader === "transfert") {
                  yield* transfert.letGo({ box, id });
                  yield* transfert.letGo({ box, id });
                  expect(yield* Effect.flip(read)).toMatchObject(denied);
                }
                // The file is still that of its owner.
                expect(yield* collect(someone.readRevision(asked))).toEqual([
                  ...new TextEncoder().encode(id),
                ]);
              }
            }),
          ),
      ),
      { numRuns: 6 },
    ));
});

describe("a pass", () => {
  const denied = { _tag: "Denied" };
  /** Someone's box of Fade, with a file and a folder in it. */
  const shared = Effect.gen(function* () {
    const person = yield* Effect.promise(() => newPerson(platform));
    const owner = yield* apiOf(person);
    const box = crypto.randomUUID();
    yield* owner.makeBox({ box });
    const files = yield* filesOf(person, box);
    const { id: file, revision } = yield* textFile(files, "a", "x");
    const { id: folder } = yield* files.makeFolder(files.root, "Photos");
    return { ...{ person, owner, box, files }, file, folder, revision };
  });
  const withPass = (token: string) =>
    clientOf(BoitesRpcs, { site: Site, token: Effect.succeed(token) }).pipe(
      Effect.provide(FetchHttpClient.layer),
      lasting,
    );

  const looks = ["box", "changes", "list", "stat", "read"];
  const owns = ["readRevision", "keep", "showKept", "putBack"];

  it("allows what it is for, in its box only", () =>
    fc.assert(
      fc.asyncProperty(fc.constantFrom("look", "change"), (may) =>
        run(
          Effect.gen(function* () {
            const { person, owner, box, ...there } = yield* shared;
            const { token, lasts } = yield* owner.pass({ box, may });
            expect(lasts).toBeGreaterThan(0);
            const holder = yield* withPass(token);
            // What the owner keeps elsewhere is nobody's business.
            expect(yield* holder.box({ box })).toMatchObject({
              ...{ id: box, used: 0, quota: null },
            });
            const all = Object.entries(requests(holder, box, there));
            for (const [name, request] of all) {
              const isOpen =
                looks.includes(name) ||
                (may === "change" && !owns.includes(name));
              const answer = yield* Effect.result(request);
              const isDenied =
                Result.isFailure(answer) &&
                Predicate.isTagged(answer.failure, "Denied");
              expect([name, isDenied]).toEqual([name, !isOpen]);
            }

            const other = crypto.randomUUID();
            yield* owner.makeBox({ box: other });
            const drive = yield* owner.box({ box: "drive" });
            const elsewhere = [other, drive.id, "drive"].flatMap((id) =>
              Object.values(requests(holder, id, there)),
            );
            for (const request of [
              ...elsewhere,
              holder.pass({ box, may: "look" }),
              holder.makeBox({ box: crypto.randomUUID() }),
              holder.makeBox({ box: crypto.randomUUID(), owner: person }),
              holder.bin({ box }),
              holder.erase({ box, id: there.file }),
              holder.letGo({ box, id: crypto.randomUUID() }),
              holder.apps(),
              holder.places(),
            ]) {
              expect(yield* Effect.flip(request)).toMatchObject(denied);
            }
          }),
        ),
      ),
      { numRuns: 4 },
    ));

  it("is only for the app and the person whose box it is", () =>
    run(
      Effect.gen(function* () {
        const { person, owner, box } = yield* shared;
        const theirs = yield* Effect.promise(() => newPerson(platform));
        const drive = yield* owner.box({ box: "drive" });
        const others = [
          yield* apiOf(person, "sorties"),
          yield* apiOf(theirs),
          yield* apiOf("", "fade"),
        ];
        for (const request of [
          ...others.map((api) => api.pass({ box, may: "look" })),
          ...[drive.id, "drive", crypto.randomUUID()].map((id) =>
            owner.pass({ box: id, may: "look" }),
          ),
        ]) {
          expect(yield* Effect.flip(request)).toMatchObject(denied);
        }
      }),
    ));

  it("never writes over what someone else wrote since", () =>
    run(
      Effect.gen(function* () {
        const { owner, box, files, file, revision } = yield* shared;
        const { token } = yield* owner.pass({ box, may: "change" });
        const theirs = yield* Files.layer({
          ...{ site: Site, box, token: Effect.succeed(token) },
        }).pipe(
          Layer.build,
          Effect.map((made) => Context.get(made, Vfs)),
          lasting,
        );
        const write = (vfs: typeof Vfs.Service, text: string) =>
          vfs.replace(file, {
            ...contentsOf(new Blob([text])),
            over: revision,
          });
        yield* write(files, "first");
        expect(yield* Effect.flip(write(theirs, "second"))).toMatchObject({
          _tag: "Changed",
        });
        expect(yield* collect(theirs.read(file))).toEqual([
          ...new TextEncoder().encode("first"),
        ]);
      }),
    ));
});

describe("who may ask", () => {
  /** Asks for the drive with these headers, as the client writes it. */
  const send = (
    headers: Record<string, string>,
    options?: Parameters<typeof provideServer>[1],
  ) =>
    Effect.gen(function* () {
      const api = yield* clientOf(BoitesRpcs, {
        site: Site,
        token: Effect.succeed(null),
      });
      return yield* Effect.flip(api.box({ box: "drive" }));
    }).pipe(
      Effect.scoped,
      Effect.provide(FetchHttpClient.layer),
      provideServer(platform, options, headers),
      Effect.runPromise,
    );
  const request = (
    headers: Record<string, string>,
    method = "POST",
    path = "/rpc",
  ) => new Request(`${Site}${path}`, { method, headers });

  it("answers only to what Accounts signed", async () => {
    await fc.assert(
      fc.asyncProperty(fc.stringMatching(/^[\w .=;-]*$/), async (text) => {
        const error = await send({ authorization: text, cookie: text });
        expect(error).toMatchObject({ _tag: "Denied" });
      }),
    );
  });

  it("does not take a silent Accounts for a refusal", async () => {
    const callerOf = () => new Unavailable({ message: "down" });
    const error = await send({}, { callerOf });
    expect(error).toMatchObject({ _tag: "Unavailable" });
  });

  it("goes on from the trace of the app that asks", async () => {
    const callers: unknown[] = [];
    const tracer = Tracer.make({
      span: (made) => {
        const parent = Option.getOrUndefined(made.parent);
        if (parent?._tag === "ExternalSpan") callers.push(parent.traceId);
        return new Tracer.NativeSpan(made);
      },
    });
    const asked = Effect.gen(function* () {
      const { traceId } = yield* Effect.orDie(Effect.currentSpan);
      const api = yield* clientOf(BoitesRpcs, {
        site: Site,
        token: Effect.succeed(null),
        isTraced: true,
      });
      yield* Effect.flip(api.box({ box: "drive" }));
      return traceId;
    });
    const traceId = await asked.pipe(
      Effect.scoped,
      Effect.withSpan("asks"),
      provideServer(platform, {
        telemetry: Layer.succeed(Tracer.Tracer, tracer),
      }),
      Effect.runPromise,
    );
    expect(new Set(callers)).toEqual(new Set([traceId]));
  });

  it("answers no page that it does not know", async () => {
    const authorization = `Bearer fade/${await newPerson(platform)}`;
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.webUrl({ validSchemes: ["https"] }),
          fc.constantFrom("null", `${Fade}.evil.test`, `${Fade}:444`),
        ),
        fc.constantFrom("GET", "POST", "OPTIONS"),
        async (origin, method) => {
          const headers = { authorization, origin };
          const answer = await ask(platform, request(headers, method));
          expect(answer.status).toBe(403);
          expect(answer.headers.has("access-control-allow-origin")).toBe(false);
        },
      ),
    );
  });

  it("lets a page of the studio ask with its token", async () => {
    const before = await ask(platform, request({ origin: Fade }, "OPTIONS"));
    expect(before.status).toBe(204);
    const { headers } = before;
    expect(headers.get("access-control-allow-headers")).toContain(
      "authorization",
    );
    expect(headers.get("access-control-allow-origin")).toBe(Fade);
    expect(headers.has("access-control-allow-credentials")).toBe(false);
    expect(headers.get("cache-control")).toBe("private, no-store");
  });

  it("answers calls only, and none that is larger than a part", async () => {
    const statuses = await Promise.all(
      [
        request({}, "GET"),
        request({}, "POST", "/"),
        request({ "content-length": String(PartSize * 2) }),
      ].map(async (some) => (await ask(platform, some)).status),
    );
    expect(statuses).toEqual([405, 404, 413]);
  });
});

describe("the apps that keep files for someone", () => {
  it("are told to the page of Boites, with the room each takes", () =>
    run(
      Effect.gen(function* () {
        const person = yield* Effect.promise(() => newPerson(platform));
        const page = yield* apiOf(person, "boites");
        expect(yield* page.apps()).toEqual([]);
        // What is in the drive is of no app, whoever put it there.
        yield* textFile(yield* filesOf(person), "mine", "in my drive");
        const kept = { fade: ["a", "bcd"], transfert: ["", "efg"] };
        for (const [app, texts] of Object.entries(kept)) {
          const api = yield* apiOf(person, app);
          for (const [at, text] of texts.entries()) {
            const box = crypto.randomUUID();
            yield* api.makeBox({ box });
            const files = yield* filesOf(person, box, app);
            yield* textFile(files, `file ${String(at)}`, text);
          }
        }
        expect(yield* page.apps()).toEqual([
          { app: "fade", used: 4 },
          { app: "transfert", used: 3 },
        ]);
      }),
    ));

  it("are told to no app, nor to anyone else", () =>
    run(
      Effect.gen(function* () {
        const [person, other] = yield* Effect.promise(() =>
          Promise.all([newPerson(platform), newPerson(platform)]),
        );
        const fade = yield* apiOf(person, "fade");
        yield* fade.makeBox({ box: crypto.randomUUID() });
        for (const asked of [person, ""]) {
          const api = yield* apiOf(asked, "fade");
          expect(yield* Effect.flip(api.apps())).toMatchObject({
            _tag: "Denied",
          });
        }
        const page = yield* apiOf(other, "boites");
        expect(yield* page.apps()).toEqual([]);
      }),
    ));
});
