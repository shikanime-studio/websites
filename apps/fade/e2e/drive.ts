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

export class FakeDrive {
  /** Whether the person is signed in to Transfert, and has a drive. */
  isOpen = true;
  readonly #nodes = new Map<string, Node>();
  readonly #uploads = new Map<string, { what: Upload; parts: Buffer[] }>();
  #count = 0;

  /** The paths of all files, with what is in them. */
  get files(): ReadonlyMap<string, Buffer> {
    const pathOf = ({ folder, name }: Node): string => {
      const parent = this.#nodes.get(folder);
      return parent ? `${pathOf(parent)}/${name}` : name;
    };
    return new Map(
      [...this.#nodes.values()].flatMap((node) =>
        node.bytes ? [[pathOf(node), node.bytes] as const] : [],
      ),
    );
  }

  async serve(context: BrowserContext) {
    await context.route(`${Site}/api/drive/**`, (route) => this.#answer(route));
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
    const request = route.request();
    const headers = {
      "access-control-allow-origin":
        (await request.headerValue("origin")) ?? "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type",
      "access-control-allow-methods": "GET, POST, PUT, DELETE",
    };
    const send = (body: unknown, status = 200) =>
      body === undefined
        ? route.fulfill({ status: 204, headers })
        : route.fulfill({ status, headers, json: body });
    const fail = (status: number, _tag: string, more = {}) =>
      send({ _tag, ...more }, status);

    const method = request.method();
    if (method === "OPTIONS") return send(undefined);
    if (!this.isOpen) return fail(403, "Denied");

    const path = new URL(request.url()).pathname.replace("/api/drive/", "");
    const [what, id = "", more] = path.split("/").map(decodeURIComponent);
    const body = () => request.postDataJSON();
    switch (`${method} ${what}`) {
      case "GET usage":
        return send({ used: 0, quota: 1000 });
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
        return more === "content"
          ? route.fulfill({
              headers,
              contentType: "application/octet-stream",
              body: node.bytes!,
            })
          : send(this.#entry(id));
      }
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
