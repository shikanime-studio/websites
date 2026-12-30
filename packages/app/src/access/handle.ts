import { Schema, SchemaTransformation } from "effect";

/**
 * The one name that someone has in every app of the studio, such as
 * `shikanime`. Accounts keeps it. It stands in addresses, so it has nothing
 * that an address would have to escape, and capitals make no difference.
 */
export const HandleSchema = Schema.Trim.pipe(
  Schema.decode(SchemaTransformation.toLowerCase()),
).check(
  Schema.isPattern(/^[a-z0-9-]{2,48}$/, {
    message: "Expected 2 to 48 letters, digits or dashes",
  }),
);

/** The shortest and the longest there are. */
export const handleLength = { least: 2, most: 48 } as const;

/**
 * What nobody can choose: the pages of the apps, which a handle would hide
 * behind, and names that would pass for the studio.
 */
export const reservedHandles: ReadonlySet<string> = new Set([
  ...[
    "accounts",
    "boites",
    "docs",
    "fade",
    "guide",
    "hakurei",
    "links",
    "reiya",
  ],
  ...["sorties", "transfert", "www"],
  ...["404", "about", "api", "app", "apps", "assets", "auth", "blog"],
  ...["consent", "contact", "explore", "help", "home", "legal", "login"],
  ...["logout", "me", "new", "news", "one-tap", "plugins", "preferences"],
  ...["privacy", "profile", "projects", "public", "rpc", "search", "security"],
  ...["settings", "sign-in", "sign-in-failed", "sign-out", "sign-up", "static"],
  ...["terms", "whats-new"],
  ...["admin", "administrator", "all", "everyone", "moderator", "nobody"],
  ...["null", "official", "root", "shikanime-studio", "staff", "studio"],
  ...["support", "system", "team", "undefined"],
]);

/** A handle that someone may choose, if nobody has it yet. */
export const NewHandleSchema = HandleSchema.check(
  Schema.makeFilter(
    (handle) => !reservedHandles.has(handle) || "This handle is taken",
  ),
);
