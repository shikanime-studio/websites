import * as ReiyaConventions from "@shikanime-studio/reiya-sdk/conventions";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { env } from "cloudflare:workers";
import { Effect, Layer } from "effect";
import { createAuth, identity } from "../lib/auth";
import {
  ACCOUNTS_SITE,
  GOOGLE_API,
  REIYA_SITE,
  TRANSFERT_SITE,
} from "../lib/config";
import { Database } from "../lib/database";
import { createD1Database } from "../lib/db";
import { transfertAt } from "../lib/delivery/transfert";
import { Teller } from "../lib/news/news";
import { tell } from "../lib/news/tell";
import { studioHandlesAt } from "../lib/people/handles";
import { studioPeopleAt } from "../lib/people/studio-people";
import { googleCalendar } from "../lib/planner/calendar";
import { telemetry } from "../lib/telemetry";
import { group } from "./contract";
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
  googleCalendar({ api: GOOGLE_API, tokenOf }),
  transfertAt({ site: TRANSFERT_SITE, tokenOf }),
  studioPeopleAt({ site: ACCOUNTS_SITE, tokenOf }),
  studioHandlesAt({
    accountsSite: ACCOUNTS_SITE,
    clientId: "sorties",
    clientSecret: env.ACCOUNTS_CLIENT_SECRET,
  }),
  Layer.sync(Database, () => createD1Database()),
  ReiyaConventions.layer({ site: REIYA_SITE }),
  Layer.succeed(Teller, (userIds, news) =>
    Effect.sync(() => tell(userIds, news)),
  ),
  identity.layer,
  telemetry,
);

/** Answers one RPC request, whether it came over the network or from a loader. */
export const handleRpc = (request: Request): Promise<Response> =>
  answerRpc(group, handlersLayer.pipe(Layer.provideMerge(services)), request);
