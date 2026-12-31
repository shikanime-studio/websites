import type { Entry, FileEntry, FolderEntry } from "../entry";
import type { Denied } from "../errors";
import type { NewContents, NewFile, Part } from "../vfs";
import type { Calls } from "./calls";
import type { GoogleFile } from "./contract";
import { Effect, Layer, Stream } from "effect";
import {
  FetchHttpClient,
  HttpClientRequest,
  HttpClientResponse,
} from "effect/http";
import { Changed, NameTaken, NotFound } from "../errors";
import { ownBytes } from "../parts";
import { Vfs } from "../vfs";
import { fileFrom, makeCalls, patiently, unavailable } from "./calls";
import {
  FolderType,
  GoogleFields,
  GoogleList,
  GoogleSite,
  isNative,
  PartSize,
  quoted,
  Root,
} from "./contract";
import { makeUpload } from "./upload";

const PageSize = 1000;
const together = { concurrency: "unbounded" } as const;

const folderOf = ({ id, name }: GoogleFile): FolderEntry => ({
  ...{ kind: "folder", id, name },
});
const fileOf = (file: GoogleFile): FileEntry => ({
  ...{ kind: "file", id: file.id, name: file.name },
  size: Number(file.size ?? 0),
  modifiedAt: Date.parse(file.modifiedTime),
  revision: file.headRevisionId ?? file.modifiedTime,
});
const entryOf = (file: GoogleFile): Entry =>
  file.mimeType === FolderType ? folderOf(file) : fileOf(file);

const isOlder = (one: GoogleFile, other: GoogleFile): boolean =>
  one.createdTime === other.createdTime
    ? one.id < other.id
    : one.createdTime < other.createdTime;

export interface GoogleOptions {
  /** What Google gave for this person. It is asked for before each request. */
  readonly token: Effect.Effect<string, Denied>;
  /** Where Google is, for tests. */
  readonly url?: string;
  /** Bytes sent at once: a multiple of 256 KiB, but for tests. */
  readonly partSize?: number;
}

/** Finds what is in a folder of Google Drive. */
function searchIn(files: string, { ask }: Calls) {
  const pageOf = (folder: string, also: string, page: string | undefined) =>
    patiently(
      ask(
        HttpClientRequest.get(files, {
          urlParams: {
            q: `${quoted(folder)} in parents and trashed = false${also}`,
            fields: `nextPageToken,files(${GoogleFields})`,
            pageSize: PageSize,
            ...(page !== undefined && { pageToken: page }),
          },
        }),
        folder,
      ),
    ).pipe(
      Effect.flatMap((answer) =>
        Effect.mapError(
          HttpClientResponse.schemaBodyJson(GoogleList)(answer),
          unavailable,
        ),
      ),
    );

  const search = Effect.fnUntraced(function* (folder: string, also = "") {
    const found: GoogleFile[] = [];
    let page: string | undefined;
    do {
      const part = yield* pageOf(folder, also, page);
      found.push(...part.files);
      page = part.nextPageToken;
    } while (page !== undefined);
    return found;
  });
  /** Google's search does not mind capitals, and we do. */
  const named = (folder: string, name: string) =>
    Effect.map(search(folder, ` and name = ${quoted(name)}`), (found) =>
      found.filter((file) => file.name === name),
    );
  return { search, named };
}

type FileUrl = (id: string) => string;

/** Tells what an id stands for. */
function statsOf(fileUrl: FileUrl, { ask }: Calls) {
  /** What is in the bin is gone, although Google still answers for it. */
  const stat = Effect.fnUntraced(function* (id: string) {
    // It has an id of its own as well, and no more to tell.
    if (id === Root) return { kind: "folder", id, name: "" } satisfies Entry;
    const request = HttpClientRequest.get(fileUrl(id), {
      urlParams: { fields: GoogleFields },
    });
    const file = yield* patiently(ask(request, id)).pipe(
      Effect.flatMap(fileFrom),
    );
    if (file.trashed || isNative(file)) return yield* new NotFound({ id });
    return entryOf(file);
  });
  const statFile = Effect.fnUntraced(function* (id: string) {
    const entry = yield* stat(id);
    if (entry.kind !== "file") return yield* new NotFound({ id });
    return entry;
  });
  const checkFolder = Effect.fnUntraced(function* (id: string) {
    const { kind } = yield* stat(id);
    if (kind !== "folder") return yield* new NotFound({ id });
  });
  return { stat, statFile, checkFolder };
}

/** Into the bin, where Google keeps it for 30 days. */
const discardWith =
  (fileUrl: FileUrl, { ask }: Calls) =>
  (id: string) =>
    ask(
      HttpClientRequest.bodyJsonUnsafe(HttpClientRequest.patch(fileUrl(id)), {
        trashed: true,
      }),
      id,
    );

type Discard = ReturnType<typeof discardWith>;

