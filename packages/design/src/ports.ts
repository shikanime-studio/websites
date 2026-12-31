/**
 * The port of each app's development server. Every app has its own, so that all
 * of them can run at once, and find each other.
 */
export const developmentPorts = {
  accounts: 3101,
  boites: 3108,
  docs: 3104,
  fade: 3000,
  hakurei: 3109,
  links: 3105,
  reiya: 3103,
  sorties: 3107,
  // Its code is gone, but it is online until its last tickets are answered.
  // Accounts still knows it, and nothing starts here.
  support: 3110,
  transfert: 5173,
  www: 3106,
} as const;

export type AppName = keyof typeof developmentPorts;

/** Where an app is while it is worked on. */
export const developmentSite = (name: AppName): string =>
  `http://localhost:${String(developmentPorts[name])}`;
