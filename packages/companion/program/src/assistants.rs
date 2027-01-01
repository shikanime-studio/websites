//! How each assistant is started, so that it has the tools of the page and
//! nothing else. They are made for code, and would read files and run commands.

use crate::messages::AssistantId;
use serde_json::{Value, json};
use std::path::Path;

/// What the tools of the page are called, whatever the page says.
pub const TOOL_SERVER: &str = "fade";

pub struct Assistant {
    /// The program that the person installed.
    pub program: &'static str,
    pub flags: &'static [&'static str],
    /// Where the adapter is told which program to run.
    pub program_variable: &'static str,
    /// What it is told with every conversation.
    pub session: Value,
    /// Whether instructions stand in place of its own, or after them.
    pub instructions: &'static str,
    /// How it opens a page to sign in, when it does that by itself.
    pub sign_in: Option<&'static str>,
}

/// All of Codex that reaches beyond the conversation.
const CODEX_OFF: [&str; 11] = [
    "shell_tool",
    "unified_exec",
    "apps",
    "multi_agent",
    "plugins",
    "browser_use",
    "computer_use",
    "image_generation",
    "view_image",
    "hooks",
    "goals",
];

/// What keeps an assistant to the tools. `home` is a folder of its own.
pub fn environment(id: AssistantId, home: &Path) -> Vec<(&'static str, String)> {
    match id {
        AssistantId::Codex => {
            let off: serde_json::Map<_, _> = CODEX_OFF
                .iter()
                .map(|name| ((*name).to_owned(), Value::Bool(false)))
                .collect();
            let config = json!({ "web_search": "disabled", "features": off });
            vec![
                // Without the servers and rules that someone set up for their code.
                ("CODEX_HOME", home.to_string_lossy().into_owned()),
                ("CODEX_CONFIG", config.to_string()),
                ("INITIAL_AGENT_MODE", "read-only".to_owned()),
            ]
        }
        AssistantId::Claude => vec![],
    }
}

pub fn assistant(id: AssistantId) -> Assistant {
    match id {
        AssistantId::Codex => Assistant {
            program: "codex",
            flags: &[],
            program_variable: "CODEX_PATH",
            session: json!({}),
            instructions: "append",
            sign_in: Some("chat-gpt"),
        },
        AssistantId::Claude => Assistant {
            program: "claude",
            // Anthropic lets no other app use a plan of claude.ai. An API key is fine.
            flags: &["--hide-claude-auth"],
            program_variable: "CLAUDE_CODE_EXECUTABLE",
            session: json!({
                "claudeCode": {
                    "options": {
                        "tools": [],
                        "settingSources": [],
                        "strictMcpConfig": true,
                        "allowedTools": [format!("mcp__{TOOL_SERVER}")],
                    },
                },
            }),
            instructions: "override",
            sign_in: None,
        },
    }
}
