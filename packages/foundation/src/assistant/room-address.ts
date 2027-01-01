/** Where the open tab of an app and its room meet, below the site of the app. */
export const roomPath = "/api/assistant";

/** The address of the room of an app, `wss:` and all. */
export function roomAddress(site: string): string {
  const url = new URL(roomPath, site);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.href;
}
