//! A camera of a test. It is a folder, with a file in it while it is plugged in:
//! whose it is, and where it listens on this computer. There it speaks PTP as
//! over USB, so all but the cable is tried.

use crate::cameras::{Camera, Maker};
use async_trait::async_trait;
use mtp_rs::ptp::PtpError;
use mtp_rs::transport::Transport;
use serde::Deserialize;
use std::io;
use std::path::PathBuf;
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio::net::tcp::{OwnedReadHalf, OwnedWriteHalf};
use tokio::sync::Mutex;
use tokio::sync::mpsc::{UnboundedReceiver, UnboundedSender, unbounded_channel};

const PLUGGED_IN: &str = "usb.json";
/// Each message begins with its length and its kind.
const HEAD: usize = 6;
/// The kind of those that come by themselves.
const EVENT: u8 = 4;

#[derive(Deserialize)]
struct PluggedIn {
    vendor: u16,
    port: u16,
    product: String,
}

/// What is in this folder, the one with this number.
pub fn find((number, folder): (usize, &PathBuf)) -> Option<Camera> {
    let text = std::fs::read_to_string(folder.join(PLUGGED_IN)).ok()?;
    let found: PluggedIn = serde_json::from_str(&text).ok()?;
    Some(Camera {
        maker: Maker::of(found.vendor)?,
        port: format!("{number} 127.0.0.1:{}", found.port),
        product: Some(found.product),
    })
}

/// What came and was not read yet.
struct Inbox {
    coming: UnboundedReceiver<Vec<u8>>,
    rest: Vec<u8>,
}

impl Inbox {
    async fn take(&mut self, most: usize) -> Result<Vec<u8>, PtpError> {
        if self.rest.is_empty() {
            self.rest = self.coming.recv().await.ok_or(PtpError::Disconnected)?;
        }
        let count = most.min(self.rest.len());
        Ok(self.rest.drain(..count).collect())
    }
}

pub struct StandIn {
    answers: Mutex<Inbox>,
    events: Mutex<Inbox>,
    outgoing: Mutex<OwnedWriteHalf>,
}

/// Sorts what comes, until the camera is gone.
async fn sort(
    mut incoming: OwnedReadHalf,
    answers: UnboundedSender<Vec<u8>>,
    events: UnboundedSender<Vec<u8>>,
) -> io::Result<()> {
    loop {
        let mut message = vec![0; HEAD];
        incoming.read_exact(&mut message).await?;
        let [a, b, c, d, kind, _] = message[..] else {
            return Ok(());
        };
        let length = u64::from(u32::from_le_bytes([a, b, c, d]));
        let rest = length.saturating_sub(HEAD as u64);
        (&mut incoming).take(rest).read_to_end(&mut message).await?;
        let to = if kind == EVENT { &events } else { &answers };
        if to.send(message).is_err() {
            return Ok(());
        }
    }
}

impl StandIn {
    pub async fn open(port: &str) -> io::Result<Self> {
        let address = port.split(' ').next_back().unwrap_or_default();
        let (incoming, outgoing) = TcpStream::connect(address).await?.into_split();
        let inbox = |coming| {
            Mutex::new(Inbox {
                coming,
                rest: Vec::new(),
            })
        };
        let (answer, answers) = unbounded_channel();
        let (say, events) = unbounded_channel();
        tokio::spawn(sort(incoming, answer, say));
        Ok(Self {
            answers: inbox(answers),
            events: inbox(events),
            outgoing: Mutex::new(outgoing),
        })
    }
}

#[async_trait]
impl Transport for StandIn {
    async fn send_bulk(&self, data: &[u8]) -> Result<(), PtpError> {
        let mut outgoing = self.outgoing.lock().await;
        outgoing.write_all(data).await.map_err(PtpError::Io)
    }

    async fn receive_bulk(&self, most: usize) -> Result<Vec<u8>, PtpError> {
        self.answers.lock().await.take(most).await
    }

    async fn receive_interrupt(&self) -> Result<Vec<u8>, PtpError> {
        self.events.lock().await.take(usize::MAX).await
    }

    async fn cancel_transfer(&self, _: u32, _: Duration) -> Result<(), PtpError> {
        Err(PtpError::Disconnected)
    }
}
