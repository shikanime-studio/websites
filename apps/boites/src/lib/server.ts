import type { OpenBox, Store } from "./store";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Denied, Unavailable } from "@shikanime-studio/vfs";
import {
  BoxAccess,
  BoxCaller,
  boxGroup,
  layerBoxSerialization,
  RpcPath,
} from "@shikanime-studio/vfs/boites";
import { PartSize } from "@shikanime-studio/vfs/drive";
import { Effect, Layer, Stream } from "effect";
import { erase, listBin, putBack } from "./bin";
import {
  describeBox,
  listApps,
  makeBox,
  openBox,
  openKept,
  visitorIn,
} from "./boxes";
import { changesSince } from "./changes";
import { readRevision } from "./contents";
import { list, makeFolder, move, read, remove, stat } from "./entries";
import { forgetGoogle } from "./google/google-account";
import { isKept, keep, letGo } from "./keeps";
import { choosePlace, describePlaces } from "./places";
import { begin, cancel, fill, finish } from "./uploads";

export interface BoitesOptions extends Store {
  /** Which app asks, and for whom if anyone. Null for what Accounts did not sign. */
  readonly callerOf: (
    headers: Headers,
  ) => Promise<(typeof BoxCaller)["Service"] | null>;
  /** The sites whose pages may ask. */
  readonly pages: readonly string[];
  /** Where its logs and traces go. */
  readonly telemetry?: Layer.Layer<never>;
}

/** The largest call: a part of a file, and what is said about it. */
const Largest = PartSize + 64 * 1024;

const handlersOf = (store: Store) => {
  /** Everything goes through here, so nothing is done in a box that is shut. */
  const inBox = <A, E, R>(
    id: string,
    use: (box: OpenBox) => Effect.Effect<A, E, R>,
  ) =>
    Effect.flatMap(BoxCaller, (caller) =>
      Effect.flatMap(openBox(store, caller, id), use),
    );
  /** For who is on the page of Boites, whichever box it is about. */
  const onPage = <A, E, R>(use: (person: string) => Effect.Effect<A, E, R>) =>
    BoxCaller.pipe(Effect.flatMap(visitorIn), Effect.flatMap(use));
  /** The same as in a box, also for an app that this was kept for. */
  const inKept = <A, E, R>(
    id: string,
    kept: Parameters<typeof openKept>[3],
    use: (box: OpenBox) => Effect.Effect<A, E, R>,
  ) =>
    Effect.flatMap(BoxCaller, (caller) =>
      openBox(store, caller, id).pipe(
        Effect.catchTag("Denied", () => openKept(store, caller, id, kept)),
        Effect.flatMap(use),
      ),
    );

  return boxGroup.toLayer({
    box: ({ box }) => inBox(box, (open) => describeBox(store, open)),
    makeBox: ({ box, owner }) =>
      Effect.gen(function* () {
        const caller = yield* BoxCaller;
        const made = yield* makeBox(store, caller, box, owner);
        return yield* describeBox(store, made);
      }),
    apps: () => onPage((person) => listApps(store, person)),
    places: () => onPage((person) => describePlaces(store, person)),
    choosePlace: ({ storage }) =>
      onPage((person) => choosePlace(store, person, storage)),
    forgetGoogle: () => onPage((person) => forgetGoogle(store, person)),
    changes: ({ box, since }) =>
      inBox(box, (open) => changesSince(store, open, since)),
    list: ({ box, id }) => inBox(box, (open) => list(store, open, id)),
    makeFolder: ({ box, id, ...what }) =>
      inBox(box, (open) => makeFolder(store, open, id, what)),
    stat: ({ box, id }) => inBox(box, (open) => stat(store, open, id)),
    remove: ({ box, id }) => inBox(box, (open) => remove(store, open, id)),
    move: ({ box, id, ...where }) =>
      inBox(box, (open) => move(store, open, id, where)),
    bin: ({ box, before }) =>
      inBox(box, (open) => listBin(store, open, before)),
    putBack: ({ box, id }) => inBox(box, (open) => putBack(store, open, id)),
    erase: ({ box, id }) => inBox(box, (open) => erase(store, open, id)),
    read: ({ box, id, ...part }) =>
      Stream.unwrap(inBox(box, (open) => read(store, open, id, part))),
    begin: ({ box, id, what }) =>
      inBox(box, (open) => begin(store, open, id, what)),
    fill: ({ box, id, part, bytes }) =>
      inBox(box, (open) => fill(store, open, { id, part }, bytes)),
    finish: ({ box, id }) => inBox(box, (open) => finish(store, open, id)),
    cancel: ({ box, id }) => inBox(box, (open) => cancel(store, open, id)),
    keep: ({ box, id, revisions, reader }) =>
      inBox(box, (open) => keep(store, open, id, revisions, reader)),
    letGo: ({ box, id }) =>
      inKept(box, { id }, (open) => letGo(store, open, id)).pipe(
        // It let them go before, and heard no answer.
        Effect.catchTag("Denied", (denied) =>
          Effect.flatMap(BoxCaller, ({ person }) =>
            Effect.flatMap(isKept(store, id), (kept) =>
              person === null && !kept ? Effect.void : Effect.fail(denied),
            ),
          ),
        ),
      ),
    readRevision: ({ box, id, ...part }) =>
      Stream.unwrap(
        inKept(box, { revision: id }, (open) =>
          readRevision(store, open, id, part),
        ),
      ),
  });
};

const accessOf = ({ callerOf }: BoitesOptions) =>
  Layer.succeed(BoxAccess, (call, { headers }) =>
    Effect.gen(function* () {
      const caller = yield* Effect.tryPromise({
        try: () => callerOf(new Headers(headers)),
        catch: () => new Unavailable({ message: "Accounts did not answer." }),
      });
      if (!caller) return yield* new Denied();
      return yield* Effect.provideService(call, BoxCaller, caller);
    }),
  );

/**
 * One call of an app, from its server or from its page, or of a page of Boites.
 * `callerOf` says who asks.
 */
export async function boitesHttp(
  request: Request,
  options: BoitesOptions,
): Promise<Response> {
  const origin = request.headers.get("origin");
  const isKnown = origin !== null && options.pages.includes(origin);
  if (origin !== null && !isKnown) return new Response(null, { status: 403 });

  const headers = new Headers({
    "cache-control": "private, no-store",
    vary: "origin",
    "x-content-type-options": "nosniff",
  });
  if (isKnown) headers.set("access-control-allow-origin", origin);
  const refuse = (status: number) => new Response(null, { status, headers });

  // The client of an RPC group adds a slash to its address.
  const { pathname } = new URL(request.url);
  if (pathname !== RpcPath && pathname !== `${RpcPath}/`) return refuse(404);
  if (request.method === "OPTIONS") {
    headers.set("access-control-allow-methods", "POST");
    headers.set("access-control-allow-headers", "authorization, content-type");
    headers.set("access-control-max-age", "7200");
    return refuse(204);
  }
  if (request.method !== "POST") return refuse(405);
  if (Number(request.headers.get("content-length")) > Largest) {
    return refuse(413);
  }

  const answer = await answerRpc(
    boxGroup,
    Layer.mergeAll(
      handlersOf(options),
      accessOf(options),
      options.telemetry ?? Layer.empty,
    ),
    request,
    layerBoxSerialization,
  );
  for (const [name, value] of answer.headers) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(answer.body, { status: answer.status, headers });
}
