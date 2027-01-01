import type { Gate } from "@shikanime-studio/modules";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { LiveModule } from "./live-modules";
import type { LiveShown } from "./live-shown";
import { Running } from "@shikanime-studio/modules";
import { Deferred, Effect, Stream } from "effect";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { editsRuntime } from "../edits/edit-session";
import { allowanceAtom, idOf, liveOnAtom } from "./live-modules";
import { primitivesFor } from "./live-primitives";
import { callerAtom, liveShownAtom, LiveState, Nothing } from "./live-shown";

/** Runs a module while it is on, and keeps what its panel shows. */

type Show = (change: Partial<LiveShown>) => void;

const showIn =
  (registry: AtomRegistry, id: string): Show =>
  (change) =>
    registry.update(liveShownAtom(id), (shown) => ({ ...shown, ...change }));

/** Puts the question in the panel, and keeps an "always". */
const askIn = (registry: AtomRegistry, id: string, show: Show) =>
  Effect.fnUntraced(function* (question: Gate.Question) {
    const reply = yield* Deferred.make<Gate.Answer>();
    show({ asked: { question, reply } });
    const answer = yield* Deferred.await(reply).pipe(
      Effect.ensuring(Effect.sync(() => show({ asked: null }))),
    );
    if (answer === "always") {
      const { capability } = question;
      registry.set(allowanceAtom, { id, capability, isAllowed: true });
    }
    return answer;
  });

const { beat, patience, within } = PAGE_POLICY.live;

const startIn = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  { source, declaration }: LiveModule,
  show: Show,
) {
  const { id } = declaration;
  return yield* Running.make(source, {
    ...{ beat, patience, within },
    primitives: yield* primitivesFor(registry, declaration, () =>
      registry.get(callerAtom(id)),
    ),
    kept: () => registry.get(allowanceAtom)[id] ?? [],
    ask: askIn(registry, id, show),
  });
});

/** Shows what comes of it until it stops. */
const follow = (running: Running.Running, show: Show) =>
  Effect.all(
    [
      Stream.runForEach(running.panel, (panel) =>
        Effect.sync(() => show({ panel, trouble: null })),
      ),
      Stream.runForEach(running.gate.changes, (answers) =>
        Effect.sync(() => show({ answers })),
      ),
      Stream.runForEach(running.troubles, (trouble) =>
        Effect.sync(() => show({ trouble })),
      ),
      running.stopped,
    ],
    { concurrency: "unbounded", discard: true },
  );

const moduleAtom = family((id: string) =>
  make((get) => get(liveOnAtom).find((live) => idOf(live) === id)),
);

/** Counts how often someone started it again. */
const startsAtom = family((_id: string) => keepAlive(make(0)));

/**
 * The module with this id, started when its panel is first on screen. It goes on
 * behind another tab, and stops once it is switched off, changed or deleted.
 */
const runningAtom = family((id: string) =>
  keepAlive(
    editsRuntime.atom((get) => {
      get(startsAtom(id));
      const live = get(moduleAtom(id));
      const show = showIn(get.registry, id);
      if (!live) return Effect.succeed(null);
      return Effect.gen(function* () {
        get.registry.set(liveShownAtom(id), Nothing);
        const running = yield* startIn(get.registry, live, show);
        yield* follow(running, show).pipe(
          Effect.catch(({ reason }) =>
            Effect.sync(() => show({ state: LiveState.Stopped({ reason }) })),
          ),
          Effect.forkScoped,
        );
        show({ state: LiveState.Running({ running }) });
        yield* running.start;
        return running;
      }).pipe(
        Effect.tapError(({ reason }) =>
          Effect.sync(() => show({ state: LiveState.Stopped({ reason }) })),
        ),
      );
    }),
  ),
);

/** Runs it for as long as Fade is open. Setting it starts it again. */
export const liveRunAtom = family((id: string) =>
  writable(
    (get) => get(runningAtom(id)),
    (ctx) => ctx.set(startsAtom(id), ctx.get(startsAtom(id)) + 1),
  ),
);
