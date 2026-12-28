import type { Asked } from "./plan";
import { planFor } from "./plan";
import { shellAddress, shellHeader } from "./shell";

/** One build of an app, as `build.ts` writes it in the worker. */
export interface Build {
  /** Differs as soon as one file does. */
  readonly version: string;
  /** The addresses that a browser needs to open any page of the app. */
  readonly files: readonly string[];
  /** An app has a shell for all its pages. A site keeps the pages themselves. */
  readonly hasShell: boolean;
}

/** What the worker uses of a `Cache`. An address is a path of the app. */
export interface PageCache {
  readonly match: (asked: Request | string) => Promise<Response | undefined>;
  readonly put: (asked: Request | string, answer: Response) => Promise<void>;
  readonly keys: () => Promise<readonly Request[]>;
  readonly delete: (asked: Request) => Promise<boolean>;
}

/** What the worker uses of the browser's `caches`. */
export interface PageCaches {
  readonly open: (name: string) => Promise<PageCache>;
  readonly keys: () => Promise<string[]>;
  readonly delete: (name: string) => Promise<boolean>;
}

export interface Surroundings {
  readonly origin: string;
  readonly caches: PageCaches;
  readonly fetch: (request: Request) => Promise<Response>;
  /** How long a page may take when there is a copy of it. */
  readonly patience: number;
}

export interface Answer {
  readonly response: Promise<Response>;
  /** What goes on behind it. */
  readonly rest: Promise<unknown>;
}

const buildCache = (version: string) => `studio-build-${version}`;
const pictureCache = "studio-pictures";
const pictureLimit = 200;

/** The files of a build that a page asks for. */
const builtFile = /\/(?:assets|_astro)\/[\w.\-]+/g;

/**
 * Everything here belongs to one build, and is only ever read together. A new
 * build goes in a cache of its own and takes over when no page is left that
 * was opened with the old one, so that no page misses a file.
 */
export function studioWorker(
  { version, files, hasShell }: Build,
  { origin, caches, fetch, patience }: Surroundings,
) {
  const known = new Set(files);
  const build = () => caches.open(buildCache(version));

  /** The app's page without its contents, or nothing if it is of another build. */
  const askShell = async () => {
    const response = await fetch(
      new Request(`${origin}/`, {
        headers: { [shellHeader]: "true" },
        cache: "no-store",
      }),
    );
    if (!response.ok || response.redirected) return undefined;
    const page = await response.clone().text();
    const needs = page.match(builtFile) ?? [];
    return needs.every((file) => known.has(file)) ? response : undefined;
  };

  /** It carries the language and the look, so it is taken again now and then. */
  const renewShell = async () => {
    if (!hasShell) return;
    const shell = await askShell().catch(() => undefined);
    if (shell) await (await build()).put(shellAddress, shell);
  };

  const copyOf = async (address: URL) => {
    const cache = await build();
    if (hasShell) return cache.match(shellAddress);
    return (
      (await cache.match(address.pathname)) ??
      (await cache.match(`${address.pathname}/`))
    );
  };

  const page = (request: Request): Answer => {
    const network = fetch(request);
    const rest = network.then(
      (response) => (response.ok ? renewShell() : undefined),
      () => undefined,
    );
    const answer = async () => {
      const copy = await copyOf(new URL(request.url));
      if (!copy) return network;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const tooLong = new Promise<Response>((resolve) => {
        timer = setTimeout(() => {
          resolve(copy);
        }, patience);
      });
      // The server's answer wins, whatever it is. A copy is for when there is
      // none.
      return Promise.race([network.catch(() => copy), tooLong]).finally(() => {
        clearTimeout(timer);
      });
    };
    return { response: answer(), rest };
  };

  const built = async (request: Request) =>
    (await (await build()).match(new URL(request.url).pathname)) ??
    fetch(request);

  const picture = (request: Request): Answer => {
    const answer = async () => {
      const cache = await caches.open(pictureCache);
      const seen = await cache.match(request);
      return seen
        ? { response: seen, copy: undefined }
        : fetch(request).then((response) => ({
            response,
            copy: response.ok ? response.clone() : undefined,
          }));
    };
    const answered = answer();
    const keep = async () => {
      const { copy } = await answered;
      if (!copy) return;
      const cache = await caches.open(pictureCache);
      await cache.put(request, copy);
      const pictures = await cache.keys();
      const tooMany = pictures.slice(0, -pictureLimit);
      await Promise.all(tooMany.map((old) => cache.delete(old)));
    };
    return {
      response: answered.then(({ response }) => response),
      rest: keep().catch(() => undefined),
    };
  };

  const nothing = Promise.resolve();

  return {
    /** Fails as a whole when one file does. The browser then tries again later. */
    install: async () => {
      const cache = await build();
      await Promise.all(
        files.map(async (file) => {
          const response = await fetch(
            new Request(origin + file, { cache: "no-cache" }),
          );
          if (!response.ok) throw new Error(`There is no ${file}.`);
          await cache.put(file, response);
        }),
      );
      if (!hasShell) return;
      const shell = await askShell();
      if (!shell) throw new Error("The shell is of another build.");
      await cache.put(shellAddress, shell);
    },

    /** Removes what older builds left, and nothing that an app keeps itself. */
    activate: async () => {
      const names = await caches.keys();
      const old = names.filter(
        (name) =>
          name.startsWith(buildCache("")) && name !== buildCache(version),
      );
      await Promise.all(old.map((name) => caches.delete(name)));
    },

    /** Nothing for what the browser should ask by itself. */
    answer: (request: Request, asked: Asked): Answer | undefined => {
      switch (planFor(asked, { origin, files: known })) {
        case "page":
          return page(request);
        case "built":
          return { response: built(request), rest: nothing };
        case "picture":
          return picture(request);
        case "network":
          return undefined;
      }
    },
  };
}
