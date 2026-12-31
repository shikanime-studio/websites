import type { BrowserContext, Route } from "@playwright/test";
import type { Entry } from "@shikanime-studio/vfs";
import type { Rpc, RpcGroup } from "effect/rpc";
import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import {
  BoxAccess,
  BoxCaller,
  BoxRpcs,
  layerBoxSerialization,
  RpcPath,
} from "@shikanime-studio/boites-sdk/boxes";
import { developmentSite } from "@shikanime-studio/design/ports";
import { NotAllowed } from "@shikanime-studio/foundation/access/contract";
import { BoitesAccessRpcs } from "@shikanime-studio/foundation/boites/contract";
import { CurrentUser, SignedIn } from "@shikanime-studio/sdk/session";
import { Full, NotFound } from "@shikanime-studio/vfs";
import { Effect, Layer, Stream } from "effect";
import { toWebHandler } from "effect/http/HttpEffect";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { unaskedCalls } from "../../src/testings/boites";

/** The files that someone has in Boites, by their way there. */

const AccessCalls = /\/rpc\/boites\/?$/;
const person = { id: "me", name: "Me", email: "me@example.com", image: null };
const Headers = {
  "access-control-allow-origin": developmentSite("transfert"),
  "access-control-allow-credentials": "true",
  "access-control-allow-headers": "content-type, authorization",
};

/** Not `answerRpc`, which asks Vite whether the devtools are on. */
const answerCall = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<
    Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>
  >,
  request: Request,
  serialization = RpcSerialization.layerJson,
) =>
  toWebHandler(
    Effect.gen(function* () {
      const services = yield* Layer.build(Layer.merge(handlers, serialization));
      return yield* yield* Effect.provide(
        RpcServer.toHttpEffect(group),
        services,
      );
    }),
  )(request);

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

const unasked = () => Effect.die("Transfert does not ask for this");

export class FakeBoites {
  /** Whether they let Transfert open their files. */
  isAllowed = true;
  /** Whether there is room for more. */
  hasRoom = true;
  /** Of every file, as only the real Boites tells them apart. */
  readonly #revision = randomUUID();
  readonly #files: ReadonlyMap<string, Uint8Array>;

  /** Folders are made on the way to a file. */
  constructor(files: Readonly<Record<string, Uint8Array>>) {
    this.#files = new Map(Object.entries(files));
  }

  async serve(context: BrowserContext) {
    await context.route(AccessCalls, async (route) =>
      fulfill(
        route,
        await answerCall(BoitesAccessRpcs, this.#access(), requestOf(route)),
      ),
    );
    const site = `${developmentSite("boites")}${RpcPath}/`;
    await context.route(site, async (route) =>
      route.request().method() === "OPTIONS"
        ? route.fulfill({ status: 204, headers: Headers })
        : fulfill(
            route,
            await answerCall(
              ...([BoxRpcs, this.#boxes, requestOf(route)] as const),
              layerBoxSerialization,
            ),
            Headers,
          ),
    );
  }

  readonly #access = () =>
    Layer.merge(
      BoitesAccessRpcs.toLayer({
        access: () =>
          this.isAllowed
            ? Effect.succeed({ token: "token", lasts: 0, person: "someone" })
            : Effect.fail(new NotAllowed()),
      }),
      Layer.succeed(SignedIn, (call) =>
        Effect.provideService(call, CurrentUser, person),
      ),
    );

  /** What is right in a folder. An id is the way there, without slashes. */
  #within(folder: string): readonly Entry[] {
    const before = folder === "root" ? "" : `${folder}~`;
    const found = new Map<string, Entry>();
    for (const [way, bytes] of this.#files) {
      const id = way.replaceAll("/", "~");
      if (!id.startsWith(before)) continue;
      const [name = "", ...more] = id.slice(before.length).split("~");
      const own = `${before}${name}`;
      found.set(
        own,
        more.length > 0
          ? { kind: "folder", id: own, name }
          : {
              ...{ kind: "file", id: own, name, size: bytes.length },
              ...{ modifiedAt: 1, revision: this.#revision },
            },
      );
    }
    return [...found.values()];
  }

  readonly #boxes = Layer.merge(
    BoxRpcs.toLayer({
      ...unaskedCalls,
      makeFolder: ({ id, name }) =>
        Effect.succeed({ kind: "folder" as const, id, name }),
      begin: () =>
        this.hasRoom
          ? Effect.die("No test sends files to it")
          : Effect.fail(new Full()),
      ...{ cancel: () => Effect.void, remove: () => Effect.void },
      erase: () => Effect.void,
      ...{ box: unasked, keep: unasked, showKept: unasked, letGo: unasked },
      list: ({ id }) => Effect.succeed(this.#within(id)),
      stat: ({ id }) => {
        const above = id.includes("~")
          ? id.slice(0, id.lastIndexOf("~"))
          : "root";
        const found = this.#within(above).find((entry) => entry.id === id);
        return found
          ? Effect.succeed(found)
          : Effect.fail(new NotFound({ id }));
      },
      read: ({ id }) => {
        const bytes = this.#files.get(id.replaceAll("~", "/"));
        return bytes
          ? Stream.succeed(new Uint8Array(bytes))
          : Stream.fail(new NotFound({ id }));
      },
    }),
    Layer.succeed(BoxAccess, (call) =>
      Effect.provideService(call, BoxCaller, {
        ...{ app: "transfert", person: "someone" },
      }),
    ),
  );
}
