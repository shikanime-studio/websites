import type { Arbitrary } from "fast-check";
import { test } from "@playwright/test";
import { sample } from "fast-check";

/**
 * Something new to say in a browser test, as a person would each time. What
 * was said is shown when the test fails, so that the failure can be repeated.
 */
export async function generated<T>(
  what: string,
  arbitrary: Arbitrary<T>,
): Promise<T> {
  const [value] = await sample(arbitrary, { numRuns: 1 });
  if (value === undefined) throw new Error(`Nothing was drawn for "${what}"`);
  await test.info().attach(what, {
    body: JSON.stringify(value),
    contentType: "text/plain",
  });
  return value;
}
