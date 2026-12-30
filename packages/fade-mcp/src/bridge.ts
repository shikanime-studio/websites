import type { Socket } from "effect/socket/Socket";
import type { Answer, ToldTool } from "./messages";
import type { Request } from "./page";
import {
  Context,
  Deferred,
  Effect,
  Layer,
  Schema,
  SubscriptionRef,
} from "effect";
import { ToBridgeSchema, ToPageSchema, WireVersion } from "./messages";
import { isProven, makeNonce, prove } from "./pairing";
import { talk } from "./talk";

/** No tab of Fade is connected, or it closed before it answered. */
export class PageAway extends Schema.TaggedError<PageAway>()("PageAway", {}) {}

/** Fade is there, and says why it cannot do this. */
export class PageFailed extends Schema.TaggedError<PageFailed>()("PageFailed", {
  message: Schema.String,
}) {}

type Success = Extract<Answer, { _tag: "answer" }>;

interface Page {
  readonly ask: (request: Request) => Effect.Effect<Answer, PageAway>;
  readonly replace: Effect.Effect<void>;
}

const HandshakeTime = "10 seconds";
const AnswerTime = "60 seconds";

/** The one tab of Fade that answers, which is the last that connected. */
export class Bridge extends Context.Service<
  Bridge,
  {
    readonly ask: (
      request: Request,
    ) => Effect.Effect<Success, PageAway | PageFailed>;
    /** Go along with a connection until it closes. */
    readonly attach: (socket: Socket) => Effect.Effect<void>;
    /**
     * What the tab said last that it adds to the tools. It stays when the tab
     * goes, so that they do not come and go with every refresh.
     */
    readonly told: SubscriptionRef.SubscriptionRef<readonly ToldTool[]>;
  }
>()("@shikanime-studio/fade-mcp/Bridge") {
  static readonly layer = (code: string) =>
    Layer.effect(
      Bridge,
      Effect.gen(function* () {
        const told = yield* SubscriptionRef.make<readonly ToldTool[]>([]);
        let current: Page | null = null;

        const attach = Effect.fnUntraced(function* (socket: Socket) {
          const { receive, send } = yield* talk(
            socket,
            ToBridgeSchema,
            ToPageSchema,
          );
          const bridge = yield* makeNonce;
          yield* send({ _tag: "hello", version: WireVersion, nonce: bridge });
          const first = yield* Effect.timeout(receive, HandshakeTime);
          if (first._tag !== "prove") return;
          const nonces = { bridge, page: first.nonce };
          if (!(yield* isProven(code, "page", nonces, first.proof))) {
            yield* send({ _tag: "refused" });
            return;
          }
          const proof = yield* prove(code, "bridge", nonces);
          yield* send({ _tag: "welcome", proof });

          const waiting = new Map<
            number,
            Deferred.Deferred<Answer, PageAway>
          >();
          const replaced = yield* Deferred.make<void>();
          let last = 0;
          const page: Page = {
            ask: (request) =>
              Effect.gen(function* () {
                const id = ++last;
                const answer = yield* Deferred.make<Answer, PageAway>();
                waiting.set(id, answer);
                return yield* send({ _tag: "call", id, ...request }).pipe(
                  Effect.mapError(() => new PageAway()),
                  Effect.andThen(Deferred.await(answer)),
                  Effect.ensuring(Effect.sync(() => waiting.delete(id))),
                );
              }),
            replace: Effect.asVoid(Deferred.succeed(replaced, undefined)),
          };
          yield* Effect.suspend(() => {
            const before = current;
            current = page;
            return before?.replace ?? Effect.void;
          });

          const listen = Effect.forever(
            Effect.flatMap(receive, (message) => {
              switch (message._tag) {
                case "prove":
                  return Effect.void;
                case "tools":
                  return SubscriptionRef.set(told, message.tools);
                default: {
                  const answer = waiting.get(message.id);
                  return answer
                    ? Deferred.succeed(answer, message)
                    : Effect.void;
                }
              }
            }),
          );
          const leave = Effect.andThen(
            Deferred.await(replaced),
            send({ _tag: "replaced" }),
          );
          yield* Effect.raceFirst(listen, leave).pipe(
            Effect.ensuring(
              Effect.suspend(() => {
                if (current === page) current = null;
                return Effect.forEach([...waiting.values()], (answer) =>
                  Deferred.fail(answer, new PageAway()),
                );
              }),
            ),
          );
        });

        return Bridge.of({
          told,
          // A tab that closes is no error, and there is nobody else to tell.
          attach: (socket) => Effect.ignore(Effect.scoped(attach(socket))),
          ask: Effect.fnUntraced(function* (request) {
            const page = current;
            if (!page) return yield* new PageAway();
            const answer = yield* page.ask(request).pipe(
              Effect.timeoutOrElse({
                duration: AnswerTime,
                orElse: () =>
                  Effect.fail(
                    new PageFailed({
                      message: "Fade took too long to answer.",
                    }),
                  ),
              }),
            );
            if (answer._tag === "failure") {
              return yield* new PageFailed({ message: answer.message });
            }
            return answer;
          }),
        });
      }),
    );
}
