// @vitest-environment node
import { Effect, Layer, Schema } from "effect";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import { Rpc, RpcGroup } from "effect/rpc";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { onePerSite, studioRpc } from "./rpc-client";
import { answerRpc } from "./rpc-server";

const group = RpcGroup.make(Rpc.make("where", { success: Schema.String }));

/** A client of its own server, which says its name. */
function clientOf(name: string) {
  const asked: string[] = [];
  const { Client } = studioRpc(
    `test/${name}`,
    group,
    () => (input, init) => {
      const request = new Request(input, init);
      asked.push(new URL(request.url).hostname);
      return answerRpc(
        group,
        group.toLayer({ where: () => Effect.succeed(name) }),
        request,
      );
    },
    Layer.empty,
    `https://${name}.test/rpc`,
  );
  return { asked, whereAtom: Client.query("where", undefined) };
}

describe("the clients on one page", () => {
  it("each send their calls their own way, to their own server", async () => {
    const names = fc.uniqueArray(fc.stringMatching(/^[a-z]{1,10}$/), {
      minLength: 1,
      maxLength: 4,
    });
    await fc.assert(
      fc.asyncProperty(names, async (names) => {
        const registry = makeRegistry();
        const clients = names.map(clientOf);
        for (const { whereAtom } of clients) registry.mount(whereAtom);
        await expect
          .poll(() => clients.map(({ asked }) => asked))
          .toEqual(names.map((name) => [`${name}.test`]));
        registry.dispose();
      }),
      { numRuns: 10 },
    );
  });
});

it("makes what talks to a site once for each", async () => {
  await fc.assert(
    fc.property(fc.array(fc.string()), (sites) => {
      const made: string[] = [];
      const of = onePerSite((site) => {
        made.push(site);
        return { site };
      });
      for (const site of sites) expect(of(site)).toBe(of(site));
      expect(made).toEqual([...new Set(sites)]);
    }),
  );
});
