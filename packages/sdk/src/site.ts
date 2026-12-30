import type { AppName, ServiceName } from "@shikanime-studio/design/ports";
import { developmentSite } from "@shikanime-studio/design/ports";

/** The apps that find each other: those that people sign in to. */
export type SiteName = Exclude<AppName, "docs" | "hakurei" | "links" | "www">;

/**
 * Where an app or a service lives. Workers builds do not inject Vite variables, so the
 * deployed bundle takes its address from here. `override` is for development.
 */
export function siteOf(
  name: SiteName | ServiceName,
  override?: string,
  isDevelopment: boolean = import.meta.env.DEV,
): string {
  return (
    override ??
    (isDevelopment ? developmentSite(name) : `https://${name}.shikanime.studio`)
  );
}
