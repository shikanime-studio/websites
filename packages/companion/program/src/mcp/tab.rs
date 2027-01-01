//! The one tab of an app that answers, which is the last that connected.

use super::told::Tool;
use crate::connection::{Connection, Gone};
use crate::greeting::greet;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;
use tokio::sync::mpsc::{UnboundedReceiver, UnboundedSender, unbounded_channel};
use tokio::sync::{oneshot, watch};
use tokio::time::timeout;

/// Something that an assistant wants of an app.
#[derive(Clone, Debug, Serialize)]
pub struct Request {
    /// As the app calls it, without its own name in front.
    pub tool: String,
    pub input: Value,
    /// The name that the assistant goes by.
    pub by: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Image {
    pub data: String,
    pub mime_type: String,
}

#[derive(Debug)]
pub struct Answer {
    pub value: Value,
    /// A picture that goes with it, as base64.
    pub image: Option<Image>,
}

#[derive(Debug)]
pub enum Unanswered {
    /// No tab is connected, or it closed before it answered.
    Away,
    /// The app is there, and says why it can't do this.
    Failed(String),
}

#[derive(Serialize)]
#[serde(tag = "_tag", rename_all = "camelCase")]
enum ToTab<'a> {
    Welcome {
        proof: String,
    },
    /// Another tab of the same app has taken over.
    Replaced,
    Call {
        id: u64,
        #[serde(flatten)]
        request: &'a Request,
    },
}

#[derive(Deserialize)]
#[serde(tag = "_tag", rename_all = "camelCase")]
enum OfTab {
    Answer {
        id: u64,
        value: Value,
        image: Option<Image>,
    },
    Failure {
        id: u64,
        message: String,
    },
    /// All that it adds to the tools, after each change.
    Tools {
        tools: Vec<Tool>,
    },
    #[serde(other)]
    Else,
}

type Reply = oneshot::Sender<Result<Answer, Unanswered>>;

/// What was asked of a tab and not answered yet, by the number of the call.
#[derive(Default)]
struct Waiting {
    last: u64,
    replies: HashMap<u64, Reply>,
}

impl Waiting {
    fn add(&mut self, reply: Reply) -> u64 {
        // Nobody waits for these any more.
        self.replies.retain(|_, reply| !reply.is_closed());
        self.last += 1;
        self.replies.insert(self.last, reply);
        self.last
    }

    fn answer(&mut self, id: u64, answer: Result<Answer, Unanswered>) {
        if let Some(reply) = self.replies.remove(&id) {
            let _ = reply.send(answer);
        }
    }
}

type Calls = UnboundedSender<(Request, Reply)>;

/// Where the last tab is, until it closes or another one comes.
pub struct Seat {
    taken: Mutex<Option<Calls>>,
    /// What the last tab adds to the tools. It stays when the tab goes, so that
    /// they don't come and go with every refresh.
    added: watch::Sender<Vec<Tool>>,
    /// The key that the last tab did not know.
    refused: Mutex<Option<String>>,
}

impl Seat {
    pub fn new() -> Self {
        Self {
            taken: Mutex::default(),
            added: watch::Sender::default(),
            refused: Mutex::default(),
        }
    }

    pub fn added(&self) -> watch::Receiver<Vec<Tool>> {
        self.added.subscribe()
    }

    /// Whether the last tab that came belongs to someone else than this key.
    pub fn has_refused(&self, key: &str) -> bool {
        self.refused
            .lock()
            .is_ok_and(|refused| refused.as_deref() == Some(key))
    }

    /// Asks the tab, if there is one. One that closes meanwhile may have done it.
    pub fn ask(
        &self,
        request: Request,
    ) -> Option<impl Future<Output = Result<Answer, Unanswered>> + use<>> {
        let (reply, answer) = oneshot::channel();
        let taken = self.taken.lock().ok()?;
        taken.as_ref()?.send((request, reply)).ok()?;
        Some(async move { answer.await.unwrap_or(Err(Unanswered::Away)) })
    }

    /// Takes the place of the tab before, which hears of it as nobody can ask it
    /// any more.
    fn take(&self) -> UnboundedReceiver<(Request, Reply)> {
        let (calls, asked) = unbounded_channel();
        if let Ok(mut taken) = self.taken.lock() {
            *taken = Some(calls);
        }
        asked
    }

    /// Goes along with a tab until it closes.
    pub async fn attach(
        &self,
        connection: &mut Connection,
        version: u32,
        key: String,
        greeting: Duration,
    ) -> Result<(), Gone> {
        let proof = timeout(greeting, greet(connection, version, &key))
            .await
            .map_err(|_| Gone)??;
        if let Ok(mut refused) = self.refused.lock() {
            *refused = proof.is_none().then_some(key);
        }
        let Some(proof) = proof else {
            return Ok(());
        };
        connection.send(&ToTab::Welcome { proof }).await?;
        let mut asked = self.take();
        let mut waiting = Waiting::default();
        loop {
            tokio::select! {
                call = asked.recv() => {
                    let Some((request, reply)) = call else {
                        return connection.outgoing.send(&ToTab::Replaced).await;
                    };
                    let (id, request) = (waiting.add(reply), &request);
                    connection.outgoing.send(&ToTab::Call { id, request }).await?;
                }
                said = connection.incoming.receive() => match said? {
                    OfTab::Answer { id, value, image } => {
                        waiting.answer(id, Ok(Answer { value, image }));
                    }
                    OfTab::Failure { id, message } => {
                        waiting.answer(id, Err(Unanswered::Failed(message)));
                    }
                    OfTab::Tools { tools } => {
                        self.added.send_if_modified(|added| {
                            let is_new = *added != tools;
                            *added = tools;
                            is_new
                        });
                    }
                    OfTab::Else => {}
                }
            }
        }
    }
}
