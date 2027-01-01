//! Stands between the page and the assistant, and reads every message. A page
//! could be made to say anything, and so could an assistant that read something
//! bad. So only what a conversation needs gets through, and the rest is refused
//! here. Nothing in it waits or changes anything outside.

use crate::assistants::{Assistant, TOOL_SERVER};
use crate::messages::AcpMessage;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::HashSet;

/// Where a message goes on to. It is never lost without a reason of ours.
#[derive(Debug, PartialEq)]
pub enum Passed {
    ToAgent(AcpMessage),
    ToPage(AcpMessage),
    Nowhere,
}

/// What a message is, by what JSON-RPC says that it has.
enum Kind {
    Request { id: Value, method: String },
    Notice { method: String },
    Answer { id: Value },
    Other,
}

const NOT_FOUND: i32 = -32601;
const INVALID: i32 = -32602;

#[derive(Deserialize, Serialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum Part {
    Text {
        text: String,
    },
    // A link to a file is no part of this: the assistant would open it.
    #[serde(rename_all = "camelCase")]
    Image {
        data: String,
        mime_type: String,
    },
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Prompt {
    session_id: String,
    prompt: Vec<Part>,
}

#[derive(Deserialize, Serialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum TextOnly {
    Text { text: String },
}

/// Only one that the page itself is. The others would run or reach something.
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum Server {
    #[serde(rename_all = "camelCase")]
    Acp { server_id: String },
}

