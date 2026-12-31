import type { BrowserContext, Route } from "@playwright/test";
import type { Entry, FileEntry, FolderEntry } from "@shikanime-studio/vfs";
import type { Upload as What } from "@shikanime-studio/vfs/server";
import { Buffer } from "node:buffer";
import {
  BoxAccess,
  BoxCaller,
  BoxRpcs,
  DriveBox,
  layerBoxSerialization,
  RpcPath,
} from "@shikanime-studio/boites-sdk/boxes";
import { developmentSite } from "@shikanime-studio/design/ports";
import {
  BoitesAccessRpcs,
  NotAllowed,
} from "@shikanime-studio/foundation/boites/contract";
import { CurrentUser, SignedIn } from "@shikanime-studio/sdk/session";
import { Changed, Denied, NameTaken, NotFound } from "@shikanime-studio/vfs";
import { Effect, Layer, Stream } from "effect";
import { answerCall } from "./calls";

/**
 * The files that someone has in Boites, as far as Fade asks for them, kept by
 * the test. The same files can be in Transfert, where the folders of shared
 * projects are, and where Fade kept files before. The real ones are held to the
 * same contract by their own tests.
 */

const Site = developmentSite("transfert");
const BoitesSite = developmentSite("boites");

interface Node {
  readonly folder: string;
  readonly name: string;
  readonly bytes?: Buffer;
  readonly revision: string;
}

/** The folder that everything in a box is in. Each project has a box. */
const Root = "root";
const boxRoot = (box: string) => (box === DriveBox ? Root : `box ${box}`);
const inBox = (box: string, folder: string) =>
  folder === Root ? boxRoot(box) : folder;

/** What comes before the question itself in an address. */
const Before = /^.*\/api\/drive\//;

/** Fade is on another site than Transfert, which lets it ask. */
const allowing = async (route: Route) => ({
  "access-control-allow-origin":
    (await route.request().headerValue("origin")) ?? "*",
  "access-control-allow-credentials": "true",
  "access-control-allow-headers": "content-type, authorization",
  "access-control-allow-methods": "GET, POST, PUT, DELETE",
});

/** What a page asks of the server of Fade about Boites. */
export const accessCalls = /\/rpc\/boites\/?$/;

const unasked = () => Effect.die("Fade does not ask for this");

/** Bytes as they come from Boites, some at a time. */
function* partsOf(bytes: Buffer, size = 1024 ** 2) {
  for (let at = 0; at < bytes.length; at += size) {
    yield new Uint8Array(bytes.subarray(at, at + size));
  }
}

const requestOf = (route: Route) => {
  const request = route.request();
  return new Request(request.url(), {
    method: request.method(),
    headers: request.headers(),
    body: new Uint8Array(request.postDataBuffer() ?? []),
  });
};

const fulfill = async (route: Route, answer: Response, headers = {}) =>
  route.fulfill({
    status: answer.status,
    headers: { ...Object.fromEntries(answer.headers), ...headers },
    body: Buffer.from(await answer.arrayBuffer()),
  });

export interface FakeProject {
  readonly id: string;
  readonly name: string;
  readonly canAdd: boolean;
}

/** The projects that the person is in, or why Transfert does not say. */
export async function serveProjects(
  context: BrowserContext,
  answer: () => readonly FakeProject[] | "NotConnected" | "Denied",
) {
  await context.route(`${Site}/api/projects`, async (route) => {
    const headers = await allowing(route);
    const found = answer();
    if (typeof found === "string") {
      const status = found === "Denied" ? 403 : 409;
      return route.fulfill({ status, headers, json: { _tag: found } });
    }
    const json = found.map((one) => ({ ...one, owner: "Aiko", isMine: false }));
    return route.fulfill({ headers, json });
  });
}

export class FakeDrive {
  /** Whether the person let Fade in, and has room. */
  isOpen = true;
  /** Whether there is a network at all. */
  isReachable = true;
  readonly #nodes = new Map<string, Node>();
  readonly #uploads = new Map<string, { what: What; parts: Uint8Array[] }>();
  #count = 0;

  /** The paths of all files, with what is in them. */
  get files(): ReadonlyMap<string, Buffer> {
    return new Map(
      [...this.#nodes.values()].flatMap((node) =>
        node.bytes ? [[this.#pathOf(node), node.bytes] as const] : [],
      ),
    );
  }

  /** How often each file was downloaded, by its path. */
  readonly downloads = new Map<string, number>();

  /** What is in the box of a project, by the names of files. */
  box(project: string): ReadonlyMap<string, Buffer> {
    return new Map(
      [...this.#nodes.values()].flatMap(({ folder, name, bytes }) =>
        bytes && folder === boxRoot(project) ? [[name, bytes] as const] : [],
      ),
    );
  }

  /** Puts a file there, as another device would, with the folders it is in. */
  put(path: string, bytes: Buffer, box: string = DriveBox) {
    const names = path.split("/");
    const name = names.pop()!;
    let folder = boxRoot(box);
    for (const parent of names) {
      const found = [...this.#nodes].find(
        ([, node]) => node.folder === folder && node.name === parent,
      );
      const id = found?.[0] ?? this.#next();
      this.#nodes.set(id, { folder, name: parent, revision: "" });
      folder = id;
    }
    this.#nodes.set(this.#next(), {
      ...{ folder, name, bytes },
      revision: this.#next(),
    });
  }

