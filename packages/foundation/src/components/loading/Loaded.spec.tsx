import { useAtomRefresh } from "@effect/atom-react";
import { Effect } from "effect";
import * as Atom from "effect/reactivity/Atom";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { nothingOwn } from "../../failure";
import { answering } from "../../testings/answers";
import { Loaded } from "./Loaded";
import { NotLoaded } from "./NotLoaded";

const word = fc.stringMatching(/^[a-z]{3,9}$/);
const answers = fc.array(fc.option(word), { minLength: 1, maxLength: 4 });

/** What is read, with a key beside it that reads it again at any time. */
function Shown({
  atom,
  keepsOlder,
}: {
  atom: ReturnType<typeof answering>;
  keepsOlder: boolean;
}) {
  const refresh = useAtomRefresh(atom);
  return (
    <>
      <Loaded
        atom={atom}
        failed={(unread) => <NotLoaded {...unread} own={nothingOwn} />}
        keepsOlder={keepsOlder}
      >
        {(text) => <output>{text}</output>}
      </Loaded>
      <button onClick={refresh} type="button">
        next
      </button>
    </>
  );
}

const says = (text: string | null) =>
  text === null
    ? expect.element(page.getByRole("alert")).toBeVisible()
    : expect.element(page.getByRole("status")).toHaveTextContent(text);

const press = (name: string) =>
  page.getByRole("button", { name, exact: true }).click();

it("waits before the first answer", async () => {
  await render(
    <Loaded
      atom={Atom.make(Effect.never)}
      failed={() => "failed"}
      waiting="waiting"
    >
      {() => "read"}
    </Loaded>,
  );
  await expect.element(page.getByText("waiting")).toBeVisible();
});

it("shows each answer, or why there is none with a way on", async () => {
  await fc.assert(
    fc.asyncProperty(answers, fc.boolean(), async (given, keepsOlder) => {
      await cleanup();
      await render(<Shown atom={answering(given)} keepsOlder={keepsOlder} />);
      let shown: string | null = null;
      for (const [at, answer] of given.entries()) {
        if (at > 0) await press(shown === null ? "Try again" : "next");
        shown = answer ?? (keepsOlder ? shown : null);
        await says(shown);
      }
    }),
    { numRuns: 8, endOnFailure: true },
  );
});
