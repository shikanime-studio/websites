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
  /** How many pictures stay, those that were seen last. */
  readonly mostPictures: number;
}

export interface Answer {
  readonly response: Promise<Response>;
  /** What goes on behind it. */
  readonly rest: Promise<unknown>;
}

const buildCache = (version: string) => `studio-build-${version}`;
const pictureCache = "studio-pictures";

/** The files of a build that a page asks for. */
const builtFile = /\/assets\/[\w.-]+/g;

const nothing = Promise.resolve();

/** The app's page without its contents, which every address opens with. */
function shellOf(
  { files, hasShell }: Build,
  { origin, fetch }: Surroundings,
  build: () => Promise<PageCache>,
) {
  const known = new Set(files);

  /** Nothing if it is of another build. */
  const ask = async () => {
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

  return {
    ask,
    /** It carries the language and the look, so it is taken now and then. */
    renew: async () => {
      if (!hasShell) return;
      const shell = await ask().catch(() => undefined);
      if (shell) await (await build()).put(shellAddress, shell);
    },
  };
}

/** Answers with `copy` when nothing else came for so many milliseconds. */
const orCopyAfter = (
  patience: number,
  copy: Response,
  network: Promise<Response>,
) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<Response>((resolve) => {
    timer = setTimeout(() => {
      resolve(copy);
    }, patience);
  });
  return Promise.race([network.catch(() => copy), tooLong]).finally(() => {
    clearTimeout(timer);
  });
};

/** Answers for a page: with the server's, or a copy while there is none. */
function pagesOf(
  { hasShell }: Build,
  { fetch, patience }: Surroundings,
  build: () => Promise<PageCache>,
  renewShell: () => Promise<void>,
) {
  const copyOf = async ({ pathname }: URL) => {
    const cache = await build();
    if (hasShell) return cache.match(shellAddress);
    return (await cache.match(pathname)) ?? (await cache.match(`${pathname}/`));
  };

  return (request: Request): Answer => {
    const network = fetch(request);
    const rest = network.then(
      (response) => (response.ok ? renewShell() : undefined),
      () => undefined,
    );
    const answer = async () => {
      const copy = await copyOf(new URL(request.url));
      return copy ? orCopyAfter(patience, copy, network) : network;
    };
    return { response: answer(), rest };
  };
}

/** Answers for a picture, and keeps the ones that were seen last. */
function picturesOf({ caches, fetch, mostPictures }: Surroundings) {
  const seenOrAsked = async (request: Request) => {
    const cache = await caches.open(pictureCache);
    const seen = await cache.match(request);
    if (seen) return { response: seen, copy: undefined };
    const response = await fetch(request);
    return { response, copy: response.ok ? response.clone() : undefined };
  };

  const keep = async (request: Request, copy: Response) => {
    const cache = await caches.open(pictureCache);
    await cache.put(request, copy);
    const pictures = await cache.keys();
    const tooMany = pictures.slice(0, -mostPictures);
    await Promise.all(tooMany.map((old) => cache.delete(old)));
  };

  return (request: Request): Answer => {
    const answered = seenOrAsked(request);
    return {
      response: answered.then(({ response }) => response),
      rest: answered
        .then(({ copy }) => copy && keep(request, copy))
        .catch(() => undefined),
    };
  };
}

/** Takes the files of a build. Fails as a whole when one of them does. */
const takeFiles = (
  { files }: Build,
  { origin, fetch }: Surroundings,
  cache: PageCache,
) =>
  Promise.all(
    files.map(async (file) => {
      const response = await fetch(
        new Request(origin + file, { cache: "no-cache" }),
      );
      if (!response.ok) throw new Error(`There is no ${file}.`);
      await cache.put(file, response);
    }),
  );

/**
 * Everything here belongs to one build, and is only ever read together. A new
 * build goes in a cache of its own and takes over when no page is left that
 * was opened with the old one, so that no page misses a file.
 */
export function studioWorker(build: Build, around: Surroundings) {
  const { origin, caches, fetch } = around;
  const known = new Set(build.files);
  const ownCache = buildCache(build.version);
  const open = () => caches.open(ownCache);
  const shell = shellOf(build, around, open);
  const page = pagesOf(build, around, open, shell.renew);
  const picture = picturesOf(around);
  const built = async (request: Request) =>
    (await (await open()).match(new URL(request.url).pathname)) ??
    fetch(request);

  return {
    /** Fails as a whole when one file does. The browser then tries again later. */
    install: async () => {
      const cache = await open();
      await takeFiles(build, around, cache);
      if (!build.hasShell) return;
      const answer = await shell.ask();
      if (!answer) throw new Error("The shell is of another build.");
      await cache.put(shellAddress, answer);
    },

    /** Removes what older builds left, and nothing that an app keeps itself. */
    activate: async () => {
      const names = await caches.keys();
      const old = names.filter(
        (name) => name.startsWith(buildCache("")) && name !== ownCache,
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
