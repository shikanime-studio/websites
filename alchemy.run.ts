import * as Alchemy from "alchemy";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Effect from "effect/Effect";

// D1 databases consumed by the accounts/boites/fade/reiya/sorties/transfert
// wrangler configs — migrated from infra/*.tf. Custom domains and DNS records are
// owned by each app's wrangler.jsonc routes (custom_domain: true creates and
// manages the records); app deploys stay in wrangler too.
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
      transfert: yield* Cloudflare.D1.Database("transfert", {
        name: "transfert",
        primaryLocationHint: "weur",
      }),
    };

    return {
      databaseIds: {
        accounts: databases.accounts.databaseId,
        boites: databases.boites.databaseId,
        fade: databases.fade.databaseId,
        reiya: databases.reiya.databaseId,
        sorties: databases.sorties.databaseId,
        transfert: databases.transfert.databaseId,
      },
    };
  }),
);
