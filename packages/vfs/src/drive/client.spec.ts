import { Context, Effect, Layer } from "effect";
import { FetchHttpClient, HttpClient } from "effect/http";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { Vfs } from "../vfs";
import { layerDrive } from "./client";

it("asks as who is signed in, whatever else the app sends", async () => {
  await fc.assert(
    fc.asyncProperty(fc.uuid(), fc.boolean(), async (project, isShared) => {
      const asked: Array<RequestInit | undefined> = [];
      const fetchHere: typeof fetch = (_, init) => {
        asked.push(init);
        return Promise.resolve(Response.json([]));
      };
      const url = "https://drive.example";
      const drive = layerDrive(isShared ? { url, project } : { url });
      // An app builds its layers once, so both have the same `fetch`.
      const other = Layer.effectDiscard(HttpClient.HttpClient).pipe(
        Layer.provide(FetchHttpClient.layer),
      );
      await Effect.gen(function* () {
        const app = yield* Layer.build(Layer.provideMerge(drive, other));
        const vfs = Context.get(app, Vfs);
        yield* vfs.list(vfs.root);
      }).pipe(
        Effect.provideService(FetchHttpClient.Fetch, fetchHere),
        Effect.scoped,
        Effect.runPromise,
      );
      expect(asked.map((init) => init?.credentials)).toEqual(["include"]);
    }),
    { numRuns: 20 },
  );
});