  /** Puts other bytes in a file, as another device would. */
  replace(path: string, bytes: Buffer) {
    const found = [...this.#nodes].find(
      ([, node]) => this.#pathOf(node) === path,
    );
    if (!found) throw new Error(`There is no ${path}`);
    const [id, node] = found;
    this.#nodes.set(id, { ...node, bytes, revision: this.#next() });
  }

  /** As what the person has in Boites, which Fade may use. */
  async serve(context: BrowserContext) {
    await context.route(accessCalls, (route) => this.#give(route));
    await context.route(`${BoitesSite}${RpcPath}/`, (route) =>
      this.#call(route),
    );
  }

  /** As the folder of a project in Transfert, or as the drive there. */
  async serveInTransfert(context: BrowserContext, project?: string) {
    const place = project === undefined ? "" : `/projects/${project}`;
    await context.route(`${Site}${place}/api/drive/**`, (route) =>
      this.#answer(route),
    );
  }

  /** What Fade's own server says of the permission. */
  async #give(route: Route) {
    if (!this.isReachable) return route.abort("internetdisconnected");
    const layer = Layer.merge(
      BoitesAccessRpcs.toLayer({
        access: () =>
          this.isOpen
            ? Effect.succeed({ token: "token", lasts: 0, person: "someone" })
            : Effect.fail(new NotAllowed()),
      }),
      Layer.succeed(SignedIn, (call) =>
        Effect.provideService(call, CurrentUser, {
          ...{ id: "me", name: "Me", email: "me@example.com", image: null },
        }),
      ),
    );
    return fulfill(
      route,
      await answerCall(BoitesAccessRpcs, layer, requestOf(route)),
    );
  }

