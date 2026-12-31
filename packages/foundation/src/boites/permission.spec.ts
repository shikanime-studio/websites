// @vitest-environment jsdom
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/AtomRegistry";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { boitesAccess } from "./access";
import { allowedAtom, openBoites } from "./permission";

vi.mock("./access", () => ({ boitesAccess: { pipe: vi.fn() } }));

beforeEach(() => vi.stubGlobal("close", vi.fn()));
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

/** The page of the window, and how it ended. */
async function end(search: string, access: Effect.Effect<unknown, unknown>) {
  vi.mocked(boitesAccess.pipe).mockImplementation(
    (...steps: ((one: unknown) => unknown)[]) =>
      steps.reduce((one, step) => step(one), access as unknown),
  );
  window.history.replaceState(null, "", `/boites${search}`);
  const registry = make();
  registry.mount(allowedAtom);
  await vi.waitFor(() =>
    expect(AsyncResult.isNotInitial(registry.get(allowedAtom))).toBe(true),
  );
  return registry.get(allowedAtom);
}
const missing = (_tag: string) => Effect.fail({ _tag });

it("tells the page that opened it, and closes", async () => {
  vi.stubGlobal("open", () => ({}));
  const opened = Effect.runPromise(openBoites);
  const ended = await end("?asked=NotAllowed", Effect.void);
  expect(AsyncResult.isSuccess(ended)).toBe(true);
  await opened;
  expect(window.close).toHaveBeenCalledTimes(1);
});

it.each([
  ["?error=refused", "NotAllowed"],
  ["?asked=NotAllowed&error=refused", "NotAllowed"],
  ["?asked=NotAllowed", "NotAllowed"],
  ["?asked=NotSignedIn", "NotSignedIn"],
])("does not ask for the same thing again after %s", async (search, tag) => {
  const ask = vi.fn();
  vi.stubGlobal("fetch", ask);
  expect(AsyncResult.isFailure(await end(search, missing(tag)))).toBe(true);
  expect(ask).not.toHaveBeenCalled();
  expect(window.close).not.toHaveBeenCalled();
});

it("asks for the permission once someone is signed in", async () => {
  const ask = vi.fn(() => Promise.resolve(Response.json({})));
  vi.stubGlobal("fetch", ask);
  // The answer has no address, so it ends here instead of leaving the page.
  await end("?asked=NotSignedIn", missing("NotAllowed"));
  expect(ask).toHaveBeenCalledWith(
    "/api/auth/link-social",
    expect.objectContaining({
      body: expect.stringContaining('"/boites?asked=NotAllowed"'),
    }),
  );
});
