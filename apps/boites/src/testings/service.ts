import type { Vfs } from "@shikanime-studio/vfs";
import type { BoitesOptions } from "../rpc/server";
import type { Platform } from "./platform";
import { clientOf } from "@shikanime-studio/boites-sdk/boxes";
import { BoitesRpcs } from "@shikanime-studio/boites-sdk/contract";
import { contentsOf } from "@shikanime-studio/vfs";
import { Effect, Redacted, Scope, Stream } from "effect";
import { FetchHttpClient } from "effect/http";
import { handleRpc } from "../rpc/server";
import { storeOf } from "./stores";

/** The service as apps ask it, without a network. */

export const Site = "https://boites.test";
export const Fade = "https://fade.test";
/** Signs the passes. */
export const Secret = Redacted.make("secret of the tests");

const Bearer = /^Bearer ([^/]+)\/([^/]*)$/;

/** Who asks is said in the open. What Accounts signs is tested in `app`. */
export const ask = (
  platform: Platform,
  request: Request,
  options: Partial<BoitesOptions> = {},
): Promise<Response> =>
  handleRpc(request, {
    ...storeOf(platform),
    pages: [Fade],
    secret: Secret,
    callerOf: (headers) => {
      const [, app, person] =
        Bearer.exec(headers.get("authorization") ?? "") ?? [];
      return Effect.succeed(app ? { app, person: person || null } : null);
    },
    ...options,
  });

/** For what runs a client of the service, without a network. */
export const provideServer = (
  platform: Platform,
  options?: Partial<BoitesOptions>,
  headers: Record<string, string> = {},
) =>
  Effect.provideService(FetchHttpClient.Fetch, (input, init) => {
    const request = new Request(input, init);
    for (const [name, value] of Object.entries({ origin: Fade, ...headers })) {
      request.headers.set(name, value);
    }
    return ask(platform, request, options);
  });

export const tokenOf = (person: string, app = "fade") =>
  Effect.succeed(`${app}/${person}`);

/** A client works until its scope closes: here, as long as the tests run. */
export const lasting = Effect.provideService(Scope.Scope, Scope.makeUnsafe());

/** The service, as an app asks it for someone, or for no one with "". */
export const apiOf = (person: string, app?: string) =>
  clientOf(BoitesRpcs, { site: Site, token: tokenOf(person, app) }).pipe(
    Effect.provide(FetchHttpClient.layer),
    lasting,
  );

export const textFile = (vfs: typeof Vfs.Service, name: string, text: string) =>
  vfs.create({ folder: vfs.root, name, ...contentsOf(new Blob([text])) });

export const collect = <E>(stream: Stream.Stream<Uint8Array, E>) =>
  Effect.map(Stream.runCollect(stream), (chunks) =>
    chunks.flatMap((chunk) => [...chunk]),
  );
