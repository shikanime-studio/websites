import { GoogleSite, Root } from "../google/contract";

/**
 * Google Drive, as far as we ask for it, for tests. It does what the real one
 * does and a tidy one would not: it takes two files of one name, searches
 * without minding capitals, and still answers for what is in the bin.
 */

type Bytes = Uint8Array<ArrayBuffer>;

interface Node {
  readonly id: string;
  name: string;
  readonly parent: string;
  readonly mimeType: string;
  readonly createdTime: string;
  modifiedTime: string;
  bytes?: Bytes;
  revision: number;
  trashed: boolean;
}

interface Session {
  readonly size: number;
  readonly finish: (bytes: Bytes) => Node;
  held: Bytes;
}

/** What goes wrong with the next request that carries bytes. */
export type Fault = "none" | "lost" | "half" | "unanswered" | "busy";

const Path = /^(\/upload)?\/drive\/v3\/files(?:\/([^/]+))?$/;
const FirstNumber = /\d+/;
const Range = /^bytes=(\d+)-(\d+)$/;
const Escaped = /\\(.)/g;
const Quoted = String.raw`'((?:[^'\\]|\\.)*)'`;
const Query = new RegExp(
  `^${Quoted} in parents and trashed = false(?: and name = ${Quoted})?$`,
);

const json = (body: unknown, status = 200) => Response.json(body, { status });
const problem = (status: number, reason: string) =>
  json({ error: { code: status, errors: [{ reason }] } }, status);
const joined = (one: Bytes, other: Bytes): Bytes => {
  const both = new Uint8Array(one.length + other.length);
  both.set(one);
  both.set(other, one.length);
  return both;
};

export interface GoogleServer {
  readonly fetch: typeof globalThis.fetch;
  /** Each of them goes to one request that carries bytes, in this order. */
  readonly faults: Fault[];
  /** Another app, or another device, puts a file there. */
  readonly put: (name: string, bytes?: Bytes, mimeType?: string) => string;
  /** The names there are, with those that are there twice. */
  readonly names: () => readonly string[];
  /** Where each thing is, with what a file holds. */
  readonly paths: () => readonly string[];
  /** Its owner puts something in the bin, or anyone else with the drive. */
  readonly bin: (path: string) => void;
  /** Runs once, before the next file is made. */
  beforeMade: (() => void) | undefined;
  /** What the next requests answer with, if not as usual. */
  refuse: { readonly status: number; readonly reason: string } | undefined;
}

