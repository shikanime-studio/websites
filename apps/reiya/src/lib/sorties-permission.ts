import { NotAllowed } from "@shikanime-studio/foundation/access/contract";
import { permissionFor } from "@shikanime-studio/foundation/access/permission";
import { ReiyaRpcs } from "@shikanime-studio/reiya-sdk/contract";
import { askApp } from "@shikanime-studio/sdk/ask";
import { Effect } from "effect";
import { PAGE_POLICY } from "./config";

/** Letting Reiya see someone's sorties to a convention. */
export const sortiesPermission = permissionFor({
  page: "/sorties",
  other: "Sorties",
  access: "sorties",
  check: askApp(
    ReiyaRpcs,
    { url: "/rpc", within: PAGE_POLICY.accessWithin },
    (reiya) => reiya.maySeeSorties(),
  ).pipe(Effect.catchTag("NotConnected", () => Effect.fail(new NotAllowed()))),
});
