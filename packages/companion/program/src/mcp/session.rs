//! The tools as an MCP server on stdin and stdout, one message a line. It knows
//! the protocol of 2026-07-28, where every request says all about itself, and
//! the ones before, which begin with a greeting.

use super::studio::{Place, Studio};
use super::tab::{Answer, Request, Unanswered};
use super::told::Tool;
use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use serde::Deserialize;
use serde_json::{Map, Value, json};
use std::collections::HashMap;
use std::io;
use std::sync::Arc;
use tokio::io::{AsyncBufReadExt, AsyncWrite, AsyncWriteExt, BufReader};
use tokio::task::{AbortHandle, JoinSet};

const MODERN: &str = "2026-07-28";
/// The newest first, which is offered to who asks for one that is not known.
const GREETED: [&str; 4] = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const VERSION_KEY: &str = "io.modelcontextprotocol/protocolVersion";
const CLIENT_KEY: &str = "io.modelcontextprotocol/clientInfo";
const SERVER_KEY: &str = "io.modelcontextprotocol/serverInfo";
const SUBSCRIPTION_KEY: &str = "io.modelcontextprotocol/subscriptionId";
const TOOLS_CHANGED: &str = "notifications/tools/list_changed";

const NOT_JSON: i32 = -32700;
const NO_REQUEST: i32 = -32600;
const NO_METHOD: i32 = -32601;
const WRONG_PARAMS: i32 = -32602;
const WRONG_VERSION: i32 = -32022;

#[derive(Debug, PartialEq)]
struct Refusal {
    code: i32,
    message: String,
    data: Option<Value>,
}

fn refusal(code: i32, message: impl Into<String>) -> Refusal {
    Refusal {
        code,
        message: message.into(),
        data: None,
    }
}

/// Without an id nobody waits for an answer.
#[derive(Deserialize)]
struct Message {
    id: Option<Value>,
    method: Option<String>,
    #[serde(default)]
    params: Value,
}

fn name_in(client: &Value) -> Option<String> {
    let name = client["title"].as_str().or(client["name"].as_str());
    name.map(ToOwned::to_owned)
}

fn about() -> Value {
    json!({
        "name": "shikanime-studio",
        "title": "Shikanime Studio",
        "version": env!("CARGO_PKG_VERSION"),
        "websiteUrl": "https://shikanime.studio",
    })
}

fn capabilities() -> Value {
    json!({ "tools": { "listChanged": true } })
}

/// How a tool is told to assistants.
fn describe(place: &Place, tool: &Tool) -> Value {
    json!({
        "name": place.name_of(&tool.name),
        "title": tool.title,
        "description": tool.description,
        "inputSchema": tool.input_schema,
        "annotations": {
            "title": tool.title,
            "readOnlyHint": !tool.edits,
            "destructiveHint": false,
            "idempotentHint": !tool.edits,
            "openWorldHint": false,
        },
    })
}

fn tools_of(studio: &Studio) -> Value {
    let of = |place| {
        let tools = Place::tools(place).into_iter();
        tools.map(move |tool| describe(place, &tool))
    };
    json!({ "tools": studio.places.iter().flat_map(of).collect::<Vec<_>>() })
}

fn failed(text: &str) -> Value {
    json!({ "content": [{ "type": "text", "text": text }], "isError": true })
}

/// A picture that can't be read is left out.
fn answered(Answer { value, image }: Answer) -> Value {
    let image = image.filter(|image| STANDARD.decode(&image.data).is_ok());
    let picture = image
        .map(|image| json!({ "type": "image", "data": image.data, "mimeType": image.mime_type }));
    let text = json!({ "type": "text", "text": value.to_string() });
    let content: Vec<_> = picture.into_iter().chain([text]).collect();
    json!({ "content": content, "structuredContent": value, "isError": false })
}

/// What goes wrong is said in the result, for the model.
async fn call(
    studio: Arc<Studio>,
    name: String,
    input: Value,
    by: String,
) -> Result<Value, Refusal> {
    let Some((place, tool)) = studio.find(&name) else {
        return Err(refusal(WRONG_PARAMS, format!("Tool '{name}' not found")));
    };
    Ok(match studio.ask(place, Request { tool, input, by }).await {
        Ok(answer) => answered(answer),
        Err(Unanswered::Failed(message)) => failed(&message),
        Err(Unanswered::Away) => failed(&studio.how_to_connect(place).await),
    })
}

