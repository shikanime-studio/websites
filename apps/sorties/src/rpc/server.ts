import * as People from "@shikanime-studio/accounts-sdk/people";
import { Database } from "@shikanime-studio/platform";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import * as Subjects from "@shikanime-studio/sdk/subjects";
import { SortiesRpcs } from "@shikanime-studio/sorties-sdk/contract";
import { Effect, Layer } from "effect";
import { createAuth, identity } from "../lib/auth";
import {
  ACCOUNTS_SITE,
  GOOGLE_API,
  SUBJECT_SITES,
  TRANSFERT_SITE,
} from "../lib/config";
import { decided } from "../lib/decided";
import { transfertAt } from "../lib/delivery/transfert";
import { Teller } from "../lib/news/news";
import { tell } from "../lib/news/tell";
import { studioPeople } from "../lib/people/studio-people";
import { googleCalendar } from "../lib/planner/calendar";
import { calendarPolicy } from "../lib/policy";
import { telemetry } from "../lib/telemetry";
import { openDatabase } from "../platform";
import { handlersLayer } from "./handlers";

/** The access token of a linked account, which better-auth renews when it is old. */
const tokenOf = async (account: { id: string; userId: string }) => {
  const auth = createAuth();
  const { accessToken } = await auth.api.getAccessToken({
    body: { accountId: account.id, userId: account.userId },
  });
  return accessToken;
};

/** What the app is made of, on its server. */
export const services = Layer.mergeAll(
  Layer.unwrap(
    Effect.map(decided(calendarPolicy), ({ patience }) =>
      googleCalendar({ api: GOOGLE_API, tokenOf, patience }),
    ),
  ),
  transfertAt({ site: TRANSFERT_SITE, tokenOf }),
  studioPeople(tokenOf).pipe(
    Layer.provide(People.layer({ site: ACCOUNTS_SITE })),
  ),
  Layer.sync(Database.Database, () => openDatabase()),
  Subjects.layer(SUBJECT_SITES),
  Layer.succeed(Teller, (userIds, news) =>
    Effect.sync(() => tell(userIds, news)),
  ),
  identity.layer,
  telemetry,
);

/** Answers one RPC request, whether it came over the network or from a loader. */
export const handleRpc = (request: Request): Promise<Response> =>
  answerRpc(
    SortiesRpcs,
    handlersLayer.pipe(Layer.provideMerge(services)),
    request,
  );
