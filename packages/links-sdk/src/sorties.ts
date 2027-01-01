import type { Duration } from "effect";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { SortieToken } from "@shikanime-studio/sorties-sdk/invitation";
import { Context, Effect, Layer, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { NoSortie, PageFull, SortiesAway } from "./contract";
import { usualShowing } from "./usual";

/**
 * Showing a sortie on someone's page of links from another app, in their name.
 */

/** Which app asks, and for whom, by their ids in Accounts. */
export class SortieLinksCaller extends Context.Service<
  SortieLinksCaller,
  { readonly app: string; readonly subject: string; readonly token: string }
>()("@shikanime-studio/links-sdk/SortieLinksCaller") {}

/** Refuses an app that nobody allowed to change their page. */
export class SortieLinksAccess extends RpcMiddleware.Service<
  SortieLinksAccess,
  { provides: SortieLinksCaller }
>()("@shikanime-studio/links-sdk/SortieLinksAccess", {
  error: NotAuthorized,
}) {}

/** Where Links answers the calls below. */
export const sortieLinksPath = "/rpc/sorties";

const payload = { sortie: SortieToken };
const Refused = Schema.Union([NotAuthorized, NoSortie, SortiesAway, PageFull]);

export class SortieLinksRpcs extends RpcGroup.make(
  /** Whether their page shows it. */
  Rpc.make("isShown", {
    payload,
    success: Schema.Boolean,
    /** Accounts may not say who they are. */
    error: NotAuthorized,
  }),
  /** Puts it below their other links. Once it is there, it stays as it is. */
  Rpc.make("show", { payload, error: Refused }),
).middleware(SortieLinksAccess) {}

/** `token` is what Accounts gave for it, which says who asks. */
interface Asked {
  readonly token: string;
  /** The end of the sortie's link. */
  readonly sortie: string;
}

/** The sorties on the page of someone who allowed the app to add them. */
export class SortieLinks extends Context.Service<
  SortieLinks,
  {
    readonly isShown: (
      asked: Asked,
    ) => Effect.Effect<boolean, NotAuthorized | AppAway>;
    readonly show: (
      asked: Asked,
    ) => Effect.Effect<void, typeof Refused.Type | AppAway>;
  }
>()("@shikanime-studio/links-sdk/SortieLinks") {}

/** Asks Links, which is at `site`. */
export const layer = ({
  site,
  within = usualShowing,
}: {
  readonly site: string;
  readonly within?: Duration.Input;
}) => {
  const url = `${site}${sortieLinksPath}`;
  return Layer.succeed(SortieLinks, {
    isShown: Effect.fn("SortieLinks.isShown")(({ token, sortie }) =>
      askApp(SortieLinksRpcs, { url, token, within }, (links) =>
        links.isShown({ sortie }),
      ).pipe(
        Effect.catchTag("RpcClientError", (cause) =>
          Effect.fail(new AppAway({ cause })),
        ),
      ),
    ),
    show: Effect.fn("SortieLinks.show")(({ token, sortie }) =>
      askApp(SortieLinksRpcs, { url, token, within }, (links) =>
        links.show({ sortie }),
      ).pipe(
        Effect.catchTag("RpcClientError", (cause) =>
          Effect.fail(new AppAway({ cause })),
        ),
      ),
    ),
  });
};
