/**
 * What an app can do in another one, for someone who allowed it in Accounts.
 * One name for each app and action, so that allowing one allows nothing else.
 */
export const accessScopes = { transfert: "transfert.send" } as const;

/** The apps that others can use in someone's name. */
export type UsableApp = keyof typeof accessScopes;

export const isUsableApp = (name: string): name is UsableApp =>
  Object.hasOwn(accessScopes, name);

/** What an app asks Accounts for, to know someone and stay connected. */
export const signInScopes = [
  "openid",
  "profile",
  "email",
  "offline_access",
] as const;

/** Everything that Accounts can allow. */
export const studioScopes: readonly string[] = [
  ...signInScopes,
  ...Object.values(accessScopes),
];

/**
 * How Better Auth names the permission to use `app`. It is kept apart from the
 * sign-in, whose tokens would otherwise take its place.
 */
export const accessProviderOf = <App extends UsableApp>(app: App) =>
  `accounts-${app}` as const;
