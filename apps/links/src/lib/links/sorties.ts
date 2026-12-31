import type { Invitation } from "@shikanime-studio/sorties-sdk/invitation";
import type { PagePolicy } from "../policy";
import { NoSortie, SortiesAway } from "@shikanime-studio/links-sdk/contract";
import { Database } from "@shikanime-studio/platform";
import {
  Invitations,
  MostInvitations,
  tokenOfLink,
} from "@shikanime-studio/sorties-sdk/invitation";
import { eq } from "drizzle-orm";
import { Array, Duration, Effect, Option } from "effect";
import { linkSorties, pageLinks } from "../../schema";

/** The links of a page that open sorties, and what Sorties says of them. */

/** What Links keeps of what Sorties says. */
const keptOf = (
  { startsLocal, timezone, overAt }: Invitation,
  readAt: Date,
) => ({
  startsLocal,
  timezone,
  overAt: overAt === null ? null : new Date(overAt),
  readAt,
});

/** The sortie that an address opens. None for any other address. */
export const sortieAt = Effect.fn("sortieAt")(function* (
  url: string,
  { site }: { readonly site: string },
) {
  const token = tokenOfLink(site, url);
  if (Option.isNone(token)) return Option.none<Invitation>();
  const { read } = yield* Invitations;
  const [found] = yield* read([token.value]).pipe(
    Effect.tapError((error) =>
      Effect.logWarning("Sorties did not say what a link opens", error),
    ),
    Effect.mapError(() => new SortiesAway()),
  );
  return found === undefined
    ? yield* new NoSortie()
    : Option.some<Invitation>(found);
});

/** Writes down what a link opens, or that it opens no sortie. */
export const keepSortie = Effect.fn("keepSortie")(function* (
  linkId: string,
  sortie: Option.Option<Invitation>,
  { now }: { readonly now: Date },
) {
  yield* Database.query((db) =>
    db.delete(linkSorties).where(eq(linkSorties.linkId, linkId)),
  );
  if (Option.isNone(sortie)) return;
  const { value } = sortie;
  yield* Database.query((db) =>
    db
      .insert(linkSorties)
      .values({ linkId, shareToken: value.token, ...keptOf(value, now) }),
  );
});

interface Known {
  readonly link: typeof pageLinks.$inferSelect;
  readonly sortie: typeof linkSorties.$inferSelect | null;
}

type Told = Known & { readonly sortie: typeof linkSorties.$inferSelect };

const isOld =
  ({ now, sortieKnownFor }: Refreshing) =>
  (known: Known): known is Told =>
    known.sortie !== null &&
    known.sortie.readAt.getTime() + Duration.toMillis(sortieKnownFor) <=
      now.getTime();

type Refreshing = Pick<PagePolicy, "sortieKnownFor"> & { readonly now: Date };

/** The link with what Sorties says of it by now, which is also kept. */
const renewed = Effect.fnUntraced(function* (
  { link, sortie }: Told,
  told: Invitation,
  now: Date,
) {
  const kept = keptOf(told, now);
  yield* Database.query((db) =>
    db.update(linkSorties).set(kept).where(eq(linkSorties.linkId, link.id)),
  );
  if (told.title !== link.name) {
    yield* Database.query((db) =>
      db
        .update(pageLinks)
        .set({ name: told.title })
        .where(eq(pageLinks.id, link.id)),
    );
  }
  return {
    link: { ...link, name: told.title },
    sortie: { ...sortie, ...kept },
  };
});

/**
 * The same links, with what Sorties says of those that it was not asked about
 * for a while. When it does not answer, they stay as they were.
 */
export const refreshed = Effect.fn("refreshed")(function* (
  links: readonly Known[],
  options: Refreshing,
) {
  const old = links.filter(isOld(options)).slice(0, MostInvitations);
  if (!Array.isReadonlyArrayNonEmpty(old)) return links;
  const { read } = yield* Invitations;
  const told = yield* read(
    Array.dedupe(old.map(({ sortie }) => sortie.shareToken)),
  ).pipe(
    Effect.tapError((error) =>
      Effect.logWarning("Sorties did not say what is new", error),
    ),
    Effect.orElseSucceed((): readonly Invitation[] => []),
  );
  const byToken = new Map(told.map((each) => [each.token, each]));
  const byLink = new Map<string, Known>();
  for (const known of old) {
    const news = byToken.get(known.sortie.shareToken);
    if (news === undefined) continue;
    byLink.set(known.link.id, yield* renewed(known, news, options.now));
  }
  return links.map((known) => byLink.get(known.link.id) ?? known);
});
