import type { FindCaller } from "@shikanime-studio/sdk/caller";
import type { SortieChoice } from "@shikanime-studio/sorties-sdk/files";
import type { Teller } from "../news/news";
import type { Transfert } from "./transfert";
import { Database } from "@shikanime-studio/platform";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { NotAllowed } from "@shikanime-studio/sorties-sdk/contract";
import {
  FilesAccess,
  FilesCaller,
  FilesRpcs,
  MostChoices,
} from "@shikanime-studio/sorties-sdk/files";
import { Clock, Effect, Layer } from "effect";
import { userOf } from "../people/user-of";
import { listSorties } from "../sortie/shown";
import { finishDelivery, startDelivery } from "./delivery";

export interface FilesServerOptions {
  /** Which app asks and for whom, if it may send to their sorties. */
  readonly callerOf: FindCaller;
  readonly services: Layer.Layer<Database.Database | Teller | Transfert>;
}

/** Who the app asks for, or null for someone who never came to Sorties. */
const caller = Effect.gen(function* () {
  const db = yield* Database.Database;
  const { person } = yield* FilesCaller;
  return yield* Effect.promise(() => userOf(db, person));
});

/** Someone who never came is on no sortie. */
const member = Effect.flatMap(caller, (userId) =>
  userId === null ? Effect.fail(new NotAllowed()) : Effect.succeed(userId),
);

/** How far from now it is. One without a date is further than any other. */
const farFrom = (now: number, { startsLocal }: SortieChoice) =>
  startsLocal === null
    ? Number.POSITIVE_INFINITY
    : Math.abs(Date.parse(startsLocal) - now);

const choicesOf = Effect.fnUntraced(function* (userId: string) {
  const now = yield* Clock.currentTimeMillis;
  const sorties = yield* listSorties(userId);
  return sorties
    .map((sortie): SortieChoice & { far: number } => {
      const { title, startsLocal, locationName, shareToken } = sortie;
      const choice = {
        title,
        startsLocal,
        place: locationName,
        token: shareToken,
      };
      return { ...choice, far: farFrom(now, choice) };
    })
    .toSorted((a, b) => (a.far === b.far ? 0 : a.far - b.far))
    .slice(0, MostChoices);
});

const Handlers = FilesRpcs.toLayer({
  list: () =>
    Effect.flatMap(caller, (userId) =>
      userId === null ? Effect.succeed([]) : choicesOf(userId),
    ),
  start: ({ token, transfer, files }) =>
    Effect.gen(function* () {
      const { id, opened } = yield* startDelivery(
        yield* member,
        token,
        files,
        transfer,
      );
      return { ...opened, delivery: id };
    }),
  finish: ({ delivery }) =>
    Effect.flatMap(member, (userId) => finishDelivery(userId, delivery)),
});

const accessOf = (callerOf: FindCaller) =>
  Layer.succeed(FilesAccess, (answer, { headers }) =>
    Effect.gen(function* () {
      const found = yield* Effect.orDie(callerOf(new Headers(headers)));
      if (!found) return yield* new NotAuthorized();
      return yield* Effect.provideService(answer, FilesCaller, {
        person: found.subject,
      });
    }),
  );

/** One call of another app that sends files to a sortie, in someone's name. */
export const answerFiles = (
  request: Request,
  { callerOf, services }: FilesServerOptions,
): Promise<Response> =>
  answerRpc(
    FilesRpcs,
    Layer.merge(Handlers, accessOf(callerOf)).pipe(
      Layer.provideMerge(services),
    ),
    request,
  );
