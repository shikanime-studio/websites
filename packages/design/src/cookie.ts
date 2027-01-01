import { studioSite } from "./apps";
import { usualChoiceKept } from "./usual";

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
  {
    hostname,
    protocol,
    kept = usualChoiceKept,
  }: {
    hostname: string;
    protocol: string;
    /** For how many seconds. */
    kept?: number;
  },
): string {
  return [
    `${name}=${value}`,
    "Path=/",
    `Max-Age=${String(kept)}`,
    "SameSite=Lax",
    ...(isStudioHost(hostname) ? [`Domain=${studioHost}`] : []),
    ...(protocol === "https:" ? ["Secure"] : []),
  ].join("; ");
}
