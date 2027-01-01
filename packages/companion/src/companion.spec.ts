import type { AcpMessage } from "./messages";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { open, start } from "./page";
import { layerPage, secret, withCompanion } from "./testings/companion";

/** Both ends over a real WebSocket, with an assistant that is a stand-in. */

describe("the companion", () => {
  it("says which assistants are on the computer", () =>
    withCompanion(["codex"], (port) =>
      Effect.gen(function* () {
        const { assistants } = yield* open({ port, secret });
        expect(assistants).toEqual([{ id: "codex", state: "ready" }]);
      }).pipe(Effect.scoped, Effect.provide(layerPage())),
    ));

  it("says which are missing", () =>
    withCompanion([], (port) =>
      Effect.gen(function* () {
        const { assistants } = yield* open({ port, secret });
        expect(assistants).toEqual([{ id: "codex", state: "missing" }]);
      }).pipe(Effect.scoped, Effect.provide(layerPage())),
    ));

  it("turns away a page that does not know the secret", () =>
    withCompanion(["codex"], (port) =>
      Effect.gen(function* () {
        const failed = yield* Effect.flip(open({ port, secret: "another" }));
        expect(failed).toMatchObject({ reason: "wrongSecret" });
      }).pipe(Effect.scoped, Effect.provide(layerPage())),
    ));

  it("lets in no other site, even with the secret", () =>
    withCompanion(["codex"], (port) =>
      Effect.gen(function* () {
        const other = layerPage("https://example.com");
        const failed = yield* open({ port, secret }).pipe(
          Effect.provide(other),
          Effect.flip,
        );
        expect(failed).not.toMatchObject({ _tag: "TurnedAway" });
      }).pipe(Effect.scoped),
    ));

  it("starts an assistant and carries what it says", () =>
    withCompanion(["codex"], (port) =>
      Effect.gen(function* () {
        const { readable, writable } = yield* start("codex", { port, secret });
        const hello: AcpMessage = { id: 1, method: "initialize" };
        yield* Effect.promise(() => writable.getWriter().write(hello));
        const said = yield* Effect.promise(() => readable.getReader().read());
        expect(said.value).toMatchObject({
          id: 1,
          result: { protocolVersion: 1 },
        });
      }).pipe(Effect.scoped, Effect.provide(layerPage())),
    ));
});
