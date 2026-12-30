import { Context, Effect, Scope } from "effect";
import { describe, expect, it } from "vitest";
import * as Plugin from "./plugin";

class Clock extends Context.Service<Clock, { readonly now: number }>()(
  "test/Clock",
) {}
class Paper extends Context.Service<Paper, { readonly size: number }>()(
  "test/Paper",
) {}

describe("plugin.make", () => {
  it("needs and provides nothing unless told", () => {
    const plugin = Plugin.make({ id: "quiet", start: Effect.void });
    expect(plugin).toMatchObject({ id: "quiet", needs: [], provides: [] });
  });

  // `pnpm check` is what runs these: a line that compiles after all is an error.
  it("is refused by the compiler when it does not say what it uses", () => {
    Plugin.make({
      id: "says",
      needs: [Clock, Paper],
      start: Effect.andThen(Clock, Paper),
    });
    Plugin.make({
      id: "forgets",
      needs: [Clock],
      // @ts-expect-error Paper is not in `needs`
      start: Effect.andThen(Clock, Paper),
    });
    // @ts-expect-error neither is there without `needs`
    Plugin.make({ id: "says nothing", start: Clock });
  });

  it("is refused by the compiler when it does not return what it provides", () => {
    Plugin.make({
      id: "gives",
      provides: [Clock],
      start: Effect.succeed(Context.make(Clock, { now: 0 })),
    });
    Plugin.make({
      id: "gives nothing",
      provides: [Clock],
      // @ts-expect-error Clock is not returned
      start: Effect.void,
    });
    Plugin.make({
      id: "gives half",
      provides: [Clock, Paper],
      // @ts-expect-error Paper is not returned
      start: Effect.succeed(Context.make(Clock, { now: 0 })),
    });
  });

  it("always has a scope to tie things to", () => {
    Plugin.make({ id: "tidy", start: Scope.Scope });
  });
});
