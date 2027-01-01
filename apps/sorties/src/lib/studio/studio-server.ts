import type { AccessOptions } from "@shikanime-studio/foundation/access/token";
import type { SignedIn } from "@shikanime-studio/sdk/session";
import { NotAllowed } from "@shikanime-studio/foundation/access/contract";
import { accessOfCaller } from "@shikanime-studio/foundation/access/of-caller";
import { SortieLinks } from "@shikanime-studio/links-sdk/sorties";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Effect, Layer } from "effect";
import { LinksSilent, StudioRpcs } from "./contract";

export interface StudioOptions extends AccessOptions {
  /** Who asks: `identity.layer` of Sorties. */
  readonly identity: Layer.Layer<SignedIn>;
  /** Links, or a test's stand-in. */
  readonly links: Layer.Layer<SortieLinks>;
}

const silent = (cause: unknown) =>
  Effect.andThen(
    Effect.logError("Links gave no answer", cause),
    new LinksSilent(),
  );

/** What Links may end with. A token is refused once it was taken back. */
const unanswered = {
  NotAuthorized: () => Effect.fail(new NotAllowed()),
  AppAway: silent,
};

const handlersOf = (options: StudioOptions) =>
  StudioRpcs.toLayer(
    Effect.gen(function* () {
      const links = yield* SortieLinks;
      const access = accessOfCaller(options, "links-sorties");
      return {
        check: ({ access: wanted }) =>
          Effect.asVoid(accessOfCaller(options, wanted)),
        isOnLinks: ({ token: sortie }) =>
          Effect.flatMap(access, ({ token }) =>
            links.isShown({ token, sortie }),
          ).pipe(Effect.catchTags(unanswered)),
        showOnLinks: ({ token: sortie }) =>
          Effect.flatMap(access, ({ token }) =>
            links.show({ token, sortie }),
          ).pipe(
            Effect.catchTags({
              ...unanswered,
              // Links asks Sorties what it is, which did not work.
              NoSortie: silent,
              SortiesAway: silent,
            }),
          ),
      };
    }),
  );

/** For the route `/rpc/studio`. */
export const answerStudio = (
  request: Request,
  options: StudioOptions,
): Promise<Response> =>
  answerRpc(
    StudioRpcs,
    Layer.merge(
      Layer.provide(handlersOf(options), options.links),
      options.identity,
    ),
    request,
  );