/// Which protocol a request goes by, and what it says of who asks.
#[derive(Clone, Debug, PartialEq)]
struct Asking {
    is_modern: bool,
    by: Option<String>,
}

struct Session<Out> {
    studio: Arc<Studio>,
    out: Out,
    /// Who greeted this program, with a protocol that begins so.
    greeted: Option<Asking>,
    /// The ids of requests to hear of changes.
    listening: Vec<Value>,
    calls: JoinSet<(Value, Value)>,
    /// What can still be called off, by the text of its id.
    running: HashMap<String, AbortHandle>,
}

impl<Out: AsyncWrite + Unpin> Session<Out> {
    async fn say(&mut self, message: &Value) -> io::Result<()> {
        let line = format!("{message}\n");
        self.out.write_all(line.as_bytes()).await?;
        self.out.flush().await
    }

    /// Who asks, by what comes with the request or by the greeting before.
    fn asking(&self, method: &str, params: &Value) -> Result<Asking, Refusal> {
        let meta = &params["_meta"];
        match (&meta[VERSION_KEY], &self.greeted) {
            (Value::String(version), _) if version == MODERN => Ok(Asking {
                is_modern: true,
                by: name_in(&meta[CLIENT_KEY]),
            }),
            (Value::Null, Some(greeted)) => Ok(greeted.clone()),
            (Value::Null, None) if matches!(method, "initialize" | "ping") => Ok(Asking {
                is_modern: false,
                by: None,
            }),
            (Value::Null, None) => Err(refusal(WRONG_PARAMS, "Invalid request metadata")),
            (requested, _) => Err(Refusal {
                data: Some(json!({ "supported": supported(), "requested": requested })),
                ..refusal(WRONG_VERSION, "Unsupported protocol version")
            }),
        }
    }

    fn greet(&mut self, params: &Value) -> Value {
        let asked = params["protocolVersion"].as_str();
        let known = GREETED.into_iter().find(|version| Some(*version) == asked);
        self.greeted = Some(Asking {
            is_modern: false,
            by: name_in(&params["clientInfo"]),
        });
        json!({
            "protocolVersion": known.unwrap_or(GREETED[0]),
            "capabilities": capabilities(),
            "serverInfo": about(),
            "instructions": self.studio.instructions,
        })
    }

    /// Answers later, so that a slow app holds up nothing else.
    fn start(&mut self, id: Value, asking: Asking, params: &Value) -> Result<(), Refusal> {
        let Some(name) = params["name"].as_str().map(ToOwned::to_owned) else {
            return Err(refusal(WRONG_PARAMS, "A tool needs its name"));
        };
        let input = match &params["arguments"] {
            Value::Null => Value::Object(Map::new()),
            given => given.clone(),
        };
        let by = asking.by.unwrap_or_else(|| "An assistant".to_owned());
        let studio = Arc::clone(&self.studio);
        let key = id.to_string();
        let running = self.calls.spawn(async move {
            let answer = call(studio, name, input, by).await;
            let answer = answer.map(|result| finish(result, asking.is_modern, false));
            (id.clone(), reply(&id, answer))
        });
        self.running.insert(key, running);
        Ok(())
    }

    /// The answer to a request, unless it comes later.
    async fn answer(
        &mut self,
        id: &Value,
        method: &str,
        params: &Value,
    ) -> io::Result<Option<Value>> {
        let asking = match self.asking(method, params) {
            Ok(asking) => asking,
            Err(no) => return Ok(Some(reply(id, Err(no)))),
        };
        let is_modern = asking.is_modern;
        let result = match (method, is_modern) {
            ("initialize", false) => Ok(self.greet(params)),
            ("ping", false) => Ok(json!({})),
            ("server/discover", true) => Ok(json!({
                "supportedVersions": supported(),
                "capabilities": capabilities(),
                "instructions": self.studio.instructions,
            })),
            ("tools/list", _) => Ok(tools_of(&self.studio)),
            ("tools/call", _) => match self.start(id.clone(), asking, params) {
                Ok(()) => return Ok(None),
                Err(no) => Err(no),
            },
            ("subscriptions/listen", true) => {
                self.listen(id, params).await?;
                return Ok(None);
            }
            _ => Err(refusal(NO_METHOD, format!("Method not found: {method}"))),
        };
        let is_list = method != "tools/call";
        Ok(Some(reply(
            id,
            result.map(|result| finish(result, is_modern, is_list)),
        )))
    }

