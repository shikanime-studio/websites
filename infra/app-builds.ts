import process from "node:process";
import type { AppBuild } from "../packages/config/src/app-builds.ts";
import type { Providers } from "@alchemy.run/cloudflare";
import type { ListTriggersResultItem } from "@distilled.cloud/cloudflare/workers_builds";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as workers from "@distilled.cloud/cloudflare/workers";
import * as builds from "@distilled.cloud/cloudflare/workers_builds";
import { Unowned } from "alchemy/AdoptPolicy";
import * as Provider from "alchemy/Provider";
import { Resource } from "alchemy/Resource";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

export interface Repository {
  readonly providerAccountId: string;
  readonly providerAccountName: string;
  readonly repoId: string;
  readonly repoName: string;
}

export interface AppBuildsProps extends AppBuild {
  /** The name of the Worker, which has to be there already. */
  readonly app: string;
  readonly repository: Repository;
  /** What it holds is online. Other branches start no build. */
  readonly branch: string;
  /** The name of the token that builds deploy with, as Cloudflare lists it. */
  readonly buildToken: string;
  /**
   * What the build reads from its environment. Only names: a value that
   * Cloudflare doesn't have yet is taken from the environment of the deploy, and
   * is kept nowhere else.
   */
  readonly variables: string[];
}

export interface AppBuildsAttributes {
  readonly accountId: string;
  readonly triggerUuid: string;
  /** How Cloudflare's builds call a Worker. */
  readonly scriptTag: string;
}

const TypeId = "Studio.AppBuilds" as const;

/**
 * Has Cloudflare build and deploy an app after each push to a branch. Alchemy
 * has no resource for it, so this one calls the same API as the dashboard.
 *
 * Other branches start no build: they would use up the free minutes.
 */
export type AppBuilds = Resource<
  typeof TypeId,
  AppBuildsProps,
  AppBuildsAttributes,
  never,
  Providers
>;

export const AppBuilds = Resource<AppBuilds>(TypeId);

class AppBuildsError extends Data.TaggedError("AppBuildsError")<{
  readonly message: string;
}> {}

const fail = (message: string) => new AppBuildsError({ message });

const accountOf = Effect.gen(function* () {
  const { accountId } = yield* yield* Cloudflare.CloudflareEnvironment;
  return accountId;
});

const scriptTagOf = Effect.fn(function* (accountId: string, app: string) {
  const scripts = yield* workers.listScripts
    .items({ accountId })
    .pipe(Stream.runCollect);
  const tag = [...scripts].find(({ id }) => id === app)?.tag;
  return tag ?? (yield* fail(`There is no Worker "${app}" yet`));
});

const triggersOf = (accountId: string, externalScriptId: string) =>
  builds.listTriggers({ accountId, externalScriptId });

/** The builds that go live, and not those of every other branch. */
const goesLive = ({ branchIncludes }: ListTriggersResultItem) =>
  branchIncludes?.some((branch) => branch !== "*") ?? false;

const tokenOf = Effect.fn(function* (accountId: string, name: string) {
  const tokens = yield* builds.listTokens({ accountId, perPage: 100 });
  const named = tokens.filter(({ buildTokenName }) => buildTokenName === name);
  const uuid = named[0]?.buildTokenUuid;
  if (named.length === 1 && uuid) return uuid;
  return yield* fail(`${named.length} tokens for builds are called "${name}"`);
});

const connect = Effect.fn(function* (
  accountId: string,
  repository: Repository,
) {
  const { repoConnectionUuid } = yield* builds.upsertReposConnection({
    accountId,
    providerType: "github",
    ...repository,
  });
  return (
    repoConnectionUuid ?? (yield* fail("Cloudflare gave no connection back"))
  );
});

