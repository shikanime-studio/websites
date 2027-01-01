import type { SiteName } from "./site";
import { Struct } from "effect";

/**
 * Assistants that reach an app from elsewhere, such as Claude on the web. Each
 * app has an address for them, and Accounts says who they come for.
 */

/** The apps that an assistant can use. Links has nothing for one yet. */
export type AssistantApp = Exclude<SiteName, "links">;

/** What someone allows an assistant, for each app apart. */
export const assistantScopes = {
  accounts: "accounts.assistant",
  boites: "boites.assistant",
  fade: "fade.assistant",
  reiya: "reiya.assistant",
  sorties: "sorties.assistant",
  transfert: "transfert.assistant",
} as const satisfies Record<AssistantApp, string>;

export const assistantApps = Struct.keys(assistantScopes);

/** Where an app answers assistants, below its site. */
export const assistantPath = "/mcp";

/**
 * What an assistant is given to connect to an app. Its tokens name it too, so
 * that they are good for nothing else there.
 */
export const assistantAddress = (site: string): string =>
  `${site}${assistantPath}`;

/**
 * The programs of the studio on someone's computer, which assistants there
 * start. They sign in together, and once for all apps.
 */
export const programsClient = "studio-programs";

/** What someone allows them: to use whichever of the apps they have open. */
export const programsScope = "accounts.local";

/** What their tokens name, which every app takes as well as its own address. */
export const programsAddress = (accountsSite: string): string =>
  `${accountsSite}/programs`;

/**
 * Says what an assistant is called: from a program to an app, which can't know
 * it otherwise, and from an app to the room. A header takes no other letters, so
 * it is encoded as in an address.
 */
export const assistantHeader = "x-studio-assistant";

interface KnownAssistant {
  readonly name: string;
  /** What the address of the page that says who it is begins with. */
  readonly page: string;
}

/**
 * The assistants that may ask people in. Each shows a page on the site of its
 * maker instead of a secret, so nobody else can take its name.
 */
const known: readonly KnownAssistant[] = [
  { name: "Claude", page: "https://claude.ai/oauth/" },
  // Codex has its page there too.
  { name: "ChatGPT", page: "https://chatgpt.com/oauth/" },
  { name: "VS Code", page: "https://vscode.dev/oauth/" },
  { name: "Zed", page: "https://zed.dev/oauth/" },
];

/** What an assistant is called, by the address of its page, if it is known. */
export function assistantNamed(address: string): string | undefined {
  // Another spelling of an address may lead to another page.
  if (!URL.canParse(address) || new URL(address).href !== address) {
    return undefined;
  }
  return known.find(({ page }) => address.startsWith(page))?.name;
}
