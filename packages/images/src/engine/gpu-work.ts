import type { Scope } from "effect";
import type { Drawing } from "../output/drawing";
import type { Read } from "./file-drawing";
import type { Graphics } from "./graphics";
import type { Reader } from "./passes/deliver";
import type { Size } from "./passes/framing";
import { Effect, Stream } from "effect";
import { DrawFailed, messageOf, OutOfGpuMemory } from "../errors";

/** Asking things of the GPU, and hearing when it could not do them. */

export const drawFailed = (cause: unknown) =>
  new DrawFailed({ message: messageOf(cause) });

type Work<A> = Effect.Effect<A, DrawFailed | OutOfGpuMemory>;
type Run<A> = () => A | Promise<A>;

/** Without this, a texture that did not fit in memory would draw black. */
const attempt = <A>(
  { withErrors }: Graphics,
  run: Run<A>,
  discard: (result: A) => void,
): Work<A> =>
  Effect.tryPromise({
    try: () => withErrors("out-of-memory", run),
    catch: drawFailed,
  }).pipe(
    Effect.flatMap(({ result, error }) => {
      if (!error) return Effect.succeed(result);
      discard(result);
      return Effect.fail(new OutOfGpuMemory());
    }),
  );

/**
 * Runs work that takes memory, and once more after `makeRoom` gave back the
 * pictures that were kept to be faster, if there were any. They may be what the
 * memory went to, and one that did not fit is empty.
 */
export const createChecked =
  (graphics: Graphics, makeRoom: () => boolean) =>
  <A>(run: Run<A>, discard: (result: A) => void): Work<A> =>
    attempt(graphics, run, discard).pipe(
      Effect.catchTag("OutOfGpuMemory", (error) =>
        Effect.suspend(() =>
          makeRoom() ? attempt(graphics, run, discard) : Effect.fail(error),
        ),
      ),
    );

export type Checked = ReturnType<typeof createChecked>;

/** The same for what is held on the GPU, until the scope closes. */
export const createHeld =
  (checked: Checked) =>
  <A extends { readonly destroy: () => void }>(
    run: Run<A>,
  ): Effect.Effect<A, DrawFailed | OutOfGpuMemory, Scope.Scope> =>
    Effect.acquireRelease(
      checked(run, ({ destroy }) => destroy()),
      ({ destroy }) => Effect.sync(destroy),
    );

export type Held = ReturnType<typeof createHeld>;

const rowsOf = ({ next }: Reader) =>
  Stream.unfold(null, () =>
    Effect.tryPromise({ try: next, catch: drawFailed }).pipe(
      Effect.map((pixels) => (pixels ? ([pixels, null] as const) : undefined)),
    ),
  );

/** What is read of a picture on the GPU, as its rows are taken. */
export const drawingOf = (held: Held, own: Size, read: Read): Drawing => ({
  ...own,
  read: (look, size = own) =>
    Stream.unwrap(
      Effect.map(
        held(() => read(look, size)),
        rowsOf,
      ),
    ),
});