  async #call(route: Route) {
    if (!this.isReachable) return route.abort("internetdisconnected");
    const headers = await allowing(route);
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers });
    }
    const answer = await answerCall(
      ...([BoxRpcs, this.#boites, requestOf(route)] as const),
      layerBoxSerialization,
    );
    return fulfill(route, answer, headers);
  }

  readonly #find = (id: string) =>
    Effect.suspend(() => {
      const node = this.#nodes.get(id);
      return node ? Effect.succeed(node) : Effect.fail(new NotFound({ id }));
    });

  /** Only what Fade asks for. */
  readonly #boites = Layer.merge(
    BoxRpcs.toLayer({
      ...{ makeBox: unasked, pass: unasked },
      ...{ apps: unasked, places: unasked },
      ...{ choosePlace: unasked, forgetGoogle: unasked, changes: unasked },
      ...{ move: unasked, bin: unasked, putBack: unasked, erase: unasked },
      ...{ keep: unasked, letGo: unasked },
      readRevision: () => Stream.die("Fade does not ask for this"),
      box: ({ box }) =>
        Effect.succeed({ id: box, storage: "studio", used: 0, quota: 1000 }),
      list: ({ box, id }) =>
        id === Root || this.#nodes.has(id)
          ? Effect.succeed(this.#within(inBox(box, id)))
          : Effect.fail(new NotFound({ id })),
      stat: ({ id }) => Effect.map(this.#find(id), () => this.#entry(id)),
      remove: ({ id }) => Effect.sync(() => void this.#nodes.delete(id)),
      makeFolder: ({ box, folder, name }) =>
        Effect.suspend(() =>
          this.#isTaken(inBox(box, folder), name)
            ? Effect.fail(new NameTaken({ name }))
            : Effect.succeed(this.#makeFolder(inBox(box, folder), name)),
        ),
      read: ({ id }) =>
        Stream.unwrap(
          Effect.map(this.#find(id), (node) => {
            this.#noteDownload(node);
            return Stream.fromIterable(partsOf(node.bytes ?? Buffer.of()));
          }),
        ),
      begin: ({ box, id, what: asked }) =>
        Effect.sync(() => {
          const what =
            asked.kind === "create"
              ? { ...asked, folder: inBox(box, asked.folder) }
              : asked;
          this.#uploads.set(id, { what, parts: [] });
          return { kind: "open", arrived: [], together: 4 } as const;
        }),
      fill: ({ id, part, bytes }) =>
        Effect.sync(() => {
          this.#uploads.get(id)!.parts[part] = bytes;
        }),
      finish: ({ id }) => Effect.suspend(() => this.#store(id)),
      cancel: ({ id }) => Effect.sync(() => void this.#uploads.delete(id)),
    }),
    Layer.succeed(BoxAccess, (call) =>
      this.isOpen
        ? Effect.provideService(call, BoxCaller, {
            ...{ app: "fade", person: "someone" },
          })
        : Effect.fail(new Denied()),
    ),
  );

  #pathOf({ folder, name }: Node): string {
    const parent = this.#nodes.get(folder);
    if (parent) return `${this.#pathOf(parent)}/${name}`;
    return folder === Root ? name : `${folder}/${name}`;
  }

  #next = () => `n${++this.#count}`;

  #entry(id: string): Entry {
    const { name, bytes, revision } = this.#nodes.get(id)!;
    return bytes
      ? { kind: "file", id, name, size: bytes.length, modifiedAt: 1, revision }
      : { kind: "folder", id, name };
  }

  #within = (folder: string) =>
    [...this.#nodes]
      .filter(([, node]) => node.folder === folder)
      .map(([child]) => this.#entry(child));

  #makeFolder(folder: string, name: string): FolderEntry {
    const id = this.#next();
    this.#nodes.set(id, { folder, name, revision: "" });
    return { kind: "folder", id, name };
  }

  #noteDownload(node: Node) {
    const path = this.#pathOf(node);
    this.downloads.set(path, (this.downloads.get(path) ?? 0) + 1);
  }

  #isTaken = (folder: string, name: string) =>
    [...this.#nodes.values()].some(
      (node) => node.folder === folder && node.name === name,
    );

  async #answer(route: Route) {
    if (!this.isReachable) return route.abort("internetdisconnected");
    const request = route.request();
    const headers = await allowing(route);
    const send = (body: unknown, status = 200) =>
      body === undefined
        ? route.fulfill({ status: 204, headers })
        : route.fulfill({ status, headers, json: body });
    const fail = (status: number, _tag: string, more = {}) =>
      send({ _tag, ...more }, status);

    const method = request.method();
    if (method === "OPTIONS") return send(undefined);
    if (!this.isOpen) return fail(403, "Denied");

    const path = new URL(request.url()).pathname.replace(Before, "");
    const [what, id = "", more] = path.split("/").map(decodeURIComponent);
    const body = () => request.postDataJSON();
    switch (`${method} ${what}`) {
      case "GET usage":
        return send({ used: 0, quota: 1000, whose: "someone" });
      case "GET folders":
        if (id !== "root" && !this.#nodes.has(id)) {
          return fail(404, "NotFound", { id });
        }
        return send(this.#within(id));
      case "POST folders": {
        const { name } = body();
        if (this.#isTaken(id, name)) return fail(409, "NameTaken", { name });
        return send(this.#makeFolder(id, name));
      }
      case "GET entries": {
        const node = this.#nodes.get(id);
        if (!node) return fail(404, "NotFound", { id });
        if (more === "content") this.#noteDownload(node);
        return more === "content"
          ? route.fulfill({
              headers,
              contentType: "application/octet-stream",
              body: node.bytes!,
            })
          : send(this.#entry(id));
      }
      case "DELETE entries":
        this.#nodes.delete(id);
        return send(undefined);
      case "POST uploads": {
        if (id) {
          return Effect.runPromise(
            Effect.matchEffect(this.#store(id), {
              onSuccess: (entry) => Effect.promise(() => send(entry)),
              onFailure: (error) =>
                Effect.promise(() =>
                  fail(error._tag === "NameTaken" ? 409 : 412, error._tag, {
                    ...error,
                  }),
                ),
            }),
          );
        }
        const upload = this.#next();
        this.#uploads.set(upload, { what: body(), parts: [] });
        return send({ upload });
      }
      case "PUT uploads":
        this.#uploads.get(id)!.parts[Number(more)] = request.postDataBuffer()!;
        return send(undefined);
      case "DELETE uploads":
        this.#uploads.delete(id);
        return send(undefined);
      default:
        return fail(400, "BadRequest");
    }
  }

  /** What came of an upload whose parts are all here. */
  #store(upload: string): Effect.Effect<FileEntry, Changed | NameTaken> {
    const { what, parts } = this.#uploads.get(upload)!;
    this.#uploads.delete(upload);
    const file = { bytes: Buffer.concat(parts), revision: this.#next() };
    const entry = (id: string, name: string) =>
      Effect.succeed<FileEntry>({
        ...{ kind: "file", id, name, size: file.bytes.length, modifiedAt: 1 },
        revision: file.revision,
      });
    if (what.kind === "create") {
      const { folder, name } = what;
      if (this.#isTaken(folder, name)) {
        return Effect.fail(new NameTaken({ name }));
      }
      const id = this.#next();
      this.#nodes.set(id, { folder, name, ...file });
      return entry(id, name);
    }
    const { id, over } = what;
    const before = this.#nodes.get(id)!;
    if (over !== undefined && over !== before.revision) {
      return Effect.fail(new Changed({ id }));
    }
    this.#nodes.set(id, { ...before, ...file });
    return entry(id, before.name);
  }
}
