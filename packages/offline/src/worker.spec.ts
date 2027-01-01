import type { Asked } from "./plan";
import type { Build, PageCaches } from "./worker";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { shellHeader } from "./shell";
import { makeCaches } from "./testings/caches";
import { studioWorker } from "./worker";

const origin = "https://app.example";

/** A server with one build online, which can be out of reach or never answer. */
class Server {
  state: "away" | "fine" | "silent" = "fine";
  constructor(public build: Build) {}

  readonly fetch = (request: Request): Promise<Response> => {
    if (this.state === "away") return Promise.reject(new TypeError("Away"));
    if (this.state === "silent") return new Promise(() => {});
    const { pathname } = new URL(request.url);
    const { version, files } = this.build;
    if (pathname.startsWith("/assets/")) {
      return Promise.resolve(
        files.includes(pathname)
          ? new Response(`${version} ${pathname}`)
          : new Response("Not found", { status: 404 }),
      );
    }
    const isShell = request.headers.get(shellHeader) === "true";
    const needs = files.map((file) => `<script src="${file}">`).join("");
    return Promise.resolve(
      new Response(
        `${version} ${isShell ? "shell" : `page ${pathname}`}${needs}`,
      ),
    );
  };
}

const word = fc.stringMatching(/^[a-z0-9]{1,8}$/);
const pathname = word.map((name) => `/p/${name}`);
const build = (hasShell: boolean): fc.Arbitrary<Build> =>
  fc
    .tuple(word, fc.uniqueArray(word, { minLength: 1, maxLength: 5 }))
    .map(([version, names]) => ({
      version,
      hasShell,
      // The version is in the name, as the hash of a file is.
      files: names.map((name) => `/assets/${version}-${name}.js`),
    }));

function open(server: Server, caches: PageCaches, of = server.build) {
  const worker = studioWorker(of, {
    origin,
    caches,
    fetch: server.fetch,
    patience: 1,
    mostPictures: 200,
  });
  const ask = async (path: string, about: Partial<Asked> = {}) => {
    const request = new Request(origin + path);
    const answer = worker.answer(request, {
      method: "GET",
      url: request.url,
      mode: "navigate",
      destination: "document",
      isPartial: false,
      ...about,
    });
    if (!answer) return undefined;
    const text = await (await answer.response).text();
    if (server.state !== "silent") await answer.rest;
    return text;
  };
  const file = (path: string) =>
    ask(path, { mode: "no-cors", destination: "script" });
  return { worker, ask, file };
}

const trouble = fc.constantFrom("away" as const, "silent" as const);

describe("an app that was opened once", () => {
  it("opens at any address when no answer comes", async () => {
    await fc.assert(
      fc.asyncProperty(
        build(true),
        pathname,
        trouble,
        async (one, path, state) => {
          const server = new Server(one);
          const { worker, ask, file } = open(server, makeCaches(origin));
          await worker.install();
          server.state = state;
          expect(await ask(path)).toContain(`${one.version} shell`);
          for (const needed of one.files) {
            expect(await file(needed)).toBe(`${one.version} ${needed}`);
          }
        },
      ),
    );
  });

  it("shows what the server says when it answers", async () => {
    await fc.assert(
      fc.asyncProperty(build(true), pathname, async (one, path) => {
        const { worker, ask } = open(new Server(one), makeCaches(origin));
        await worker.install();
        expect(await ask(path)).toContain(`page ${path}`);
      }),
    );
  });

  it("never mixes two builds without a connection", async () => {
    await fc.assert(
      fc.asyncProperty(
        build(true),
        build(true),
        pathname,
        async (one, other, path) => {
          fc.pre(one.version !== other.version);
          const server = new Server(one);
          const { worker, ask, file } = open(server, makeCaches(origin));
          await worker.install();
          // Another build goes online, and its pages are seen by the old worker.
          server.build = other;
          await ask(path);
          server.state = "away";
          expect(await ask(path)).toContain(`${one.version} shell`);
          for (const needed of one.files) {
            expect(await file(needed)).toBe(`${one.version} ${needed}`);
          }
        },
      ),
    );
  });

  it("is not kept while another build is online, a site included", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.boolean().chain(build),
        build(true),
        async (one, other) => {
          fc.pre(one.version !== other.version);
          const { worker } = open(new Server(other), makeCaches(origin), one);
          await expect(worker.install()).rejects.toThrow();
        },
      ),
    );
  });

  it("clears older builds, and nothing that is not one", async () => {
    await fc.assert(
      fc.asyncProperty(
        build(true),
        build(true),
        word,
        async (one, other, own) => {
          fc.pre(one.version !== other.version);
          const caches = makeCaches(origin);
          await caches.open(own);
          await open(new Server(one), caches).worker.install();
          const next = open(new Server(other), caches);
          await next.worker.install();
          await next.worker.activate();
          expect((await caches.keys()).sort()).toEqual(
            [own, `studio-build-${other.version}`].sort(),
          );
        },
      ),
    );
  });
});

describe("a site that was opened once", () => {
  it("has all its pages, with or without the last slash, and no others", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(word, { minLength: 1, maxLength: 5 }),
        word,
        async (names, other) => {
          fc.pre(!names.includes(other));
          const server = new Server({
            version: "v",
            hasShell: false,
            files: ["/", ...names.map((name) => `/${name}/`)],
          });
          const { worker, ask } = open(server, makeCaches(origin));
          await worker.install();
          server.state = "away";
          for (const name of names) {
            expect(await ask(`/${name}/`)).toContain(`page /${name}/`);
            expect(await ask(`/${name}`)).toContain(`page /${name}/`);
          }
          await expect(ask(`/${other}`)).rejects.toThrow();
        },
      ),
    );
  });
});

describe("a picture", () => {
  it("is asked once, and is then there without a connection", async () => {
    await fc.assert(
      fc.asyncProperty(build(true), pathname, async (one, path) => {
        const server = new Server(one);
        const { ask } = open(server, makeCaches(origin));
        const picture = { mode: "no-cors", destination: "image" };
        const seen = await ask(path, picture);
        server.state = "away";
        expect(await ask(path, picture)).toBe(seen);
      }),
    );
  });
});
