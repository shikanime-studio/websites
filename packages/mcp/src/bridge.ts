import type { Duration } from "effect";
import type { Socket } from "effect/socket/Socket";
import type { ToolApp } from "./apps";
import type { BridgePolicy } from "./lib/policy";
import type { Answer, ToBridge, ToldTool, ToPage } from "./messages";
import type { Request } from "./page";
import type { Talk } from "./talk";
import {
  Context,
  Deferred,
  Effect,
  Layer,
  Record,
  Schema,
  SubscriptionRef,
} from "effect";
import { apps } from "./apps";
import { ToBridgeSchema, ToPageSchema, WireVersion } from "./messages";
import { isProven, makeNonce, prove } from "./pairing";
import { talk } from "./talk";

/** No tab of the app is connected, or it closed before it answered. */
export class PageAway extends Schema.TaggedError<PageAway>()("PageAway", {}) {}

/** The app is there, and says why it cannot do this. */
export class PageFailed extends Schema.TaggedError<PageFailed>()("PageFailed", {
  message: Schema.String,
}) {}

type Success = Extract<Answer, { _tag: "answer" }>;

interface Page {
  readonly ask: (request: Request) => Effect.Effect<Answer, PageAway>;
  readonly replace: Effect.Effect<void>;
}

type Told = SubscriptionRef.SubscriptionRef<readonly ToldTool[]>;

/** The code that a tab has to know, and how long one is waited for. */
export interface BridgeOptions extends Pick<
  BridgePolicy,
  "greeting" | "answer"
> {
  readonly code: string;
}

/** The one tab of an app that answers, which is the last that connected. */
export interface AppBridge {
  readonly ask: (
    request: Request,
  ) => Effect.Effect<Success, PageAway | PageFailed>;
  /** Go along with a connection until it closes. */
  readonly attach: (socket: Socket) => Effect.Effect<void>;
  /**
   * What the tab said last that it adds to the tools. It stays when the tab
   * goes, so that they do not come and go with every refresh.
   */
  readonly told: Told;
}

type WithPage = Talk<ToBridge, ToPage>;

/** What was asked of a tab and not answered yet, by the number of the call. */
type Waiting = Map<number, Deferred.Deferred<Answer, PageAway>>;

/** Whether the other side knows the code. It hears that this one does too. */
const greet = Effect.fnUntraced(function* (
  { code, greeting }: Omit<BridgeOptions, "answer">,
  { receive, send }: WithPage,
) {
  const bridge = yield* makeNonce;
  yield* send({ _tag: "hello", version: WireVersion, nonce: bridge });
  const first = yield* Effect.timeout(receive, greeting);
  if (first._tag !== "prove") return false;
  const nonces = { bridge, page: first.nonce };
  if (!(yield* isProven(code, "page", nonces, first.proof))) {
    yield* send({ _tag: "refused" });
    return false;
  }
  const proof = yield* prove(code, "bridge", nonces);
  yield* send({ _tag: "welcome", proof });
  return true;
});

/** Asks a tab, each time under a number of its own. */
function askThrough(
  { send }: WithPage,
  waiting: Waiting,
): (request: Request) => Effect.Effect<Answer, PageAway> {
  let last = 0;
  return Effect.fnUntraced(function* (request) {
    const id = ++last;
    const answer = yield* Deferred.make<Answer, PageAway>();
    waiting.set(id, answer);
    return yield* send({ _tag: "call", id, ...request }).pipe(
      Effect.mapError(() => new PageAway()),
      Effect.andThen(Deferred.await(answer)),
      Effect.ensuring(Effect.sync(() => waiting.delete(id))),
    );
  });
}

/** Takes in what a tab says, for as long as it is there. */
const listen = ({ receive }: WithPage, waiting: Waiting, told: Told) =>
  Effect.forever(
    Effect.flatMap(receive, (message) => {
      switch (message._tag) {
        case "here":
        case "prove":
          return Effect.void;
        case "tools":
          return SubscriptionRef.set(told, message.tools);
        default: {
          const answer = waiting.get(message.id);
          return answer ? Deferred.succeed(answer, message) : Effect.void;
        }
      }
    }),
  );

/** Nobody answers these any more. */
const giveUp = (waiting: Waiting) =>
  Effect.forEach([...waiting.values()], (answer) =>
    Deferred.fail(answer, new PageAway()),
  );

/** Holds the last tab that connected, and lets the one before it go. */
function createSeat() {
  let current: Page | null = null;
  return {
    taken: Effect.sync(() => current),
    take: (page: Page) =>
      Effect.suspend(() => {
        const before = current;
        current = page;
        return before?.replace ?? Effect.void;
      }),
    leave: (page: Page) =>
      Effect.sync(() => {
        if (current === page) current = null;
      }),
  };
}

/** What a tab answers, unless it says why not, or takes too long. */
export const askPage = Effect.fnUntraced(function* (
  page: Pick<Page, "ask">,
  request: Request,
  { title, wait }: { readonly title: string; readonly wait: Duration.Input },
) {
  const message = `${title} took too long to answer.`;
  const answer = yield* page.ask(request).pipe(
    Effect.timeoutOrElse({
      duration: wait,
      orElse: () => Effect.fail(new PageFailed({ message })),
    }),
  );
  if (answer._tag === "failure") {
    return yield* new PageFailed({ message: answer.message });
  }
  return answer;
});

const makeAppBridge = Effect.fnUntraced(function* (
  { answer, ...greeting }: BridgeOptions,
  title: string,
): Effect.fn.Return<AppBridge> {
  const told: Told = yield* SubscriptionRef.make<readonly ToldTool[]>([]);
  const seat = createSeat();

  const attach = Effect.fnUntraced(function* (socket: Socket) {
    const connection = yield* talk(socket, ToBridgeSchema, ToPageSchema);
    if (!(yield* greet(greeting, connection))) return;
    const waiting: Waiting = new Map();
    const replaced = yield* Deferred.make<void>();
    const page: Page = {
      ask: askThrough(connection, waiting),
      replace: Effect.asVoid(Deferred.succeed(replaced, undefined)),
    };
    yield* seat.take(page);
    const leave = Effect.andThen(
      Deferred.await(replaced),
      connection.send({ _tag: "replaced" }),
    );
    yield* Effect.raceFirst(listen(connection, waiting, told), leave).pipe(
      Effect.ensuring(
        Effect.andThen(
          seat.leave(page),
          Effect.suspend(() => giveUp(waiting)),
        ),
      ),
    );
  });

  return {
    told,
    // A tab that closes is no error, and there is nobody else to tell.
    attach: (socket) => Effect.ignore(Effect.scoped(attach(socket))),
    ask: Effect.fnUntraced(function* (request) {
      const page = yield* seat.taken;
      if (!page) return yield* new PageAway();
      return yield* askPage(page, request, { title, wait: answer });
    }),
  };
});

/** The apps, side by side: a tab of one never takes the place of another's. */
export class Bridge extends Context.Service<
  Bridge,
  Readonly<Record<ToolApp, AppBridge>>
>()("@shikanime-studio/mcp/Bridge") {
  static readonly layer = (options: BridgeOptions) =>
    Layer.effect(
      Bridge,
      Effect.all(
        Record.map(apps, ({ title }) => makeAppBridge(options, title)),
      ),
    );
}
