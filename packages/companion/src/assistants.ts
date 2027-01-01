import type { AssistantId } from "./messages";

/**
 * How each assistant is started, so that it has the tools of the page and
 * nothing else. They are made for code, and would read files and run commands.
 */

/** What the tools of the page are called, whatever the page says. */
export const ToolServer = "fade";

export interface Assistant {
  /** The program that the person installed. */
  readonly program: string;
  readonly flags: ReadonlyArray<string>;
  /** Where the adapter is told which program to run. */
  readonly programVariable: string;
  /** What keeps it to the tools. `home` is a folder of its own. */
  readonly environment: (home: string) => Readonly<Record<string, string>>;
  /** What it is told with every conversation. */
  readonly session: Readonly<Record<string, unknown>>;
  /** Whether instructions stand in place of its own, or after them. */
  readonly instructions: "append" | "override";
  /** How it opens a page to sign in, when it does that by itself. */
  readonly signIn: string | null;
}

/** All of Codex that reaches beyond the conversation. */
const CodexOff = [
  ...["shell_tool", "unified_exec", "apps", "multi_agent", "plugins"],
  ...["browser_use", "computer_use", "image_generation", "view_image"],
  ...["hooks", "goals"],
];

const codex: Assistant = {
  program: "codex",
  flags: [],
  programVariable: "CODEX_PATH",
  environment: (home) => ({
    // Without the servers and rules that someone set up for their code.
    CODEX_HOME: home,
    CODEX_CONFIG: JSON.stringify({
      web_search: "disabled",
      features: Object.fromEntries(CodexOff.map((name) => [name, false])),
    }),
    INITIAL_AGENT_MODE: "read-only",
  }),
  session: {},
  instructions: "append",
  signIn: "chat-gpt",
};

const claude: Assistant = {
  program: "claude",
  // Anthropic lets no other app use a plan of claude.ai. An API key is fine.
  flags: ["--hide-claude-auth"],
  programVariable: "CLAUDE_CODE_EXECUTABLE",
  environment: () => ({}),
  session: {
    claudeCode: {
      options: {
        tools: [],
        settingSources: [],
        strictMcpConfig: true,
        allowedTools: [`mcp__${ToolServer}`],
      },
    },
  },
  instructions: "override",
  signIn: null,
};

export const assistants: Readonly<Record<AssistantId, Assistant>> = {
  codex,
  claude,
};
