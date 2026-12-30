/**
 * The port of each app's development server. Every app has its own, so that all
 * of them can run at once, and find each other.
 */
export const developmentPorts = {
  accounts: 3101,
  docs: 3104,
  fade: 3000,
  hakurei: 3109,
  links: 3105,
  reiya: 3103,
  sorties: 3107,
  transfert: 5173,
  www: 3106,
} as const;

export type AppName = keyof typeof developmentPorts;

/** The same for what has no page, and only answers the apps. */
export const servicePorts = {
  boites: 3108,
} as const;

export type ServiceName = keyof typeof servicePorts;

const ports = { ...developmentPorts, ...servicePorts };

/** Where an app or a service is while it is worked on. */
export const developmentSite = (name: AppName | ServiceName): string =>
  `http://localhost:${String(ports[name])}`;
