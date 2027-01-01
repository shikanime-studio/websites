import type { SiteName } from "./site";

/**
 * What an app can do in another one, for someone who allowed it in Accounts.
 * One name for each app and action, so that allowing one allows nothing else.
 */
export const accessScopes = {
  /** Send files, and take them back. */
  transfert: "transfert.send",
  /** Find people who agreed to it by their name, to invite them. */
  people: "accounts.people.find",
  /** Keep files in someone's boxes, and read them. */
  files: "boites.files",
  /** See someone's sorties about a thing of the app that asks. */
  sorties: "sorties.about.read",
  /** See which sorties someone is on, and send files to the people on them. */
  "sorties-files": "sorties.files.send",
  /** Plan a sortie that is theirs. */
  "sorties-plan": "sorties.plan",
  /** Show a sortie on someone's page of links. */
  "links-sorties": "links.sorties.show",
} as const;

/** What an app can be allowed to do in another one. */
export type Access = keyof typeof accessScopes;

/** The app where each of them counts. */
export const accessApps = {
  transfert: "transfert",
  people: "accounts",
  files: "boites",
  sorties: "sorties",
  "sorties-files": "sorties",
  "sorties-plan": "sorties",
  "links-sorties": "links",
} as const satisfies Record<Access, SiteName>;

export const isAccess = (name: string): name is Access =>
  Object.hasOwn(accessScopes, name);

/**
 * What an app can do in another one in its own name, with nobody signed in. No
 * person is asked for these: the studio gives them when it registers the app.
 */
export const ownScopes = {
  /** Open the boxes that it made, for whoever they are. */
  boxes: "boites.own",
  /** Ask what someone is in the studio, for pages that only admins see. */
  roles: "accounts.roles.read",
  /** Take from the credit of people, for what they use of the app. */
  credit: "accounts.credit.take",
} as const;

export type OwnAccess = keyof typeof ownScopes;

/** The app where each of them counts. */
export const ownAccessApps = {
  boxes: "boites",
  roles: "accounts",
  credit: "accounts",
} as const satisfies Record<OwnAccess, SiteName>;

export const isOwnAccess = (name: string): name is OwnAccess =>
  Object.hasOwn(ownScopes, name);

/** What an app asks Accounts for, to know someone and stay connected. */
export const signInScopes = [
  "openid",
  "profile",
  "email",
  "offline_access",
] as const;

/** Everything that a person can allow in Accounts. */
export const studioScopes: readonly string[] = [
  ...signInScopes,
  ...Object.values(accessScopes),
];

/**
 * How Better Auth names this permission. It is kept apart from the sign-in,
 * whose tokens would otherwise take its place.
 */
export const accessProviderOf = <Name extends Access>(access: Name) =>
  `accounts-${access}` as const;
