import * as Alchemy from "alchemy";
import * as Cloudflare from "@alchemy.run/cloudflare";
import { adopt } from "alchemy/AdoptPolicy";
import * as Effect from "effect/Effect";

// D1 databases consumed by the accounts/boites/fade/reiya/sorties/support/transfert
// wrangler configs — migrated from infra/*.tf. Custom domains and DNS records are
// owned by each app's wrangler.jsonc routes (custom_domain: true creates and
// manages the records); app deploys stay in wrangler too. The site of Hakurei is
// the exception: its Worker and its address are deployed from here.
//
// The domain is here only so that the rule below can point at it: `adopt` takes
// it as it is, and Alchemy never deletes a domain.
export default Alchemy.Stack(
  "websites",
  {
    providers: Cloudflare.providers(),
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

    const hakurei = yield* Cloudflare.Website.StaticSite("hakurei", {
      name: "hakurei",
      domain: {
        name: "hakurei.shikanime.studio",
        zoneName: "shikanime.studio",
      },
      cwd: "apps/hakurei",
      command: "pnpm build",
      outdir: "dist/client",
      memo: {
        include: ["**/*", "../../packages/*/src/**"],
        lockfile: true,
      },
      // Vite has bundled it already.
      main: "apps/hakurei/dist/server/index.js",
      bundle: false,
      compatibility: { date: "2026-09-07", flags: ["nodejs_compat"] },
      observability: {
        enabled: true,
        logs: { enabled: true, invocationLogs: true },
        traces: { enabled: true },
      },
      placement: { mode: "smart" },
    });

    return {
      apiFloodId: apiFlood.rulesetId,
      hakureiUrl: hakurei.url,
      databaseIds: {
        accounts: databases.accounts.databaseId,
        boites: databases.boites.databaseId,
        fade: databases.fade.databaseId,
        reiya: databases.reiya.databaseId,
        sorties: databases.sorties.databaseId,
        support: databases.support.databaseId,
        transfert: databases.transfert.databaseId,
      },
    };
  }),
);
