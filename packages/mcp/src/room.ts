import type { Duration } from "effect";
import type { ToolApp } from "./apps";
import type { AppBridge } from "./bridge";
import type { Answer, ToldTool, ToPage } from "./messages";
import { Deferred, Effect, Option, Schema } from "effect";
import { apps } from "./apps";
import { askPage, PageAway } from "./bridge";
import { ToBridgeSchema, ToPageSchema } from "./messages";

/**
 * Where the open tab of an app and the assistants of one person meet, on the
 * server of the app. It passes on what is asked and answered, and keeps neither.
 */

/** A connection to a tab, as the platform of the server holds it. */
export interface RoomSocket {
  readonly send: (text: string) => void;
  readonly close: () => void;
}

export interface RoomOptions<Socket extends RoomSocket> {
  readonly app: ToolApp;
  /** How long a tab may take to answer. */
  readonly wait: Duration.Input;
  /**
   * The tabs that are connected now, the last one at the end. They outlive this
   * room, which the platform puts to sleep while nobody asks.
   */
  readonly tabs: () => readonly Socket[];
  /** Keeps what the tab adds to the tools, for when the room sleeps. */
  readonly onTold: (tools: readonly ToldTool[]) => Effect.Effect<void>;
}

export interface Room<Socket extends RoomSocket> extends Pick<
  AppBridge,
  "ask"
> {
  /** Takes a tab in, which has the others leave. */
  readonly join: (tab: Socket) => Effect.Effect<void>;
  /** Takes in what a tab says. */
  readonly hear: (tab: Socket, text: string) => Effect.Effect<void>;
  /** Nobody waits any more for what this tab was asked. */
  readonly leave: (tab: Socket) => Effect.Effect<void>;
}

const write = Schema.encodeSync(Schema.fromJsonString(ToPageSchema));
const read = Schema.decodeUnknownOption(Schema.fromJsonString(ToBridgeSchema));

/** A socket that is closing already says so, and then nobody is there. */
const say = (tab: RoomSocket, message: ToPage) =>
  Effect.try({
    try: () => tab.send(write(message)),
    catch: () => new PageAway(),
  });

/** Another tab is here now. */
const sendAway = (tab: RoomSocket) =>
  Effect.andThen(
    Effect.ignore(say(tab, { _tag: "replaced" })),
    Effect.sync(() => tab.close()),
  );

interface Waiting<Socket> {
  readonly tab: Socket;
  readonly answer: Deferred.Deferred<Answer, PageAway>;
}

const isOf =
  <Socket>(tab: Socket) =>
  (asked: Waiting<Socket>) =>
    asked.tab === tab;

/** Nobody will answer these any more. */
const giveUp = (asked: readonly Waiting<unknown>[]) =>
  Effect.forEach(asked, ({ answer }) => Deferred.fail(answer, new PageAway()), {
    discard: true,
  });

export function makeRoom<Socket extends RoomSocket>({
  app,
  wait,
  tabs,
  onTold,
}: RoomOptions<Socket>): Room<Socket> {
  const waiting = new Map<number, Waiting<Socket>>();
  let last = 0;

  const askTab = (tab: Socket): AppBridge["ask"] =>
    Effect.fnUntraced(function* (request) {
      const ask = Effect.fnUntraced(function* () {
        const id = ++last;
        const answer = yield* Deferred.make<Answer, PageAway>();
        waiting.set(id, { tab, answer });
        return yield* say(tab, { _tag: "call", id, ...request }).pipe(
          Effect.andThen(Deferred.await(answer)),
          Effect.ensuring(Effect.sync(() => waiting.delete(id))),
        );
      });
      return yield* askPage({ ask }, request, { title: apps[app].title, wait });
    });

  return {
    ask: (request) =>
      Effect.suspend(() => {
        const tab = tabs().at(-1);
        return tab ? askTab(tab)(request) : Effect.fail(new PageAway());
      }),

    join: (tab) =>
      Effect.forEach(
        tabs().filter((other) => other !== tab),
        sendAway,
        { discard: true },
      ),

    hear: (tab, text) =>
      Effect.suspend(() => {
        const message = Option.getOrNull(read(text));
        if (message?._tag === "tools") return onTold(message.tools);
        if (message?._tag !== "answer" && message?._tag !== "failure") {
          return Effect.void;
        }
        const asked = waiting.get(message.id);
        return asked?.tab === tab
          ? Effect.asVoid(Deferred.succeed(asked.answer, message))
          : Effect.void;
      }),

    leave: (tab) => giveUp([...waiting.values()].filter(isOf(tab))),
  };
}
