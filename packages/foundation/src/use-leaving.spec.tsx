import { ToastViewport } from "@astryxdesign/core/Toast";
import { Deferred, Effect } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { useLeaving } from "./use-leaving";

type Answer = Deferred.Deferred<void, string>;

function Leaves({ answer }: { answer: Answer }) {
  const { isLeaving, leave } = useLeaving();
  return (
    <>
      <button
        type="button"
        onClick={() => void leave(Deferred.await(answer), (why) => why)}
      >
        Leave
      </button>
      <output aria-label="state">{isLeaving ? "leaving" : "here"}</output>
    </>
  );
}

it("waits until the other page is there, unless it says why not", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.boolean(),
      fc.stringMatching(/^[a-z]{12}$/),
      async (isOpen, why) => {
        await cleanup();
        const answer = Deferred.makeUnsafe<void, string>();
        await render(<Leaves answer={answer} />, { wrapper: ToastViewport });
        const said = expect.element(page.getByLabelText("state"));
        await said.toHaveTextContent("here");
        await page.getByRole("button", { name: "Leave" }).click();
        await said.toHaveTextContent("leaving");
        Effect.runSync(
          isOpen
            ? Deferred.succeed(answer, undefined)
            : Deferred.fail(answer, why),
        );
        if (!isOpen) await expect.element(page.getByText(why)).toBeVisible();
        await said.toHaveTextContent(isOpen ? "leaving" : "here");
      },
    ),
    { numRuns: 5, endOnFailure: true },
  );
});
