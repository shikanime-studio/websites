import { Cause, Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { actionOf, actionOfResult, Task, taskOf } from "./task";

/** How something ended, and what a page then shows. */
const ending = fc.oneof(
  fc.anything().map((value) => ({
    exit: Exit.succeed(value),
    shown: Task.Done(),
  })),
  fc.string().map((why) => ({
    exit: Exit.fail(why),
    shown: Task.Failed({ why }),
  })),
  fc.constant({ exit: Exit.failCause(Cause.interrupt()), shown: Task.Idle() }),
);

it("shows how it ended", async () => {
  await fc.assert(
    fc.property(ending, ({ exit, shown }) => {
      expect(taskOf(AsyncResult.fromExit(exit))).toEqual(shown);
    }),
  );
});

it("shows only the wait while it goes on, whatever came before", async () => {
  await fc.assert(
    fc.property(ending, ({ exit }) => {
      const again = AsyncResult.waiting(AsyncResult.fromExit(exit));
      expect(taskOf(again)).toEqual(Task.Running());
    }),
  );
  expect(taskOf(AsyncResult.initial())).toEqual(Task.Idle());
  expect(taskOf(AsyncResult.initial(true))).toEqual(Task.Running());
});

it("shows the same on a button, whether its words are known or not", async () => {
  const results = fc
    .tuple(ending, fc.boolean())
    .map(([{ exit }, isWaiting]) =>
      AsyncResult.fromExit(exit).pipe((result) =>
        isWaiting ? AsyncResult.waiting(result) : result,
      ),
    );
  await fc.assert(
    fc.property(results, (result) => {
      expect(actionOfResult(result)).toBe(actionOf(taskOf(result)));
    }),
  );
});
