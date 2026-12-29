import type { BrowserContext, Route } from "@playwright/test";
import { Buffer } from "node:buffer";

/**
 * Transfert's drive, as far as Fade asks for it, kept by the test. The real one
 * is held to the same contract by the tests of Transfert.
 */

const Site = "http://localhost:5173";

interface Node {
  readonly folder: string;
  readonly name: string;
  readonly bytes?: Buffer;
  readonly revision: string;
}
interface Upload {
  readonly kind: "create" | "replace";
  readonly folder: string;
  readonly name: string;
  readonly id: string;
  readonly over?: string;
}

/** What comes before the question itself in an address. */
const Before = /^.*\/api\/drive\//;

/** Fade is on another site than Transfert, which lets it ask. */
const allowing = async (route: Route) => ({
  "access-control-allow-origin":
    (await route.request().headerValue("origin")) ?? "*",
  "access-control-allow-credentials": "true",
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "GET, POST, PUT, DELETE",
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
  /** Whether the person is signed in to Transfert, and has a drive. */
  isOpen = true;
  /** Whether there is a network at all. */
  isReachable = true;
  readonly #nodes = new Map<string, Node>();
  readonly #uploads = new Map<string, { what: Upload; parts: Buffer[] }>();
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

  /** Puts a file there, as another device would, with the folders it is in. */
  put(path: string, bytes: Buffer) {
    const names = path.split("/");
    const name = names.pop()!;
    let folder = "root";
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

  /** The person's own drive, or the folder of a project that they are in. */
  async serve(context: BrowserContext, project?: string) {
    const place = project === undefined ? "" : `/projects/${project}`;
    await context.route(`${Site}${place}/api/drive/**`, (route) =>
      this.#answer(route),
    );
  }

  #pathOf({ folder, name }: Node): string {
    const parent = this.#nodes.get(folder);
    return parent ? `${this.#pathOf(parent)}/${name}` : name;
  }

  #next = () => `n${++this.#count}`;

  #entry(id: string) {
    const { name, bytes, revision } = this.#nodes.get(id)!;
    return bytes
      ? { kind: "file", id, name, size: bytes.length, modifiedAt: 1, revision }
      : { kind: "folder", id, name };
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
        return send(
          [...this.#nodes]
            .filter(([, node]) => node.folder === id)
            .map(([child]) => this.#entry(child)),
        );
      case "POST folders": {
        const { name } = body();
        if (this.#isTaken(id, name)) return fail(409, "NameTaken", { name });
        const made = this.#next();
        this.#nodes.set(made, { folder: id, name, revision: "" });
        return send(this.#entry(made));
      }
      case "GET entries": {
        const node = this.#nodes.get(id);
        if (!node) return fail(404, "NotFound", { id });
        if (more === "content") {
          const path = this.#pathOf(node);
          this.downloads.set(path, (this.downloads.get(path) ?? 0) + 1);
        }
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
        if (id) return this.#finish(id, send, fail);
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

  #finish(
    upload: string,
    send: (body: unknown) => Promise<void>,
    fail: (status: number, tag: string, more?: object) => Promise<void>,
  ) {
    const { what, parts } = this.#uploads.get(upload)!;
    this.#uploads.delete(upload);
    const bytes = Buffer.concat(parts);
    const revision = this.#next();
    if (what.kind === "create") {
      const { folder, name } = what;
      if (this.#isTaken(folder, name)) return fail(409, "NameTaken", { name });
      const id = this.#next();
      this.#nodes.set(id, { folder, name, bytes, revision });
      return send(this.#entry(id));
    }
    const before = this.#nodes.get(what.id)!;
    if (what.over !== undefined && what.over !== before.revision) {
      return fail(412, "Changed", { id: what.id });
    }
    this.#nodes.set(what.id, { ...before, bytes, revision });
    return send(this.#entry(what.id));
  }
}