/** Google keeps two files of one name, so we have to look. */
function freeNames(
  { named }: ReturnType<typeof searchIn>,
  { checkFolder }: ReturnType<typeof statsOf>,
  discard: Discard,
) {
  const checkFree = Effect.fnUntraced(function* (folder: string, name: string) {
    const [, taken] = yield* Effect.all(
      [checkFolder(folder), named(folder, name)],
      together,
    );
    if (taken.length > 0) return yield* new NameTaken({ name });
  });
  /** Of those made at the same instant the first stays, on every device. */
  const settle = Effect.fnUntraced(function* (
    folder: string,
    made: GoogleFile,
  ) {
    const others = yield* named(folder, made.name);
    if (!others.some((other) => isOlder(other, made))) return made;
    yield* discard(made.id);
    return yield* new NameTaken({ name: made.name });
  });
  return { checkFree, settle };
}

const readWith =
  (
    fileUrl: FileUrl,
    { ask }: Calls,
    { statFile }: ReturnType<typeof statsOf>,
  ) =>
  (id: string, part?: Part) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const { size } = yield* statFile(id);
        const { offset, length } = part ?? { offset: 0, length: size };
        const end = Math.min(offset + length, size);
        if (offset >= end) return Stream.empty;
        const all = HttpClientRequest.get(fileUrl(id), {
          urlParams: { alt: "media" },
        });
        const range = `bytes=${offset}-${end - 1}`;
        const isAll = offset === 0 && end === size;
        const request = isAll
          ? all
          : HttpClientRequest.setHeader(all, "Range", range);
        const answer = yield* patiently(ask(request, id));
        return answer.stream.pipe(
          Stream.map(ownBytes),
          Stream.mapError(unavailable),
        );
      }),
    );

/** Makes files and folders, and writes over files. */
function writesTo(
  { files, uploads }: { readonly files: string; readonly uploads: string },
  calls: Calls,
  { statFile }: ReturnType<typeof statsOf>,
  { checkFree, settle }: ReturnType<typeof freeNames>,
  partSize: number,
) {
  const upload = makeUpload(calls, partSize);
  const create = Effect.fnUntraced(function* <E>({
    folder,
    name,
    ...contents
  }: NewFile<E>) {
    yield* checkFree(folder, name);
    const begin = HttpClientRequest.post(uploads);
    const about = { name, parents: [folder] };
    const made = yield* upload(begin, about, folder, contents);
    return fileOf(yield* settle(folder, made));
  });
  const replace = Effect.fnUntraced(function* <E>(
    id: string,
    { over, ...contents }: NewContents<E>,
  ) {
    const { revision } = yield* statFile(id);
    if (over !== undefined && over !== revision) {
      return yield* new Changed({ id });
    }
    const begin = HttpClientRequest.patch(
      `${uploads}/${encodeURIComponent(id)}`,
    );
    return fileOf(yield* upload(begin, {}, id, contents));
  });
  const makeFolder = Effect.fnUntraced(function* (
    folder: string,
    name: string,
  ) {
    yield* checkFree(folder, name);
    const request = HttpClientRequest.post(files, {
      urlParams: { fields: GoogleFields },
    }).pipe(
      HttpClientRequest.bodyJsonUnsafe({
        ...{ name, parents: [folder], mimeType: FolderType },
      }),
    );
    const answer = yield* calls.askToWrite(request, folder);
    return folderOf(yield* settle(folder, yield* fileFrom(answer)));
  });
  return { create, replace, makeFolder };
}

export const makeGoogle = Effect.fnUntraced(function* ({
  token,
  url = GoogleSite,
  partSize = PartSize,
}: GoogleOptions) {
  const calls = yield* makeCalls(token);
  const files = `${url}/drive/v3/files`;
  const uploads = `${url}/upload/drive/v3/files`;
  const fileUrl = (id: string) => `${files}/${encodeURIComponent(id)}`;

  const searches = searchIn(files, calls);
  const stats = statsOf(fileUrl, calls);
  const discard = discardWith(fileUrl, calls);
  const names = freeNames(searches, stats, discard);

  return Vfs.from({
    // Google has no way to write only over a certain revision.
    abilities: { isShared: true, isOffline: false, isGuarded: false },
    root: Root,
    list: (folder) =>
      Effect.map(
        Effect.all(
          [searches.search(folder), stats.checkFolder(folder)],
          together,
        ),
        ([found]) => found.filter((file) => !isNative(file)).map(entryOf),
      ),
    stat: stats.stat,
    read: readWith(fileUrl, calls, stats),
    ...writesTo({ files, uploads }, calls, stats, names, partSize),
    remove: Effect.fnUntraced(function* (id: string) {
      if (id === Root) return yield* new NotFound({ id });
      yield* stats.stat(id);
      yield* discard(id);
    }),
  });
});

/** Someone's Google Drive: what this app put there, and nothing else. */
export const layerGoogle = (options: GoogleOptions): Layer.Layer<Vfs> =>
  Layer.effect(Vfs, makeGoogle(options)).pipe(
    Layer.provide(FetchHttpClient.layer),
  );
