//! A connection of a page, which carries one kind of message each way.

use crate::messages::{ToCompanion, ToPage};
use futures_util::stream::{SplitSink, SplitStream};
use futures_util::{SinkExt, StreamExt};
use tokio::net::TcpStream;
use tokio_tungstenite::WebSocketStream;
use tokio_tungstenite::tungstenite::Message;

/// The page is gone, or says what no version of this program understands.
#[derive(Debug, thiserror::Error)]
#[error("the page is gone")]
pub struct Gone;

pub struct Incoming(SplitStream<WebSocketStream<TcpStream>>);
pub struct Outgoing(SplitSink<WebSocketStream<TcpStream>, Message>);

pub struct Connection {
    pub incoming: Incoming,
    pub outgoing: Outgoing,
}

impl Incoming {
    pub async fn receive(&mut self) -> Result<ToCompanion, Gone> {
        loop {
            let text = match self.0.next().await {
                Some(Ok(message @ (Message::Text(_) | Message::Binary(_)))) => message.into_data(),
                Some(Ok(Message::Close(_)) | Err(_)) | None => return Err(Gone),
                Some(Ok(_)) => continue,
            };
            return serde_json::from_slice(&text).map_err(|_| Gone);
        }
    }
}

impl Outgoing {
    pub async fn send(&mut self, message: &ToPage) -> Result<(), Gone> {
        let text = serde_json::to_string(message).map_err(|_| Gone)?;
        self.0
            .send(Message::Text(text.into()))
            .await
            .map_err(|_| Gone)
    }
}

impl Connection {
    pub fn new(socket: WebSocketStream<TcpStream>) -> Self {
        let (outgoing, incoming) = socket.split();
        Self {
            incoming: Incoming(incoming),
            outgoing: Outgoing(outgoing),
        }
    }

    pub async fn receive(&mut self) -> Result<ToCompanion, Gone> {
        self.incoming.receive().await
    }

    pub async fn send(&mut self, message: &ToPage) -> Result<(), Gone> {
        self.outgoing.send(message).await
    }

    /// Says goodbye, so that the page knows that it was no accident.
    pub async fn close(mut self) {
        let _ = self.outgoing.0.close().await;
    }
}
