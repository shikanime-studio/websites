---
name: write-tests
description:
  Use to write, change, run or repair a test, with Vitest and fast-check, for a
  component, or with Playwright.
---

# Write a test

| What you changed                | Test                    | Runs with       |
| ------------------------------- | ----------------------- | --------------- |
| a function in `<module>.ts`     | `<module>.spec.ts` beside it | `pnpm test` |
| a component `<Name>.tsx`        | `<Name>.spec.tsx` beside it  | `pnpm test` |
| what a person does in the app   | `tests/e2e/<story>.spec.ts`  | `pnpm test:e2e` |
| what works without a connection | `tests/offline`              | `pnpm test:offline` |

Where `vitest.config.ts` has `componentTests`, files that end in `.spec.tsx` run
in a real browser, Chromium, also with `pnpm test`. The others run in Node.
Without a browser, run only those, and say in the pull request what was left
out:

```sh
pnpm -C apps/reiya exec vitest run --project node
```

An app with `moduleTests`, such as Support, has no component test yet. Before its
first one, put `componentTests()` there, as in `apps/reiya/vitest.config.ts`, and
add `@vitest/browser-playwright` and `vitest-browser-react` to its
`devDependencies`, both with `catalog:test`.

1. Write down what always holds, as one sentence. That is the name of the test.
2. Generate the input with fast-check. Do not choose examples.
3. Await `fc.assert`.

```ts
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { titleOf } from "./tickets";

it("never gives a title that is longer than asked", async () => {
  await fc.assert(
    fc.property(
      fc.string({ unit: "grapheme" }),
      fc.integer({ min: 1, max: 100 }),
      (message, longestTitle) => {
        const title = titleOf(message, { longestTitle });
        expect(Array.from(title).length).toBeLessThanOrEqual(longestTitle);
      },
    ),
  );
});
```

Laws to look for: reading back what was written gives the same, doing it twice
changes nothing more, the order does not matter, a limit is never passed,
nothing is lost. When there are few states, check them all with `it.each`.

## Write a component test

A component that shows different things needs one: a test of its function does
not see that it is shown. Test each state, and that nothing is shown when there
is nothing to say. Copy `apps/reiya/src/components/explore/FilterBar.spec.tsx`.

## Write a browser test

```ts
import { expect, test } from "@playwright/test";
import { whenAlive } from "@shikanime-studio/config/when-alive";

test("someone writes a ticket, and sees that it arrived", async ({ page }) => {
  await page.goto("/");
  await whenAlive(page);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("status")).toBeVisible();
});
```

- Find things by role and name, as a person does. Never by class.
- Draw names and texts with `generated` of `@shikanime-studio/config/generated`.
- Never wait for a time. `await expect(…)` waits by itself.
- Write the words of the screen in English in the test. It can't import
  `src/i18n`.
- No test may need the internet.

## Run less

```sh
pnpm test src/lib/tickets/tickets.spec.ts         # one file
pnpm test -t "never gives a title"                # one test
pnpm test:e2e tests/e2e/feedback.spec.ts          # one story
```

If Playwright finds no browser, run `pnpm exec playwright install chromium`. Run
the browser tests of one app at a time: they share ports.

## When a test fails

1. Read the counterexample and the seed that fast-check prints. The values are
   real: something breaks with them.
2. Find out which is wrong, the code or the law, and repair that one.
3. Never delete, skip or loosen a test to make it pass. If you can't repair it,
   stop, and say what fails.

## Test helpers

What several tests need is written once, in a `testings` folder: `src/testings`
for the tests beside the code, `tests/testings` for those of Playwright. A
module there is named after what it gives (`people.ts`, `tokens.ts`). What a
second workspace needs goes to `src/testings` of `packages/config`, with an
entry of its own: `databaseInMemory`, `changeRows`. What one test needs stays in
it.

Older helpers are a `<module>-fixture.ts` beside their module, until their
workspace is brought in line.
