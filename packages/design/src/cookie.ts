import { studioSite } from "./apps";

const year = 60 * 60 * 24 * 365;
const studioHost = new URL(studioSite.href).hostname;

/** The value a cookie has in a `Cookie` header. */
export function valueInCookie(
  name: string,
  header: string,
): string | undefined {
  for (const pair of header.split(";")) {
    const [key = "", value = ""] = pair.split("=");
    if (key.trim() === name) return value;
  }
  return undefined;
}

const isStudioHost = (hostname: string) =>
  hostname === studioHost || hostname.endsWith(`.${studioHost}`);

/**
 * The cookie that keeps a choice. On the studio's own addresses all apps read
 * the same one, so it is made once for all of them.
 */
export function studioCookie(
  name: string,
  value: string,
  { hostname, protocol }: { hostname: string; protocol: string },
): string {
  return [
    `${name}=${value}`,
    "Path=/",
    `Max-Age=${String(year)}`,
    "SameSite=Lax",
    ...(isStudioHost(hostname) ? [`Domain=${studioHost}`] : []),
    ...(protocol === "https:" ? ["Secure"] : []),
  ].join("; ");
}
