import type { ToolApp } from "@shikanime-studio/mcp/apps";
import type { ChildProcessByStdio } from "node:child_process";
import type { Readable, Writable } from "node:stream";
import { Buffer } from "node:buffer";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { createInterface } from "node:readline";
import { developmentSite } from "@shikanime-studio/design/ports";
import { nameOf } from "@shikanime-studio/mcp/names";
import { Schema } from "effect";
import { findProgram, keepSignIn } from "./built";

/** An assistant app, for the browser tests: it starts the program and asks. */

const Said = Schema.fromJsonString(
  Schema.Struct({
    id: Schema.optionalKey(Schema.Finite),
    method: Schema.optionalKey(Schema.String),
    result: Schema.optionalKey(Schema.Unknown),
  }),
);

const Result = Schema.Struct({
  isError: Schema.optionalKey(Schema.Boolean),
  content: Schema.Array(
    Schema.Struct({
      type: Schema.String,
      text: Schema.optionalKey(Schema.String),
      data: Schema.optionalKey(Schema.String),
      mimeType: Schema.optionalKey(Schema.String),
    }),
  ),
  /** What a test reads of an answer is for the test to say. */
  structuredContent: Schema.optionalKey(Schema.Unknown),
});

const Tools = Schema.Struct({
  tools: Schema.Array(Schema.Struct({ name: Schema.String })),
});

export interface Assistant {
  /** What the tabs of the same person know too. */
  readonly key: string;
  /** The file with what it keeps of a sign-in. */
  readonly kept: string;
  /** Asks for a tool of the app, by the short name that the app has for it. */
  readonly call: (tool: string, input?: object) => Promise<typeof Result.Type>;
  /** The same for another app. */
  readonly callIn: (
    app: ToolApp,
    tool: string,
    input?: object,
  ) => Promise<typeof Result.Type>;
  /** How often it heard that the tools changed. */
  readonly changes: () => number;
  /** The names of all tools that the assistant has now. */
  readonly offered: () => Promise<readonly string[]>;
  readonly stop: () => Promise<void>;
}

export interface AssistantOptions {
  /** Whether someone has signed in to the program before. */
  readonly isSignedIn?: boolean;
  /** Other settings, as `policy.rs` names them. */
  readonly settings?: Readonly<Record<string, string>>;
}

/** Starts the program, with the development servers for its apps. */
function startProgram(key: string, options: AssistantOptions) {
  const { isSignedIn = true, settings } = options;
  const base = mkdtempSync(join(tmpdir(), "studio-assistant-"));
  const kept = keepSignIn(base, key, !isSignedIn);
  const program = spawn(findProgram(), ["mcp"], {
    stdio: ["pipe", "pipe", "inherit"],
    env: {
      ...process.env,
      STUDIO_DEVELOPMENT: "true",
      STUDIO_OPENS_BROWSER: "false",
      STUDIO_ACCOUNTS: developmentSite("accounts"),
      ...settings,
      XDG_CONFIG_HOME: base,
    },
  });
  return { kept, program };
}

/** Talks with the program a line at a time, each question by its number. */
function talkWith({
  stdin,
  stdout,
}: ChildProcessByStdio<Writable, Readable, null>) {
  const waiting = new Map<number, (result: unknown) => void>();
  let changes = 0;
  createInterface({ input: stdout }).on("line", (line) => {
    const { id, method, result } = Schema.decodeUnknownSync(Said)(line);
    if (method === "notifications/tools/list_changed") changes++;
    if (id !== undefined) waiting.get(id)?.(result);
  });
  let last = 0;
  const say = (message: object) => {
    const text = `${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`;
    stdin.write(Buffer.from(text));
  };
  const request = (method: string, params: object) =>
    new Promise((resolve) => {
      const id = ++last;
      waiting.set(id, resolve);
      say({ id, method, params });
    });
  return { say, request, changes: () => changes };
}

/** An assistant that has the program, and may ask for the tools of an app. */
export async function startAssistant(
  app: ToolApp,
  options: AssistantOptions = {},
): Promise<Assistant> {
  const key = randomBytes(32).toString("hex");
  const { kept, program } = startProgram(key, options);
  const { say, request, changes } = talkWith(program);
  await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "claude", title: "Claude", version: "1" },
  });
  say({ method: "notifications/initialized" });

  const callIn: Assistant["callIn"] = async (app, tool, input = {}) =>
    Schema.decodeUnknownSync(Result)(
      await request("tools/call", {
        name: nameOf(app, tool),
        arguments: input,
      }),
    );

  return {
    key,
    kept,
    changes,
    callIn,
    call: (tool, input) => callIn(app, tool, input),
    offered: async () => {
      const { tools } = Schema.decodeUnknownSync(Tools)(
        await request("tools/list", {}),
      );
      return tools.map(({ name }) => name);
    },
    stop: async () => {
      const gone = once(program, "exit");
      program.kill();
      await gone;
    },
  };
}
