// @vitest-environment node
import type { TestDatabase, TestPerson } from "../../testings/projects";
import type { ProjectFilesOptions } from "./server";
import {
  BoxAccess,
  BoxCaller,
  BoxRpcs,
  layerBoxSerialization,
} from "@shikanime-studio/boites-sdk/boxes";
import {
  FilesAway,
  FilesNotAllowed,
  NoRoomForFiles,
  ProjectNotFound,
} from "@shikanime-studio/fade-sdk/project";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { Denied, Unavailable } from "@shikanime-studio/vfs";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { usual } from "../../testings/policy";
import { openDatabase } from "../../testings/projects";
import { makeProject } from "../sharing/shared-projects";
import { openFiles } from "./server";

vi.setConfig({ testTimeout: 60_000 });

/** Boites, for the two calls that Fade makes, by the token of the owner. */
const boxes = new Map<string, string>();
let boites: "open" | "noRoom" | "away" = "open";

let fade: TestDatabase;
beforeAll(async () => {
  fade = await openDatabase();
}, 60_000);
beforeEach(() => {
  boxes.clear();
  boites = "open";
});
afterAll(() => fade.dispose());

const Calls = BoxRpcs.omit(
  ...(["box", "changes", "list", "stat", "read", "makeFolder"] as const),
  ...(["move", "remove", "bin", "putBack", "erase", "begin"] as const),
  ...(["fill", "finish", "cancel", "keep", "showKept"] as const),
  ...(["letGo", "readRevision"] as const),
);
const handlers = Layer.merge(
  Calls.toLayer({
    makeBox: ({ box }) =>
      Effect.gen(function* () {
        const { app } = yield* BoxCaller;
        if (boites === "noRoom") return yield* new Denied();
        boxes.set(box, app);
        return { id: box, storage: "studio", used: 0, quota: 1 } as const;
      }),
    pass: ({ box, may }) =>
      Effect.gen(function* () {
        const { app } = yield* BoxCaller;
        if (boites === "away") return yield* new Unavailable({ message: "" });
        if (boxes.get(box) !== app) return yield* new Denied();
        return { token: `${box} ${may} ${app}`, lasts: 60_000 };
      }),
  }),
  Layer.succeed(BoxAccess, (call, { headers }) =>
    Effect.provideService(call, BoxCaller, {
      ...{
        app: new Headers(headers).get("authorization") ?? "",
        person: "owner",
      },
    }),
  ),
);

/** With what Accounts answers when it is asked to renew the permission. */
const open = (
  { person }: TestPerson,
  project: string,
  getAccessToken: ReturnType<
    ProjectFilesOptions["auth"]
  >["api"]["getAccessToken"] = ({ body }) =>
    Promise.resolve({ accessToken: `of-${body.userId}` }),
) =>
  openFiles(
    {
      ...{ db: fade.db, site: "https://boites.test", ...usual.files },
      auth: () => ({ api: { getAccessToken } }),
    },
    { person },
    project,
  ).pipe(
    Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
      answerRpc(
        Calls,
        handlers,
        new Request(input, init),
        layerBoxSerialization,
      ),
    ),
    Effect.result,
    Effect.runPromise,
  );

const allow = ({ user, person }: TestPerson) =>
  fade.query(
    `insert into account
      (id, account_id, provider_id, user_id, created_at, updated_at)
     values (?, ?, ?, ?, 0, 0)`,
    ...[crypto.randomUUID(), person, accessProviderOf("files"), user],
  );

const newProject = async () => {
  const owner = await fade.newPerson();
  const { id } = await Effect.runPromise(
    makeProject(fade.db, owner, { name: "Shoot" }, usual.sharing),
  );
  return { owner, project: id };
};
const join = async (project: string, role: string) => {
  const someone = await fade.newPerson();
  await fade.query(
    `insert into project_member (project_id, person_id, name, role, joined_at)
     values (?, ?, ?, ?, 0)`,
    ...[project, someone.person, someone.name, role],
  );
  return someone;
};

it("opens them for everyone in the project, as their role allows", () =>
  fc.assert(
    fc.asyncProperty(
      fc.constantFrom("owner", "editor", "viewer"),
      async (role) => {
        const { owner, project } = await newProject();
        await allow(owner);
        const who = role === "owner" ? owner : await join(project, role);
        // Whoever comes first, the box is in the room of the owner.
        const may = role === "viewer" ? "look" : "change";
        const token = `${project} ${may} Bearer of-${owner.user}`;
        const pass = { token, lasts: 60_000 };
        expect(await open(who, project)).toEqual(Result.succeed(pass));
        expect(await open(who, project)).toEqual(Result.succeed(pass));
        const stranger = await fade.newPerson();
        await allow(stranger);
        expect(await open(stranger, project)).toEqual(
          Result.fail(new ProjectNotFound()),
        );
      },
    ),
    { numRuns: 9 },
  ));

it("says why they do not open", async () => {
  const { owner, project } = await newProject();
  const member = await join(project, "editor");
  await allow(member);
  const refuse = (error: Error) => () => Promise.reject(error);
  const notAllowed = Result.fail(new FilesNotAllowed());
  expect(await open(member, project)).toEqual(notAllowed);
  await allow(owner);
  const gone = Object.assign(new Error("no"), { statusCode: 400 });
  expect(await open(member, project, refuse(gone))).toEqual(notAllowed);
  const away = Result.fail(new FilesAway());
  expect(await open(member, project, refuse(new Error("down")))).toEqual(away);
  boites = "noRoom";
  expect(await open(member, project)).toEqual(
    Result.fail(new NoRoomForFiles()),
  );
  boites = "away";
  expect(await open(member, project)).toEqual(away);
});
