import { useAtomSuspense } from "@effect/atom-react";
import { Effect } from "effect";
import * as Atom from "effect/reactivity/Atom";
import * as fc from "fast-check";
import { beforeEach, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { answering } from "../../testings/answers";
import { Part } from "./Part";

// React writes all that a part catches there.
beforeEach(() => void vi.spyOn(console, "error").mockReturnValue());

function Reads({ atom }: { atom: ReturnType<typeof answering> }) {
  return <output>{useAtomSuspense(atom).value}</output>;
}

it("shows its outline while something in it is read", async () => {
  const atom = Atom.make(Effect.never);
  await render(
    <Part waiting="waiting">
      <Reads atom={atom} />
    </Part>,
  );
  await expect.element(page.getByText("waiting")).toBeVisible();
});

it("fails by itself, and reads again until there is an answer", async () => {
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 0, max: 3 }), async (failures) => {
      await cleanup();
      const atom = answering([
        ...Array.from({ length: failures }, () => null),
        "read",
      ]);
      await render(
        <>
          <h1>Title</h1>
          <Part reads={[atom]}>
            <Reads atom={atom} />
          </Part>
        </>,
      );
      for (let left = failures; left > 0; left--) {
        await expect.element(page.getByRole("alert")).toBeVisible();
        await expect.element(page.getByRole("heading")).toBeVisible();
        await page.getByRole("button", { name: "Try again" }).click();
      }
      await expect.element(page.getByRole("status")).toHaveTextContent("read");
    }),
    { numRuns: 4, endOnFailure: true },
  );
});

it("shows what it is given where there is no room for words", async () => {
  const atom = answering([null]);
  await render(
    <Part failed="small" reads={[atom]}>
      <Reads atom={atom} />
    </Part>,
  );
  await expect.element(page.getByText("small")).toBeVisible();
  expect(page.getByRole("button").elements()).toHaveLength(0);
});
