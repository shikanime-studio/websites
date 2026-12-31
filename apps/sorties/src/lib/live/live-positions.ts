import type { Seated } from "./live-answers";
import { refusalOfSocket } from "@shikanime-studio/std/web-socket";
// eslint-disable-next-line platform/host-import -- The room is a part of the host.
import { DurableObject } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { Effect, Layer, ManagedRuntime, Option } from "effect";
import { askRoom, openDatabase } from "../../platform";
import * as schema from "../../schema";
import { identity } from "../auth";
import { LIVE_POLICY, PAGE_POLICY } from "../config";
import { membersOf } from "../database";
import { decided } from "../decided";
import { Teller } from "../news/news";
import { tell } from "../news/tell";
import { roomPolicy } from "../policy";
import { telemetry } from "../telemetry";
import { answerSocket } from "./answer-socket";
import { liveTokenOf } from "./live-door";
import { LiveRoom, makeRoom } from "./room";

const policy = Effect.runSync(decided(roomPolicy));

const sortieOf = async (token: string) => {
  const [sortie] = await openDatabase()
    .select()
    .from(schema.sorties)
    .where(eq(schema.sorties.shareToken, token))
    .limit(1);
  return sortie;
};

/** Who sent these headers, if they are on the sortie. */
async function seatedBy(
  headers: Headers,
  token: string,
): Promise<Seated | null> {
  const [user, sortie] = await Promise.all([
    identity.userOf(headers),
    sortieOf(token),
  ]);
  if (!user || !sortie) return null;
  const members = await membersOf(openDatabase(), sortie);
  const others = members.flatMap(({ id }) => (id === user.id ? [] : [id]));
  return others.length < members.length ? { user, sortie, others } : null;
}

const services = Layer.mergeAll(
  telemetry,
  Layer.effect(LiveRoom, makeRoom({ ...policy, ...LIVE_POLICY })),
  Layer.succeed(Teller, (userIds, news) =>
    Effect.sync(() => tell(userIds, news)),
  ),
);

/**
 * The room of one sortie: everyone who follows it is connected to this one
 * object, so that what one of them sends reaches the others at once.
 *
 * It keeps nothing in its storage. A new version of the app closes every
 * socket, and the pages then connect and say where they are again.
 */
export class LivePositions extends DurableObject {
  readonly #room = ManagedRuntime.make(services);
  #pages = 0;

  override fetch(request: Request): Response {
    const token = liveTokenOf(new URL(request.url).pathname);
    if (Option.isNone(token)) return new Response(null, { status: 404 });
    if (this.#pages >= policy.mostPages)
      return new Response(null, { status: 503 });
    const { 0: page, 1: socket } = new WebSocketPair();
    const headers = new Headers(request.headers);
    const answering = Effect.gen(function* () {
      // Who leaves the sortie, or signs out, is not on it for much longer.
      const seated = yield* Effect.cachedWithTTL(
        Effect.promise(() => seatedBy(headers, token.value)),
        policy.seatKeptFor,
      );
      yield* answerSocket(
        socket,
        { connection: crypto.randomUUID(), seated },
        { ...policy, ...PAGE_POLICY },
      );
    }).pipe(
      Effect.catchCause((cause) => Effect.logWarning("A page is lost", cause)),
      Effect.ensuring(
        Effect.sync(() => {
          this.#pages -= 1;
          socket.close();
        }),
      ),
    );
    this.#pages += 1;
    this.#room.runFork(answering);
    return new Response(null, { status: 101, webSocket: page });
  }
}

/** Brings a page to the room of its sortie, or null if that is not asked. */
export async function answerLive(request: Request): Promise<Response | null> {
  const token = liveTokenOf(new URL(request.url).pathname);
  if (Option.isNone(token)) return null;
  const refusal = refusalOfSocket(request);
  if (refusal) return refusal;
  // An object is made for whatever is asked, so it has to be a real sortie.
  const sortie = await sortieOf(token.value);
  if (!sortie) return new Response(null, { status: 404 });
  return askRoom(sortie.id, request);
}
