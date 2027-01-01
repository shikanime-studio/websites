import type { AssistantApp } from "@shikanime-studio/sdk/assistants";
import type { ToolDefinition } from "./apps/inputs";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Struct } from "effect";
import { tools as accounts } from "./apps/accounts";
import { tools as boites } from "./apps/boites";
import {
  instructionsFor as aboutFade,
  tools as fade,
  toolNames as fadeTools,
} from "./apps/fade";
import fadeCommands from "./apps/fade-commands.json";
import { tools as reiya } from "./apps/reiya";
import { tools as sorties } from "./apps/sorties";
import { tools as transfert } from "./apps/transfert";

/** The apps that an assistant can use. A new one is an entry here. */

interface App {
  readonly title: string;
  /** The page with its settings. */
  readonly settings: string;
  /** What an assistant should know before it starts, of this app alone. */
  readonly instructions: string;
  readonly tools: Readonly<Record<string, ToolDefinition>>;
  /** What is in a list whose entries only the app itself understands. */
  readonly items?: Readonly<Record<string, object>>;
}

/** Every app that an assistant can use. */
export type ToolApp = AssistantApp;

export const apps: Readonly<Record<ToolApp, App>> = {
  fade: {
    title: "Fade",
    settings: "/settings",
    instructions: aboutFade(fadeTools, (tool) => `fade_${tool}`),
    tools: fade,
    items: { commands: fadeCommands },
  },
  sorties: {
    title: "Sorties",
    settings: "/settings",
    instructions:
      "Sorties plans going out with other people. An assistant can start a sortie and fill it in, and the user invites people and chooses the date on its page.",
    tools: sorties,
  },
  transfert: {
    title: "Transfert",
    settings: "/settings",
    instructions:
      "Transfert sends large files by a link. An assistant can see the links that the user sent and change what they say, and not send files or take a link back.",
    tools: transfert,
  },
  boites: {
    title: "Boites",
    settings: "/settings",
    instructions:
      "Boites keeps the user's files in folders. An assistant can see their names and sort them, and not read, add or delete a file.",
    tools: boites,
  },
  reiya: {
    title: "Reiya",
    settings: "/settings",
    instructions:
      "Reiya lists anime conventions, the artists there and their merch. It is public and an assistant can only look. The id of a convention also names it in Sorties, after reiya:.",
    tools: reiya,
  },
  accounts: {
    title: "Accounts",
    settings: "/preferences",
    instructions:
      "Accounts holds the user's one account for all of the apps. An assistant can only look at the notifications and at which apps are connected.",
    tools: accounts,
  },
};

/** Where an assistant app reads who makes these tools. */
export const studioSite = "https://shikanime.studio";

export const appNames = Struct.keys(apps);

export type SiteOfApp = (app: ToolApp) => string;

/** Where the apps are, or where they are while they are worked on. */
export const sitesOf =
  (isDevelopment: boolean): SiteOfApp =>
  (app) =>
    siteOf(app, undefined, isDevelopment);

/** The app whose page asks to connect, by the site that the browser names. */
export const appAt = (
  origin: string | undefined,
  siteOfApp: SiteOfApp,
): ToolApp | undefined => appNames.find((app) => siteOfApp(app) === origin);
