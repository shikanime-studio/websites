import type { OpenBox, Store } from "./store";
import { answerRpc } from "@shikanime-studio/app/rpc-server";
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
import { describeBox, openBox } from "./boxes";
import { changesSince } from "./changes";
import { readRevision } from "./contents";
import { list, makeFolder, read, remove, stat } from "./entries";
import { keep, letGo } from "./keeps";
import { begin, cancel, fill, finish } from "./uploads";

export interface BoitesOptions extends Store {
  /** Which app asks and for whom, or null for what Accounts did not sign. */
  readonly callerOf: (
    headers: Headers,
  ) => Promise<{ readonly app: string; readonly subject: string } | null>;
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

  return boxGroup.toLayer({
    box: ({ box }) => inBox(box, (open) => describeBox(store, open)),
    makeBox: ({ box }) =>
      Effect.gen(function* () {
        const made = yield* openBox(store, yield* BoxCaller, box, "make");
        return yield* describeBox(store, made);
      }),
    changes: ({ box, since }) =>
      inBox(box, (open) => changesSince(store, open, since)),
    list: ({ box, id }) => inBox(box, (open) => list(store, open, id)),
    makeFolder: ({ box, id, ...what }) =>
      inBox(box, (open) => makeFolder(store, open, id, what)),
    stat: ({ box, id }) => inBox(box, (open) => stat(store, open, id)),
    remove: ({ box, id }) => inBox(box, (open) => remove(store, open, id)),
    read: ({ box, id, ...part }) =>
      Stream.unwrap(inBox(box, (open) => read(store, open, id, part))),
    begin: ({ box, id, what }) =>
      inBox(box, (open) => begin(store, open, id, what)),
    fill: ({ box, id, part, bytes }) =>
      inBox(box, (open) => fill(store, open, { id, part }, bytes)),
    finish: ({ box, id }) => inBox(box, (open) => finish(store, open, id)),
    cancel: ({ box, id }) => inBox(box, (open) => cancel(store, open, id)),
    keep: ({ box, id, revisions }) =>
      inBox(box, (open) => keep(store, open, id, revisions)),
    letGo: ({ box, id }) => inBox(box, (open) => letGo(store, open, id)),
    readRevision: ({ box, id, ...part }) =>
      Stream.unwrap(inBox(box, (open) => readRevision(store, open, id, part))),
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
      const { app, subject: person } = caller;
      return yield* Effect.provideService(call, BoxCaller, { app, person });
    }),
  );

/**
 * One call of an app, from its server or from its page. Only what Accounts
 * signed counts, and never a cookie, so a page can't ask for more than it has.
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
