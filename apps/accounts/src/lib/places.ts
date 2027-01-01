const hosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Where an address leads, as people know it: the name of a site, or "here" for
 * a program on the device. None for what opens an app, such as `vscode:`.
 */
export function placeOf(address: string): string | undefined {
  if (!URL.canParse(address)) return undefined;
  const { host, hostname } = new URL(address);
  if (hosts.has(hostname)) return "here";
  return host === "" ? undefined : host;
}
