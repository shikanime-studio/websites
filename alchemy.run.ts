import * as Alchemy from "alchemy";
import * as Cloudflare from "@alchemy.run/cloudflare";
import { adopt } from "alchemy/AdoptPolicy";
import * as Namespace from "alchemy/Namespace";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import { AppBuilds, AppBuildsProvider } from "./infra/app-builds.ts";
import { buildOf } from "./packages/config/src/app-builds.ts";
import { appsIn, workspacesIn } from "./packages/config/src/apps.ts";

// What surrounds the apps: their databases, the flood rule, who an experiment is
// open to, and the builds that Cloudflare runs to deploy each app. The apps
// themselves, with their addresses and DNS records, come from their
// `wrangler.jsonc`, and those builds apply their migrations. This is deployed by
// hand, part by part.
//
// The domain is here only so that the rule below can point at it: `adopt` takes
// it as it is, and Alchemy never deletes a domain.
const root = import.meta.dirname;

const repository = {
  providerAccountId: "106672417",
  providerAccountName: "shikanime-studio",
  repoId: "679750878",
  repoName: "websites",
};

/** It follows `main` in rounds: see `.github/workflows/live.yaml`. */
const branch = "live";

/** It may deploy Workers, and change databases, for their migrations. */
const buildToken = "Workers Builds - 2025-12-02 20:16";

/** What an app needs while it is built. Without it, the map of Sorties is gone. */
const variables: Record<string, string[]> = {
  sorties: ["VITE_PUBLIC_GOOGLE_MAPS_KEY"],
};

/** The studio's app in Flagship, as in the `wrangler.jsonc` of each app. */
const flagship = "022a4cc6-d6d3-4e4a-b8e6-0271836f3c64";

/**
 * Who can add credit and pay with it: ids of Accounts, with a comma between
 * them. They are people, so they are not written here. Without any, it is closed
 * to everyone.
 */
const creditOpenTo = Config.option(
  Config.NonEmptyString("CREDIT_OPEN_TO"),
).pipe(
  Config.map(
    Option.match({
      onNone: () => [],
      onSome: (ids) =>
        ids
          .split(",")
          .map((id) => id.trim())
          .filter((id) => id !== ""),
    }),
  ),
);

export default Alchemy.Stack(
  "websites",
  {
    providers: AppBuildsProvider().pipe(
      Layer.provideMerge(Cloudflare.providers()),
    ),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const databases = {
      accounts: yield* Cloudflare.D1.Database("accounts", {
        name: "accounts",
        primaryLocationHint: "weur",
      }),
      boites: yield* Cloudflare.D1.Database("boites", {
        name: "boites",
        primaryLocationHint: "weur",
      }),
      fade: yield* Cloudflare.D1.Database("fade", {
        name: "fade",
        primaryLocationHint: "weur",
      }),
      links: yield* Cloudflare.D1.Database("links", {
        name: "links",
        primaryLocationHint: "weur",
      }),
      reiya: yield* Cloudflare.D1.Database("reiya", {
        name: "reiya",
        primaryLocationHint: "weur",
      }),
      sorties: yield* Cloudflare.D1.Database("sorties", {
        name: "sorties",
        primaryLocationHint: "weur",
      }),
      support: yield* Cloudflare.D1.Database("support", {
        name: "support",
        primaryLocationHint: "weur",
      }),
      transfert: yield* Cloudflare.D1.Database("transfert", {
        name: "transfert",
        primaryLocationHint: "weur",
      }),
    };

    const domain = yield* Cloudflare.Zone.Zone("domain", {
      name: "shikanime.studio",
    }).pipe(adopt(true));

    // Holds back an address that floods the APIs, before it reaches an app. The
    // free plan has one such rule for the whole domain, with these 10 seconds,
    // and counts by address in each of Cloudflare's data centers. Its pace is
    // above that of `limitApi`, which knows people and answers in our words.
    // These are all the rate limiting rules of the domain: one added by hand is
    // removed at the next deploy.
    const apiFlood = yield* Cloudflare.Ruleset.Ruleset("api-flood", {
      zone: domain,
      phase: "http_ratelimit",
      description: "Rate limits of the web apps",
      rules: [
        {
          description: "Hold back an address that floods the APIs",
          expression:
            'starts_with(http.request.uri.path, "/api/") or starts_with(http.request.uri.path, "/rpc")',
          action: "block",
          ratelimit: {
            characteristics: ["cf.colo.id", "ip.src"],
            period: 10,
            requestsPerPeriod: 150,
            mitigationTimeout: 10,
          },
        },
      ],
    });

    const people = yield* creditOpenTo;
    yield* Cloudflare.Flagship.Flag("pay-as-you-go", {
      appId: flagship,
      key: "pay-as-you-go",
      description: "Who can add credit in Accounts, in Stripe's test mode",
      variations: { on: true, off: false },
      defaultVariation: "off",
      rules:
        people.length === 0
          ? []
          : [
              {
                priority: 1,
                conditions: [
                  { attribute: "targetingKey", operator: "in", value: people },
                ],
                serveVariation: "on",
              },
            ],
    }).pipe(Namespace.push("flags"));

    const workspaces = workspacesIn(root);
    yield* Effect.forEach(appsIn(root), (app) =>
      AppBuilds(app.name, {
        app: app.name,
        repository,
        branch,
        buildToken,
        variables: variables[app.name] ?? [],
        ...buildOf(app, workspaces),
      }),
    ).pipe(Namespace.push("builds"));

    return {
      apiFloodId: apiFlood.rulesetId,
      databaseIds: {
        accounts: databases.accounts.databaseId,
        boites: databases.boites.databaseId,
        fade: databases.fade.databaseId,
        links: databases.links.databaseId,
        reiya: databases.reiya.databaseId,
        sorties: databases.sorties.databaseId,
        support: databases.support.databaseId,
        transfert: databases.transfert.databaseId,
      },
    };
  }),
);
