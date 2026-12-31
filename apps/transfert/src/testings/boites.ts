import type { Keep } from "../lib/boites/keeping";
import {
  BoxAccess,
  BoxCaller,
  Boxes,
  BoxRpcs,
} from "@shikanime-studio/boites-sdk/boxes";
import { Denied, NotFound, Unavailable } from "@shikanime-studio/vfs";
import { Effect, Layer, Stream } from "effect";
import { RpcTest } from "effect/rpc";
import { letGoOf } from "../lib/boites/keeping";

const unasked = () => Effect.die("Transfert does not ask for this");
const unread = () => Stream.die("Transfert does not ask for this");

/** What Transfert asks of Boites in no test. */
export const unaskedCalls = {
  ...{ makeBox: unasked, pass: unasked, changes: unasked, move: unasked },
  ...{ bin: unasked, putBack: unasked, erase: unasked, remove: unasked },
  ...{ makeFolder: unasked, begin: unasked, fill: unasked, finish: unasked },
  ...{ cancel: unasked, readRevision: unread },
};

/** Boites with these files of the sender, by their revisions. */
export class TestBoites {
  isAway = false;
  /** What it keeps, by the id that it was asked with. */
  readonly kept = new Map<string, readonly string[]>();
  /** What was erased for good, by its id. */
  readonly erased: (string | undefined)[] = [];
  readonly #box = crypto.randomUUID();
  readonly #sizes: ReadonlyMap<string, number>;

  constructor(sizes: ReadonlyMap<string, number>) {
    this.#sizes = sizes;
  }

  /** Nothing is asked of it while it is away. */
  readonly #answer = <A, E>(
    answer: Effect.Effect<A, E>,
  ): Effect.Effect<A, E | Unavailable> =>
    Effect.andThen(
      Effect.suspend(() =>
        this.isAway
          ? Effect.fail(new Unavailable({ message: "away" }))
          : Effect.void,
      ),
      answer,
    );

  readonly #sizeOf = (revision: string) => {
    const size = this.#sizes.get(revision);
    return size === undefined
      ? Effect.fail(new NotFound({ id: revision }))
      : Effect.succeed({ revision, size });
  };

  readonly #keep = (id: string, revisions: readonly string[]) =>
    Effect.tap(Effect.forEach(revisions, this.#sizeOf), () =>
      Effect.sync(() => this.kept.set(id, revisions)),
    );

  readonly #handlers = BoxRpcs.toLayer({
    ...unaskedCalls,
    ...{ list: unasked, stat: unasked, read: unread },
    box: () =>
      this.#answer(
        Effect.succeed({
          ...{ id: this.#box, storage: "studio" as const },
          ...{ used: 0, quota: null },
        }),
      ),
    keep: ({ id, revisions }) => this.#answer(this.#keep(id, revisions)),
    showKept: ({ id }) =>
      this.#answer(
        Effect.suspend(() =>
          this.kept.has(id)
            ? Effect.succeed({ token: `pass-${id}`, lasts: 1000 })
            : Effect.fail(new Denied()),
        ),
      ),
    erase: ({ id }) =>
      this.#answer(
        Effect.sync(() => {
          this.erased.push(id);
        }),
      ),
    letGo: ({ id }) =>
      this.#answer(
        Effect.sync(() => {
          this.kept.delete(id);
        }),
      ),
  });

  readonly #access = Layer.succeed(BoxAccess, (call) =>
    Effect.provideService(call, BoxCaller, {
      ...{ app: "transfert", person: "someone" },
    }),
  );

  readonly layer = Layer.effect(Boxes, RpcTest.makeClient(BoxRpcs)).pipe(
    Layer.provide([this.#handlers, this.#access]),
  );

  readonly letGo = (keep: Keep) =>
    letGoOf(keep).pipe(Effect.provide(this.layer));
}
