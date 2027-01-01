import { spawn } from "node:child_process";
import { platform } from "node:os";
import { Effect } from "effect";

/** What opens an address in the user's browser, on each system. */
const openers: Readonly<Record<string, readonly [string, ...string[]]>> = {
  darwin: ["open"],
  win32: ["rundll32", "url.dll,FileProtocolHandler"],
};

/** Without a browser nothing happens, and the user has the link. */
export const openBrowser = (address: string) =>
  Effect.sync(() => {
    const [command, ...given] = openers[platform()] ?? ["xdg-open"];
    spawn(command, [...given, address], { stdio: "ignore", detached: true })
      .on("error", () => {})
      .unref();
  });
