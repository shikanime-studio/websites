import * as Alchemy from "alchemy";
import { adopt } from "alchemy/AdoptPolicy";
import * as RemovalPolicy from "alchemy/RemovalPolicy";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import {
  HetznerBucket,
  HetznerBucketProvider,
} from "./infra/hetzner-bucket.ts";

// D1 databases consumed by the accounts/hikari/reiya/transfert wrangler
// configs — migrated from infra/*.tf. Custom domains and DNS records are owned by each
// app's wrangler.jsonc routes (custom_domain: true creates and manages the
// records); app deploys stay in wrangler too.
export default Alchemy.Stack(
  "websites",
  {
    providers: Layer.merge(Cloudflare.providers(), HetznerBucketProvider()),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const databases = {
      accounts: yield* Cloudflare.D1.Database("accounts", {
        name: "accounts",
        primaryLocationHint: "weur",
      }),
      hikari: yield* Cloudflare.D1.Database("hikari", {
        name: "hikari",
        primaryLocationHint: "weur",
      }),
      reiya: yield* Cloudflare.D1.Database("reiya", {
        name: "reiya",
        primaryLocationHint: "weur",
      }),
      transfert: yield* Cloudflare.D1.Database("transfert", {
        name: "transfert",
        primaryLocationHint: "weur",
      }),
    };

    const nishirCnpgBackups = yield* HetznerBucket("nishir-cnpg-backups", {
      name: "shikanime-studio-nishir-cnpg-backups-4f91a83d",
      location: "nbg1",
    }).pipe(adopt(), RemovalPolicy.retain());

    return {
      databaseIds: {
        accounts: databases.accounts.databaseId,
        hikari: databases.hikari.databaseId,
        reiya: databases.reiya.databaseId,
        transfert: databases.transfert.databaseId,
      },
      nishirCnpgBackups: {
        bucket: nishirCnpgBackups.name,
        endpoint: nishirCnpgBackups.endpoint,
      },
    };
  }),
);
