import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import type { Market as MarketNow } from "@shikanime-studio/fade-sdk/shared-module";
import { MarketSchema } from "@shikanime-studio/fade-sdk/shared-module";
import { device } from "@shikanime-studio/sdk/copies";
import { flow } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import {
  make,
  setIdleTTL,
  swr,
  withReactivity,
  withServerValueInitial,
} from "effect/reactivity/Atom";
import { Client, kept } from "../../rpc/client";
import { listedFrom } from "./listed-from";

/** What people share, as the pages of Fade show it. */

/** What changes with everything that is done to a shared module. */
export const Market = ["market"];

const revalidated = flow(
  setIdleTTL("5 minutes"),
  swr({ staleTime: "1 minute" }),
  withServerValueInitial,
);

/** The device keeps the last list, for when there is no connection. */
const marketAtom = kept(device.of(["listMarket"], MarketSchema), (client) =>
  client("listMarket", undefined),
).pipe(withReactivity(Market), revalidated);

const nothingYet: MarketNow = { modules: [], stopped: [] };

const marketNowAtom = make((get) =>
  getOrElse(get(marketAtom), () => nothingYet),
);

/** Those that everyone can add, as the rest of Fade knows such modules. */
export const sharedModulesAtom = make((get): readonly ListedPlugin[] =>
  get(marketNowAtom).modules.map(listedFrom),
);

/** Why an admin stopped a module, by its id. */
export const stoppedModulesAtom = make(
  (get): ReadonlyMap<string, string> =>
    new Map(
      get(marketNowAtom).stopped.map(({ module, reason }) => [module, reason]),
    ),
);

const options = { timeToLive: "5 minutes", reactivityKeys: Market } as const;
const readAgain = swr({ staleTime: "5 seconds" });

/** What the person who is signed in sent. */
export const sentModulesAtom = readAgain(
  Client.query("listSentModules", undefined, options),
);
/** Whether they are an admin. Accounts knows, and may not say. */
export const mayReviewAtom = readAgain(
  Client.query("mayReview", undefined, options),
);
export const toReviewAtom = readAgain(
  Client.query("listToReview", undefined, options),
);