/** The values that Cloudflare doesn't have. Fails when they aren't here either. */
const missingOf = Effect.fn(function* (
  accountId: string,
  triggerUuid: string | undefined,
  variables: readonly string[],
) {
  if (variables.length === 0) return {};
  const there = triggerUuid
    ? yield* builds.listTriggersEnvironmentVariables({ accountId, triggerUuid })
    : {};
  const missing = variables.filter((name) => !(name in there));
  const absent = missing.filter((name) => !process.env[name]);
  if (absent.length > 0)
    return yield* fail(`Set ${absent.join(", ")} for this deploy`);
  return Object.fromEntries(
    missing.map((name) => [
      name,
      { isSecret: true, value: process.env[name] ?? "" },
    ]),
  );
});

const settingsOf = (news: AppBuildsProps) => ({
  triggerName: `${news.app} from ${news.branch}`,
  branchIncludes: [news.branch],
  branchExcludes: [],
  buildCachingEnabled: true,
  buildCommand: news.buildCommand,
  deployCommand: news.deployCommand,
  pathIncludes: news.pathIncludes,
  pathExcludes: news.pathExcludes,
  rootDirectory: news.rootDirectory,
});

const save = Effect.fn(function* (
  accountId: string,
  scriptTag: string,
  triggerUuid: string | undefined,
  news: AppBuildsProps,
) {
  const settings = {
    accountId,
    buildTokenUuid: yield* tokenOf(accountId, news.buildToken),
    ...settingsOf(news),
  };
  if (triggerUuid) {
    yield* builds.updateTrigger({ ...settings, triggerUuid });
    return triggerUuid;
  }
  const made = yield* builds.createTrigger({
    ...settings,
    externalScriptId: scriptTag,
    repoConnectionUuid: yield* connect(accountId, news.repository),
  });
  return made.triggerUuid ?? (yield* fail("Cloudflare gave no trigger back"));
});

export const AppBuildsProvider = () =>
  Provider.succeed(AppBuilds, {
    stables: ["accountId", "triggerUuid", "scriptTag"],

    read: Effect.fn(function* ({ olds, output }) {
      const accountId = output?.accountId ?? (yield* accountOf);
      const app = olds?.app;
      if (app === undefined) return undefined;
      const scriptTag = yield* scriptTagOf(accountId, app);
      const triggers = yield* triggersOf(accountId, scriptTag);
      const triggerUuid = triggers.find(goesLive)?.triggerUuid;
      if (!triggerUuid) return undefined;
      // Shown by a plan, before builds that were set up by hand are taken over.
      if (!output)
        yield* Effect.logInfo(
          `${app} is built now by`,
          JSON.stringify(triggers),
        );
      const found = { accountId, scriptTag, triggerUuid };
      return output ? found : Unowned(found);
    }),

    reconcile: Effect.fn(function* ({ news }) {
      const accountId = yield* accountOf;
      const scriptTag = yield* scriptTagOf(accountId, news.app);
      const triggers = yield* triggersOf(accountId, scriptTag);
      const live = triggers.find(goesLive)?.triggerUuid ?? undefined;
      const missing = yield* missingOf(accountId, live, news.variables);
      const triggerUuid = yield* save(accountId, scriptTag, live, news);
      if (Object.keys(missing).length > 0)
        yield* builds.upsertTriggersEnvironmentVariable({
          accountId,
          triggerUuid,
          body: missing,
        });
      yield* Effect.forEach(
        triggers.flatMap(({ triggerUuid: other }) =>
          other && other !== triggerUuid ? [other] : [],
        ),
        (other) => builds.deleteTrigger({ accountId, triggerUuid: other }),
      );
      return { accountId, scriptTag, triggerUuid };
    }),

    delete: Effect.fn(function* ({ output }) {
      const { accountId, scriptTag, triggerUuid } = output;
      const triggers = yield* triggersOf(accountId, scriptTag);
      if (triggers.some((trigger) => trigger.triggerUuid === triggerUuid))
        yield* builds.deleteTrigger({ accountId, triggerUuid });
    }),
  });
