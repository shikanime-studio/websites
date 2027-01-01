import type { ToolApp } from "../apps";
import { Buffer } from "node:buffer";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { Schema } from "effect";
import { nameOf } from "../names";
import { keepSignIn } from "./kept";

/** An assistant app, for the browser tests: it starts the program and asks. */

const folder = fileURLToPath(new URL("../..", import.meta.url));

const Said = Schema.fromJsonString(
  Schema.Struct({
    id: Schema.optionalKey(Schema.Finite),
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
  /** Asks for a tool of the app, by the short name that the app has for it. */
  readonly call: (tool: string, input?: object) => Promise<typeof Result.Type>;
  /** The names of all tools that the assistant has now. */
  readonly offered: () => Promise<readonly string[]>;
  readonly stop: () => void;
}

interface ProgramOptions {
  /** Who is signed in to it, or null for nobody. */
  readonly key: string | null;
}

/** A folder for what the program keeps. */
function folderWith({ key }: ProgramOptions) {
  const base = mkdtempSync(join(tmpdir(), "studio-mcp-"));
  if (key !== null) keepSignIn(base, key);
  return base;
}

/** Starts the program, with the development servers for its apps. */
function startProgram(options: ProgramOptions) {
  execFileSync("pnpm", ["run", "build"], { cwd: folder });
  return spawn(process.execPath, [join(folder, "dist/studio-mcp.js")], {
    stdio: ["pipe", "pipe", "inherit"],
    env: {
      ...process.env,
      STUDIO_DEVELOPMENT: "true",
      STUDIO_OPENS_BROWSER: "false",
      XDG_CONFIG_HOME: folderWith(options),
    },
  });
}

/** Talks with the program a line at a time, each question by its number. */
function talkWith({ stdin, stdout }: ReturnType<typeof startProgram>) {
  const waiting = new Map<number, (result: unknown) => void>();
  createInterface({ input: stdout }).on("line", (line) => {
    const { id, result } = Schema.decodeUnknownSync(Said)(line);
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
  return { say, request };
}

/** An assistant that has the program, and may ask for the tools of an app. */
export async function startAssistant(
  app: ToolApp,
  /** Whether someone has signed in to it before. */
  { isSignedIn = true }: { readonly isSignedIn?: boolean } = {},
): Promise<Assistant> {
  const key = randomBytes(32).toString("hex");
  const program = startProgram({ key: isSignedIn ? key : null });
  const { say, request } = talkWith(program);
  await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "claude", title: "Claude", version: "1" },
  });
  say({ method: "notifications/initialized" });

  return {
    key,
    call: async (tool, input = {}) =>
      Schema.decodeUnknownSync(Result)(
        await request("tools/call", {
          name: nameOf(app, tool),
          arguments: input,
        }),
      ),
    offered: async () => {
      const { tools } = Schema.decodeUnknownSync(Tools)(
        await request("tools/list", {}),
      );
      return tools.map(({ name }) => name);
    },
    stop: () => {
      program.kill();
    },
  };
}
