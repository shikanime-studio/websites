import { Deferred, Effect } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { Task } from "./task";
import { useTask } from "./use-task";

type Answer = Deferred.Deferred<void, string>;

/** A button that waits for an answer, and what it says of it. */
function Asking({ answer, name }: { answer: Answer; name: string }) {
  const { forget, run, task } = useTask();
  const said = Task.$match(task, {
    Idle: () => "idle",
    Running: () => "running",
    Done: () => "done",
    Failed: () => "failed",
  });
  return (
    <section aria-label={name}>
      <button
        type="button"
        onClick={() => void run(Effect.orDie(Deferred.await(answer)), () => "")}
      >
        Ask
      </button>
      <button type="button" onClick={forget}>
        Forget
      </button>
      <output>{said}</output>
    </section>
  );
}

const pressedIn = (name: string) => {
  const part = page.getByRole("region", { name, exact: true });
  return {
    press: (button: string) =>
      part.getByRole("button", { name: button }).click(),
    said: expect.element(part.getByRole("status")),
  };
};

it("waits in the part that was pressed, and says how it ended there", async () => {
  await fc.assert(
    fc.asyncProperty(fc.boolean(), async (isDone) => {
      await cleanup();
      const answer = Deferred.makeUnsafe<void, string>();
      await render(
        <>
          <Asking answer={answer} name="one" />
          <Asking answer={answer} name="other" />
        </>,
      );
      const one = pressedIn("one");
      await one.press("Ask");
      await one.said.toHaveTextContent("running");
      // What goes on is not stopped, as it may have changed something already.
      await one.press("Forget");
      await one.said.toHaveTextContent("running");
      Effect.runSync(
        isDone
          ? Deferred.succeed(answer, undefined)
          : Deferred.fail(answer, ""),
      );
      await one.said.toHaveTextContent(isDone ? "done" : "failed");
      await pressedIn("other").said.toHaveTextContent("idle");
      await one.press("Forget");
      await one.said.toHaveTextContent("idle");
    }),
    { numRuns: 5, endOnFailure: true },
  );
});

it("says nothing of what was stopped", async () => {
  await cleanup();
  const answer = Deferred.makeUnsafe<void, string>();
  await render(<Asking answer={answer} name="one" />);
  const one = pressedIn("one");
  await one.press("Ask");
  await one.said.toHaveTextContent("running");
  Effect.runSync(Deferred.interrupt(answer));
  await one.said.toHaveTextContent("idle");
});
