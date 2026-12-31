import type { AccessOptions } from "@shikanime-studio/foundation/access/token";
import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import type { SignedIn } from "@shikanime-studio/sdk/session";
import { NotAllowed } from "@shikanime-studio/foundation/access/contract";
import { accessOfCaller } from "@shikanime-studio/foundation/access/of-caller";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Files } from "@shikanime-studio/sorties-sdk/files";
import { NoRoom, StudioFull } from "@shikanime-studio/transfert-sdk/sending";
import { Effect, Layer } from "effect";
import { SortieGone, SortieRpcs, SortiesAway } from "./contract";

export interface SortiesServerOptions extends AccessOptions {
  /** Who asks: `identity.layer` of Fade. */
  readonly identity: Layer.Layer<SignedIn>;
  /** Sorties, or a test's stand-in. */
  readonly files: Layer.Layer<Files>;
}

const away = (cause: unknown) =>
  Effect.andThen(
    Effect.logError("Sorties gave no answer", cause),
    new SortiesAway(),
  );

/** What any call can end with. A token is refused once it was taken back. */
const unanswered = {
  NotAuthorized: (_: NotAuthorized) => Effect.fail(new NotAllowed()),
  AppAway: (cause: AppAway) => away(cause),
};
const gone = () => Effect.fail(new SortieGone());

const handlersOf = (options: SortiesServerOptions) =>
  SortieRpcs.toLayer(
    Effect.gen(function* () {
      const files = yield* Files;
      const access = accessOfCaller(options, "sorties-files");
      return {
        list: () =>
          Effect.flatMap(access, files.list).pipe(Effect.catchTags(unanswered)),
        start: (to) =>
          Effect.gen(function* () {
            const { token } = yield* access;
            return yield* files.start({ token, to }).pipe(
              Effect.catchTags({
                ...unanswered,
                NotAllowed: gone,
                SortieNotFound: gone,
                StudioFull: () => Effect.fail(new StudioFull()),
                TransfertAway: away,
                TransfertFull: () => Effect.fail(new NoRoom()),
              }),
            );
          }),
        finish: ({ delivery }) =>
          Effect.gen(function* () {
            const { token } = yield* access;
            yield* files
              .finish({ token, delivery })
              .pipe(Effect.catchTags({ ...unanswered, NotAllowed: gone }));
          }),
      };
    }),
  );

/** For the route `/rpc/sorties`. */
export const answerSorties = (
  request: Request,
  options: SortiesServerOptions,
): Promise<Response> =>
  answerRpc(
    SortieRpcs,
    Layer.merge(
      Layer.provide(handlersOf(options), options.files),
      options.identity,
    ),
    request,
  );
