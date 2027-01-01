import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import type {
  Market as MarketNow,
  OpenedModule,
} from "@shikanime-studio/fade-sdk/shared-module";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import {
  isSharedModule,
  MarketSchema,
  SharedModuleNotFound,
} from "@shikanime-studio/fade-sdk/shared-module";
import { device } from "@shikanime-studio/sdk/copies";
import { Cause, flow } from "effect";
import {
  getOrElse,
  isFailure,
  map,
  success,
} from "effect/reactivity/AsyncResult";
import {
  family,
  make,
  setIdleTTL,
  swr,
  withReactivity,
  withServerValueInitial,
} from "effect/reactivity/Atom";
import { Client, kept } from "../../rpc/client";
import { PAGE_POLICY } from "../config";
import { listedFrom } from "./listed-from";

/** What people share, as the pages of Fade show it. */

/** What changes with everything that is done to a shared module. */
export const Market = ["market"];

const revalidated = flow(
  setIdleTTL(PAGE_POLICY.kept.answers),
  swr({ staleTime: PAGE_POLICY.kept.marketFresh }),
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

/** A module that is there for who has its link. */
export interface LinkedModule {
  readonly listed: ListedPlugin;
  /** Whether someone at the studio looked at it. */
  readonly state: OpenedModule["state"];
}

const openedAtom = family((module: string) =>
  withServerValueInitial(
    Client.query(
      "openModule",
      { module },
      { timeToLive: PAGE_POLICY.kept.answers, reactivityKeys: Market },
    ),
  ),
);

/** What is behind a link, or nothing when it leads nowhere. */
export const linkedModuleAtom = family((module: string) =>
  make((get): AsyncResult<LinkedModule | null, unknown> => {
    if (!isSharedModule(module)) return success(null);
    const opened = get(openedAtom(module));
    const isGone =
      isFailure(opened) &&
      Cause.squash(opened.cause) instanceof SharedModuleNotFound;
    if (isGone) return success(null);
    return map(opened, (one) => ({
      ...{ listed: listedFrom(one), state: one.state },
    }));
  }),
);

/** Why an admin stopped a module, by its id. */
export const stoppedModulesAtom = make(
  (get): ReadonlyMap<string, string> =>
    new Map(
      get(marketNowAtom).stopped.map(({ module, reason }) => [module, reason]),
    ),
);

const options = {
  timeToLive: PAGE_POLICY.kept.answers,
  reactivityKeys: Market,
} as const;
const readAgain = swr({ staleTime: PAGE_POLICY.kept.answersFresh });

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