#[derive(Deserialize)]
struct SystemPrompt {
    content: Vec<TextOnly>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct NewSession {
    mcp_servers: Vec<Server>,
    system_prompt: Option<SystemPrompt>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct Stop {
    session_id: String,
}

#[derive(Deserialize)]
struct ToolUse {
    update: Update,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Update {
    tool_call_id: String,
    name: Option<String>,
    raw_input: Option<Value>,
    #[serde(rename = "_meta")]
    meta: Option<Value>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ToolCall {
    tool_call_id: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Choice {
    option_id: String,
    kind: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Permission {
    tool_call: ToolCall,
    options: Vec<Choice>,
}

fn read<T: for<'de> Deserialize<'de>>(value: Option<&Value>) -> Option<T> {
    T::deserialize(value?).ok()
}

fn kind_of(message: &AcpMessage) -> Kind {
    let id = message.get("id");
    let method = message.get("method");
    match (id, method) {
        (Some(id @ (Value::String(_) | Value::Number(_))), Some(Value::String(method))) => {
            Kind::Request {
                id: id.clone(),
                method: method.clone(),
            }
        }
        (None, Some(Value::String(method))) => Kind::Notice {
            method: method.clone(),
        },
        (Some(id @ (Value::String(_) | Value::Number(_))), None) => Kind::Answer { id: id.clone() },
        _ => Kind::Other,
    }
}

/// A message with these parts. Each is left out when it is nothing.
fn message<const N: usize>(parts: [(&str, Option<Value>); N]) -> AcpMessage {
    let mut message = AcpMessage::new();
    message.insert("jsonrpc".to_owned(), json!("2.0"));
    for (name, part) in parts {
        if let Some(part) = part {
            message.insert(name.to_owned(), part);
        }
    }
    message
}

fn refusal(id: Value, code: i32) -> AcpMessage {
    let error = json!({
        "code": code,
        "message": "The companion does not let this through.",
    });
    message([("id", Some(id)), ("error", Some(error))])
}

/// An answer as it came, without what does not belong in one.
fn answer(id: Value, whole: &AcpMessage) -> AcpMessage {
    message([
        ("id", Some(id)),
        ("result", whole.get("result").cloned()),
        ("error", whole.get("error").cloned()),
    ])
}

/// All that is said, as one text. So none begins with "/", which is a command.
fn prompt_of(Prompt { session_id, prompt }: Prompt) -> Value {
    let mut said = vec!["Asked in the app:".to_owned()];
    let mut pictures = vec![];
    for part in prompt {
        match part {
            Part::Text { text } => said.push(text),
            picture @ Part::Image { .. } => pictures.push(picture),
        }
    }
    let text = Part::Text {
        text: said.join("\n\n"),
    };
    let parts: Vec<Part> = std::iter::once(text).chain(pictures).collect();
    json!({ "sessionId": session_id, "prompt": parts })
}

/// Yes, once, to the tools of the page, and no to all else.
fn decision_of(permission: &Permission, own: &HashSet<String>) -> Value {
    let wanted = if own.contains(&permission.tool_call.tool_call_id) {
        "allow_once"
    } else {
        "reject_once"
    };
    permission
        .options
        .iter()
        .find(|choice| choice.kind == wanted)
        .map_or_else(
            || json!({ "outcome": "cancelled" }),
            |choice| json!({ "outcome": "selected", "optionId": choice.option_id }),
        )
}

/// Codex names the server of a tool, and Claude has it in the name.
fn is_own(update: &Update) -> bool {
    let named = update
        .name
        .as_ref()
        .is_some_and(|name| name.starts_with(&format!("mcp__{TOOL_SERVER}__")));
    let at = |value: &Option<Value>, key: &str| value.as_ref()?.get(key).cloned();
    named
        || (at(&update.raw_input, "server") == Some(json!(TOOL_SERVER))
            && at(&update.meta, "is_mcp_tool_call") == Some(json!(true)))
}

/// One for each conversation.
pub struct Gate {
    assistant: Assistant,
    /// An empty folder. What a page names as its folder is not looked at.
    folder: String,
    /// What the page asked, and has no answer to yet. Each gets through once.
    of_page: HashSet<Value>,
    of_agent: HashSet<Value>,
    /// The uses of the page's own tools, which the assistant told of.
    own: HashSet<String>,
}

impl Gate {
    pub fn new(assistant: Assistant, folder: String) -> Self {
        Self {
            assistant,
            folder,
            of_page: HashSet::new(),
            of_agent: HashSet::new(),
            own: HashSet::new(),
        }
    }

    fn session_of(&self, asked: NewSession) -> Value {
        let servers: Vec<Value> = asked
            .mcp_servers
            .into_iter()
            .take(1)
            .map(|Server::Acp { server_id }| {
                json!({ "type": "acp", "serverId": server_id, "name": TOOL_SERVER })
            })
            .collect();
        let mut session = json!({
            "cwd": self.folder,
            "mcpServers": servers,
            "_meta": self.assistant.session,
        });
        if let Some(SystemPrompt { content }) = asked.system_prompt {
            session["systemPrompt"] =
                json!({ "mode": self.assistant.instructions, "content": content });
        }
        session
    }

    /// What the page asks for, as the assistant may hear it.
    fn params_for(&self, method: &str, given: Option<&Value>) -> Result<Value, i32> {
        match (method, self.assistant.sign_in) {
            ("initialize", _) => Ok(json!({ "protocolVersion": 1, "clientCapabilities": {} })),
            ("authenticate", Some(sign_in)) => Ok(json!({ "methodId": sign_in })),
            ("session/new", _) => read(given)
                .map(|asked| self.session_of(asked))
                .ok_or(INVALID),
            ("session/prompt", _) => read(given).map(prompt_of).ok_or(INVALID),
            _ => Err(NOT_FOUND),
        }
    }

    /// Hears what the page says.
    pub fn hear_page(&mut self, said: &AcpMessage) -> Passed {
        match kind_of(said) {
            Kind::Request { id, method } => match self.params_for(&method, said.get("params")) {
                Ok(params) => {
                    self.of_page.insert(id.clone());
                    Passed::ToAgent(message([
                        ("id", Some(id)),
                        ("method", Some(json!(method))),
                        ("params", Some(params)),
                    ]))
                }
                Err(code) => Passed::ToPage(refusal(id, code)),
            },
            Kind::Answer { id } if self.of_agent.remove(&id) => Passed::ToAgent(answer(id, said)),
            Kind::Notice { method } if method == "session/cancel" => {
                read::<Stop>(said.get("params")).map_or(Passed::Nowhere, |stop| {
                    Passed::ToAgent(message([
                        ("method", Some(json!(method))),
                        ("params", Some(json!(stop))),
                    ]))
                })
            }
            _ => Passed::Nowhere,
        }
    }

    fn asked_by_agent(&mut self, id: Value, method: &str, params: Option<&Value>) -> Passed {
        if method == "mcp/message" {
            self.of_agent.insert(id.clone());
            return Passed::ToPage(message([
                ("id", Some(id)),
                ("method", Some(json!(method))),
                ("params", params.cloned()),
            ]));
        }
        let permission = read::<Permission>(params);
        match permission {
            Some(permission) if method == "session/request_permission" => {
                let outcome = json!({ "outcome": decision_of(&permission, &self.own) });
                Passed::ToAgent(message([("id", Some(id)), ("result", Some(outcome))]))
            }
            _ => Passed::ToAgent(refusal(id, NOT_FOUND)),
        }
    }

    /// Hears what the assistant says.
    pub fn hear_agent(&mut self, said: &AcpMessage) -> Passed {
        let params = said.get("params");
        match kind_of(said) {
            Kind::Request { id, method } => self.asked_by_agent(id, &method, params),
            Kind::Answer { id } if self.of_page.remove(&id) => Passed::ToPage(answer(id, said)),
            Kind::Notice { method } if method == "session/update" => {
                if let Some(ToolUse { update }) = read::<ToolUse>(params)
                    && is_own(&update)
                {
                    self.own.insert(update.tool_call_id);
                }
                Passed::ToPage(message([
                    ("method", Some(json!(method))),
                    ("params", params.cloned()),
                ]))
            }
            _ => Passed::Nowhere,
        }
    }
}

#[cfg(test)]
#[path = "gate_tests.rs"]
mod tests;
