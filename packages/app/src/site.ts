/** The port each app's development server takes, unless it is told another. */
const developmentPorts = {
  accounts: 3101,
  fade: 3000,
  reiya: 3103,
  sorties: 5173,
  transfert: 5173,
};

export type SiteName = keyof typeof developmentPorts;

/**
 * Where an app lives. Workers builds do not inject Vite variables, so the
 * deployed bundle takes its address from here. `override` is for development.
 */
export function siteOf(
  name: SiteName,
  override?: string,
  isDevelopment: boolean = import.meta.env.DEV,
): string {
  return (
    override ??
    (isDevelopment
      ? `http://localhost:${String(developmentPorts[name])}`
      : `https://${name}.shikanime.studio`)
  );
}
