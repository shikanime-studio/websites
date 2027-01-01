import { Effect, Fiber } from "effect";

interface Work<A> {
  readonly fiber: Fiber.Fiber<A, unknown>;
  waiting: number;
}

/**
 * Does one thing at a time for each name, for all who want it meanwhile. It
 * belongs to none of them: it goes on while anyone waits, whoever was first,
 * and stops once nobody does. When it fails, the others try for themselves.
 */
export const sharedByName = <A>() => {
  const all = new Map<string, Work<A>>();
  const forget = (name: string, work: Work<A>) => {
    if (all.get(name) === work) all.delete(name);
  };
  const leave = (name: string, work: Work<A>) =>
    Effect.suspend(() => {
      work.waiting--;
      if (work.waiting > 0) return Effect.void;
      forget(name, work);
      return Fiber.interrupt(work.fiber);
    });

  const begin = <E, R>(name: string, effect: Effect.Effect<A, E, R>) =>
    Effect.acquireUseRelease(
      Effect.map(Effect.forkDetach(effect), (fiber) => {
        const work: Work<A> = { fiber, waiting: 1 };
        all.set(name, work);
        return { fiber, work };
      }),
      ({ fiber }) => Fiber.join(fiber),
      ({ work }) => leave(name, work),
    );
  const join = (name: string, work: Work<A>) =>
    Effect.acquireUseRelease(
      Effect.sync(() => void work.waiting++),
      () => Fiber.join(work.fiber),
      () => leave(name, work),
    );

  const share = <E, R>(
    name: string,
    effect: Effect.Effect<A, E, R>,
  ): Effect.Effect<A, E, R> =>
    Effect.suspend(() => {
      const work = all.get(name);
      if (!work) return begin(name, effect);
      return Effect.catch(join(name, work), () => {
        forget(name, work);
        return share(name, effect);
      });
    });
  return share;
};
