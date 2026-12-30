import { studioApps, studioSite } from "../apps";
import { developmentPorts } from "../ports";

const www = /^www\./;

const sites = [studioSite, ...studioApps];

/** The sites of the studio by their host, online and while they are made. */
const names = new Map<string, string>([
  ...sites.map(({ name, href }) => [new URL(href).host, name] as const),
  ...Object.entries(developmentPorts).flatMap(([app, port]) => {
    const name =
      app === "www"
        ? studioSite.name
        : sites.find((site) => site.name.toLowerCase() === app)?.name;
    return name ? [[`localhost:${String(port)}`, name] as const] : [];
  }),
]);

/**
 * What to call the site that an address leads to: the name of an app of the
 * studio, or the host of any other. Null for what stays in the app that shows
 * the link, such as a path, and for what is no page, such as `mailto:`.
 */
export function siteNameOf(address: string): string | null {
  if (!URL.canParse(address)) return null;
  const { host, protocol } = new URL(address);
  if (protocol !== "https:" && protocol !== "http:") return null;
  return names.get(host) ?? host.replace(www, "");
}
