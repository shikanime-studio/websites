import type { Pace } from "@shikanime-studio/flags/pace";
import type { Layer } from "effect";
import { isTooFast } from "@shikanime-studio/flags/pace";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { getIP } from "better-auth/api";
import { Effect, Schema } from "effect";
import { ipAddress } from "./address";

/**
 * How often the APIs of an app may be asked. Better Auth does it for what it
 * answers itself, below `/api/auth`, and for nothing else. This is the same for
 * all the rest, in front of the app, so that no address can be forgotten.
 */

/** Who sent these headers, by a proof that was checked, or null. */
export type Asker = (headers: Headers) => Promise<string | null>;

export interface ApiLimit {
  /** The app, as people who use several are counted in each apart. */
  readonly site: string;
  /** The ways to know someone, each tried in turn. */
  readonly askers: readonly Asker[];
  /** For each person, and for each app that asks for them. */
  readonly people: Pace | undefined;
  /** For each address, of who is not signed in. */
  readonly addresses: Pace | undefined;
  /** Where it says what could not be checked. */
  readonly telemetry: Layer.Layer<never>;
}

/** In seconds, the `period` of both in each `wrangler.jsonc`. */
export const ApiPeriod = 60;

/** The calls of pages and apps, and those of assistants. */
const Api = /\/(?:api|rpc)(?:\/|$)|^\/mcp\/?$/;
const Auth = /^\/api\/auth(?:\/|$)/;

/** What this limit is for. A browser asks `OPTIONS` by itself, before a call. */
const isLimited = ({ method, url }: Request): boolean => {
  const { pathname } = new URL(url);
  return method !== "OPTIONS" && Api.test(pathname) && !Auth.test(pathname);
};

const askerOf = (askers: readonly Asker[], headers: Headers) =>
  Effect.gen(function* () {
    for (const asker of askers) {
      const found = yield* Effect.tryPromise(() => asker(headers)).pipe(
        // Then they are counted by their address, as anyone else.
        Effect.tapError((error) => Effect.logError("No asker:", error)),
        Effect.orElseSucceed(() => null),
      );
      if (found !== null) return found;
    }
    return null;
  });

const encodeTooFast = Schema.encodeSync(TooFast);

/** The one answer to who asks too often, whatever they asked for. */
const tooFast = () =>
  Response.json(encodeTooFast(new TooFast()), {
    status: 429,
    headers: {
      "cache-control": "no-store",
      "retry-after": String(ApiPeriod),
    },
  });

/** Answers who asks too often, or lets `answer` do it. */
export const limitApi = (
  { site, askers, people, addresses, telemetry }: ApiLimit,
  request: Request,
  answer: () => Response | Promise<Response>,
): Promise<Response> =>
  Effect.gen(function* () {
    if (!isLimited(request)) return false;
    const { headers } = request;
    const asker = yield* askerOf(askers, headers);
    if (asker !== null) return yield* isTooFast(people, `${site} ${asker}`);
    // Cloudflare always says it. Without one there is nobody to count.
    const address = getIP(headers, { advanced: { ipAddress } });
    return address === null
      ? false
      : yield* isTooFast(addresses, `${site} ${address}`);
  }).pipe(Effect.provide(telemetry), Effect.runPromise, (held) =>
    held.then((isHeld) => (isHeld ? tooFast() : answer())),
  );
