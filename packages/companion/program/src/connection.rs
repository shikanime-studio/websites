//! A connection of a page, which carries one kind of message each way.

use futures_util::stream::{SplitSink, SplitStream};
use futures_util::{SinkExt, StreamExt};
use serde::Serialize;
use serde::de::DeserializeOwned;
use tokio::net::TcpStream;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::tungstenite::handshake::server::{ErrorResponse, Request, Response};
use tokio_tungstenite::tungstenite::http::StatusCode;
use tokio_tungstenite::tungstenite::protocol::WebSocketConfig;
use tokio_tungstenite::{WebSocketStream, accept_hdr_async_with_config};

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
    pub async fn receive<T: DeserializeOwned>(&mut self) -> Result<T, Gone> {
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
    pub async fn send<T: Serialize>(&mut self, message: &T) -> Result<(), Gone> {
        let text = serde_json::to_string(message).map_err(|_| Gone)?;
        self.0
            .send(Message::Text(text.into()))
            .await
            .map_err(|_| Gone)
    }
}

/// Takes a page in, if it is one for this program. A browser always says which
/// site a connection comes from, and `read` makes what it wants of that.
pub async fn open<T>(
    stream: TcpStream,
    largest: usize,
    read: impl Fn(&str) -> Option<T> + Send + Unpin,
) -> Option<(Connection, T)> {
    let config = WebSocketConfig::default()
        .max_message_size(Some(largest))
        .max_frame_size(Some(largest));
    let mut site = None;
    // The error is as large as the library makes it.
    #[allow(clippy::result_large_err)]
    let check = |request: &Request, response: Response| {
        let origin = request.headers().get("origin");
        site = origin.and_then(|origin| read(origin.to_str().ok()?));
        if site.is_some() {
            return Ok(response);
        }
        let mut no = ErrorResponse::new(None);
        *no.status_mut() = StatusCode::FORBIDDEN;
        Err(no)
    };
    let socket = accept_hdr_async_with_config(stream, check, Some(config))
        .await
        .ok()?;
    Some((Connection::new(socket), site?))
}

impl Connection {
    fn new(socket: WebSocketStream<TcpStream>) -> Self {
        let (outgoing, incoming) = socket.split();
        Self {
            incoming: Incoming(incoming),
            outgoing: Outgoing(outgoing),
        }
    }

    pub async fn receive<T: DeserializeOwned>(&mut self) -> Result<T, Gone> {
        self.incoming.receive().await
    }

    pub async fn send<T: Serialize>(&mut self, message: &T) -> Result<(), Gone> {
        self.outgoing.send(message).await
    }

    /// Says goodbye, so that the page knows that it was no accident.
    pub async fn close(mut self) {
        let _ = self.outgoing.0.close().await;
    }
}