export const makeGoogleServer = ({
  token = "token",
  room = Infinity,
  grain = 1,
  pageSize = 2,
} = {}): GoogleServer => {
  const nodes = new Map<string, Node>();
  const sessions = new Map<string, Session>();
  let count = 0;

  const isTrashed = ({ trashed, parent }: Node): boolean => {
    const above = nodes.get(parent);
    return trashed || (above !== undefined && isTrashed(above));
  };
  const answer = (node: Node) => ({
    ...{ id: node.id, name: node.name, mimeType: node.mimeType },
    ...{ createdTime: node.createdTime, modifiedTime: node.modifiedTime },
    trashed: isTrashed(node),
    ...(node.bytes && {
      size: String(node.bytes.length),
      headRevisionId: `r${node.revision}`,
    }),
  });
  const now = () => new Date(Date.UTC(2026, 0) + ++count).toISOString();
  const add = (
    name: string,
    parent: string,
    mimeType: string,
    bytes?: Bytes,
    id?: string,
  ): Node => {
    const time = now();
    const node: Node = {
      ...{ id: id ?? `g${count}`, name, parent, mimeType, trashed: false },
      ...{ createdTime: time, modifiedTime: time, revision: count },
      ...(bytes && { bytes }),
    };
    nodes.set(node.id, node);
    return node;
  };
  const used = () =>
    [...nodes.values()].reduce(
      (sum, { bytes }) => sum + (bytes?.length ?? 0),
      0,
    );

  const pathOf = ({ name, parent }: Node): string => {
    const above = nodes.get(parent);
    return `${above ? pathOf(above) : ""}/${name}`;
  };
  const kept = () => [...nodes.values()].filter((node) => !isTrashed(node));

  const faults: Fault[] = [];
  /** Without a fault, all that is sent arrives. */
  const done = new Map<Session, Node>();
  const receive = (session: Session, request: Request, body: Bytes) => {
    const range = request.headers.get("Content-Range") ?? "";
    const state = () => {
      const made = done.get(session);
      if (made) return json(answer(made));
      const { length } = session.held;
      return new Response(null, {
        status: 308,
        headers: length > 0 ? { Range: `bytes=0-${length - 1}` } : {},
      });
    };
    const total = Number(range.split("/")[1]);
    if (total !== session.size) return problem(400, "badRequest");
    const isEmpty = session.size === 0;
    if (range.startsWith("bytes *") && !isEmpty) return state();

    const fault = faults.shift() ?? "none";
    if (fault === "lost") throw new TypeError("Failed to fetch");
    if (fault === "busy") return problem(503, "backendError");
    const start = isEmpty ? 0 : Number(FirstNumber.exec(range)?.[0]);
    if (start !== session.held.length) return problem(400, "badRequest");
    const isLast = start + body.length === session.size;
    if (!isLast && body.length % grain !== 0) return problem(400, "badRequest");
    const arrived =
      fault === "half" ? body.slice(0, Math.floor(body.length / 2)) : body;
    session.held = joined(session.held, arrived);
    if (session.held.length === session.size && !done.has(session)) {
      done.set(session, session.finish(session.held));
    }
    if (fault === "unanswered") throw new TypeError("Failed to fetch");
    return state();
  };

  const readFile = (node: Node, request: Request, url: URL) => {
    if (url.searchParams.get("alt") !== "media") return json(answer(node));
    if (!node.bytes) return problem(403, "fileNotDownloadable");
    const range = Range.exec(request.headers.get("Range") ?? "");
    if (!range) return new Response(node.bytes);
    const [start, end] = [Number(range[1]), Number(range[2])];
    if (start >= node.bytes.length) return problem(416, "badRange");
    return new Response(node.bytes.slice(start, end + 1), { status: 206 });
  };

  const find = (url: URL) => {
    const query = Query.exec(url.searchParams.get("q") ?? "");
    if (!query) return problem(400, "invalid");
    const [folder, name] = [query[1], query[2]].map((part) =>
      part?.replace(Escaped, "$1"),
    );
    if (folder !== Root && !nodes.has(folder!)) return problem(404, "notFound");
    const all = [...nodes.values()].filter(
      (node) =>
        node.parent === folder &&
        !isTrashed(node) &&
        (name === undefined || node.name.toLowerCase() === name.toLowerCase()),
    );
    const at = Number(url.searchParams.get("pageToken") ?? 0);
    const next = at + pageSize;
    return json({
      files: all.slice(at, next).map(answer),
      ...(next < all.length && { nextPageToken: String(next) }),
    });
  };
  const server: GoogleServer = {
    faults,
    beforeMade: undefined,
    refuse: undefined,
    put: (name, bytes, mimeType = "application/octet-stream") =>
      add(name, Root, mimeType, bytes).id,
    names: () =>
      [...nodes.values()]
        .filter((node) => !isTrashed(node))
        .map(({ name }) => name)
        .sort(),
    paths: () =>
      kept()
        .map((node) =>
          node.bytes
            ? `${pathOf(node)}=${new TextDecoder().decode(node.bytes)}`
            : pathOf(node),
        )
        .sort(),
    bin: (path) => {
      for (const node of kept()) {
        if (pathOf(node) === path) node.trashed = true;
      }
    },
    fetch: async (input, init) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      const body = new Uint8Array(await request.arrayBuffer());
      if (url.origin !== GoogleSite) throw new TypeError("Another site");
      if (server.refuse) {
        return problem(server.refuse.status, server.refuse.reason);
      }
      const session = sessions.get(url.searchParams.get("upload_id") ?? "");
      if (session && request.method === "DELETE") {
        sessions.delete(url.searchParams.get("upload_id") ?? "");
        return new Response(null, { status: 499 });
      }
      if (session) return receive(session, request, body);
      if (request.headers.get("Authorization") !== `Bearer ${token}`) {
        return problem(401, "authError");
      }

      if (url.pathname === "/drive/v3/about") {
        return json({
          storageQuota: {
            usage: String(used()),
            ...(room !== Infinity && { limit: String(room) }),
          },
        });
      }
      if (url.pathname === "/drive/v3/files/generateIds") {
        return json({ ids: [`i${++count}`] });
      }
      const text = new TextDecoder().decode(body);
      const [, upload, id] = Path.exec(url.pathname) ?? [];
      const node = id === undefined ? undefined : nodes.get(id);
      if (id !== undefined && !node) return problem(404, "notFound");
      if (request.method === "GET") {
        return node ? readFile(node, request, url) : find(url);
      }
      const given = JSON.parse(text) as {
        id?: string;
        name: string;
        parents: string[];
        mimeType?: string;
        trashed?: boolean;
      };
      if (node && !upload) {
        node.trashed = given.trashed ?? node.trashed;
        return json(answer(node));
      }
      const [parent = Root] = given.parents ?? [];
      if (!node && parent !== Root && !nodes.has(parent)) {
        return problem(404, "notFound");
      }
      if (!upload) {
        server.beforeMade?.();
        server.beforeMade = undefined;
        return json(answer(add(given.name, parent, given.mimeType!)));
      }
      if (given.id !== undefined && nodes.has(given.id)) {
        return problem(409, "fileIdInUse");
      }
      const size = Number(request.headers.get("X-Upload-Content-Length"));
      if (used() + size > room) return problem(403, "storageQuotaExceeded");
      const key = `u${++count}`;
      sessions.set(key, {
        ...{ size, held: new Uint8Array() },
        finish: (bytes) => {
          if (node) {
            Object.assign(node, {
              ...{ bytes, modifiedTime: now(), revision: count },
            });
            return node;
          }
          server.beforeMade?.();
          server.beforeMade = undefined;
          return add(
            given.name,
            parent,
            "application/octet-stream",
            bytes,
            given.id,
          );
        },
      });
      const Location = `${GoogleSite}/upload/drive/v3/files?upload_id=${key}`;
      return new Response(null, { headers: { Location } });
    },
  };
  return server;
};
