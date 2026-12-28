import type { Known, ProjectsOf } from "./project-folders";
import { ProjectsApi } from "@shikanime-studio/app/access/projects";
import { Unavailable } from "@shikanime-studio/vfs";
import { NotConnected } from "@shikanime-studio/vfs/drive";
import { Clock, Effect } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { HttpApiClient } from "effect/http-api";

/**
 * How long an answer of Accounts counts. Every photo on a page is a request, so
 * it can't be asked each time. Who is removed loses the files after this.
 */
export const KeptMillis = 30 * 1000;
/** One server answers more people than this only by forgetting some. */
const MostKept = 1000;

export interface AccountsProjects {
  readonly accountsSite: string;
  /** What people gave Transfert to see their projects, or null without it. */
  readonly tokenOf: (userId: string) => Promise<string | null>;
  /** Between requests. It holds answers only, and nothing of a request. */
  readonly kept: Map<string, Known>;
  readonly fetch?: typeof fetch;
}

const away = () => new Unavailable({ message: "Accounts did not answer." });

/** The projects of someone, as Accounts says to who has their permission. */
export const projectsFrom =
  ({
    accountsSite,
    tokenOf,
    kept,
    fetch = globalThis.fetch,
  }: AccountsProjects): ProjectsOf =>
  (userId, { isFresh }) =>
    Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      const last = kept.get(userId);
      const age = last ? now - last.askedAt : Infinity;
      if (last && !isFresh && age >= 0 && age < KeptMillis) return last;
      // Whatever happens next, the old answer is not to be used again.
      kept.delete(userId);
      const token = yield* Effect.tryPromise({
        try: () => tokenOf(userId),
        catch: away,
      });
      if (token === null) return yield* new NotConnected();
      const api = yield* HttpApiClient.make(ProjectsApi, {
        baseUrl: accountsSite,
        transformClient: HttpClient.mapRequest(
          HttpClientRequest.bearerToken(token),
        ),
      }).pipe(
        Effect.provide(FetchHttpClient.layer),
        Effect.provideService(FetchHttpClient.Fetch, fetch),
      );
      const projects = yield* api.list().pipe(
        Effect.provideService(FetchHttpClient.Fetch, fetch),
        Effect.timeout("10 seconds"),
        Effect.mapError((error) =>
          error._tag === "NotAuthorized" ? new NotConnected() : away(),
        ),
      );
      const known: Known = { projects, askedAt: now };
      if (kept.size >= MostKept) kept.clear();
      kept.set(userId, known);
      return known;
    });