    /// Says which of the changes that were asked for it will tell.
    async fn listen(&mut self, id: &Value, params: &Value) -> io::Result<()> {
        let is_wanted = params["notifications"]["toolsListChanged"] == true;
        let granted = if is_wanted {
            self.listening.push(id.clone());
            json!({ "toolsListChanged": true })
        } else {
            json!({})
        };
        self.say(&json!({
            "jsonrpc": "2.0",
            "method": "notifications/subscriptions/acknowledged",
            "params": { "_meta": { SUBSCRIPTION_KEY: id }, "notifications": granted },
        }))
        .await
    }

    fn call_off(&mut self, id: &Value) {
        self.listening.retain(|listening| listening != id);
        if let Some(call) = self.running.remove(&id.to_string()) {
            call.abort();
        }
    }

    async fn hear(&mut self, line: &str) -> io::Result<()> {
        if line.trim().is_empty() {
            return Ok(());
        }
        let Ok(said) = serde_json::from_str::<Value>(line) else {
            return self.refuse(NOT_JSON, "This is not JSON").await;
        };
        let Ok(Message { id, method, params }) = serde_json::from_value(said) else {
            return self.refuse(NO_REQUEST, "This is no request").await;
        };
        match (id, method) {
            (Some(id), Some(method)) => match self.answer(&id, &method, &params).await? {
                Some(answer) => self.say(&answer).await,
                None => Ok(()),
            },
            (None, Some(method)) if method == "notifications/cancelled" => {
                self.call_off(&params["requestId"]);
                Ok(())
            }
            // It asks the assistant app for nothing, so no answer is one to that.
            _ => Ok(()),
        }
    }

    async fn refuse(&mut self, code: i32, message: &str) -> io::Result<()> {
        self.say(&reply(&Value::Null, Err(refusal(code, message))))
            .await
    }

    /// Tells that a tab adds other tools than before.
    async fn tell_change(&mut self) -> io::Result<()> {
        if self.greeted.is_some() {
            self.say(&json!({ "jsonrpc": "2.0", "method": TOOLS_CHANGED }))
                .await?;
        }
        for id in self.listening.clone() {
            let params = json!({ "_meta": { SUBSCRIPTION_KEY: id } });
            self.say(&json!({ "jsonrpc": "2.0", "method": TOOLS_CHANGED, "params": params }))
                .await?;
        }
        Ok(())
    }
}

fn supported() -> Vec<&'static str> {
    [MODERN].into_iter().chain(GREETED).collect()
}

/// A result as the protocol of the request has it. A list may change at any time.
fn finish(mut result: Value, is_modern: bool, is_list: bool) -> Value {
    if is_modern {
        result["_meta"] = json!({ SERVER_KEY: about() });
        result["resultType"] = "complete".into();
        if is_list {
            result["ttlMs"] = 0.into();
            result["cacheScope"] = "private".into();
        }
    }
    result
}

fn reply(id: &Value, answer: Result<Value, Refusal>) -> Value {
    match answer {
        Ok(result) => json!({ "jsonrpc": "2.0", "id": id, "result": result }),
        Err(Refusal {
            code,
            message,
            data,
        }) => {
            let mut error = json!({ "code": code, "message": message });
            if let Some(data) = data {
                error["data"] = data;
            }
            json!({ "jsonrpc": "2.0", "id": id, "error": error })
        }
    }
}

/// Ends with the first change after the last look, of any app.
async fn change(added: &mut [tokio::sync::watch::Receiver<Vec<Tool>>]) {
    let changes = added.iter_mut().map(|tools| Box::pin(tools.changed()));
    let _ = futures_util::future::select_all(changes).await;
}

/// Talks with the assistant app until that closes stdin.
pub async fn talk(studio: Arc<Studio>) -> io::Result<()> {
    let mut lines = BufReader::new(tokio::io::stdin()).lines();
    let mut added = studio.added();
    let mut session = Session {
        studio,
        out: tokio::io::stdout(),
        greeted: None,
        listening: Vec::new(),
        calls: JoinSet::new(),
        running: HashMap::new(),
    };
    loop {
        tokio::select! {
            line = lines.next_line() => match line? {
                Some(line) => session.hear(&line).await?,
                None => return Ok(()),
            },
            Some(answer) = session.calls.join_next() => {
                // One that was called off has nobody waiting for it.
                if let Ok((id, answer)) = answer {
                    session.running.remove(&id.to_string());
                    session.say(&answer).await?;
                }
            }
            () = change(&mut added) => session.tell_change().await?,
        }
    }
}
