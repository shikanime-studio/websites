//! What the companion and the page say to each other, as JSON over a WebSocket.
//! `messages.ts` has the same for the page, and `messages.json` has one of each,
//! which both are tested with.

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use serde::{Deserialize, Serialize, Serializer};
use serde_json::{Map, Value};

/// Goes up when an older page or companion would not understand.
pub const VERSION: u32 = 3;

/// One message of ACP, which only its two ends read.
pub type AcpMessage = Map<String, Value>;

/// The assistants that it knows how to start.
#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum AssistantId {
    Codex,
    Claude,
}

impl AssistantId {
    pub const ALL: [Self; 2] = [Self::Codex, Self::Claude];
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum FoundState {
    Ready,
    Missing,
}

/// An assistant, and whether its program is on this computer.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct Found {
    pub id: AssistantId,
    pub state: FoundState,
}

/// How it is with one camera on a cable.
#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum PluggedState {
    Ready,
    /// Another program has it.
    Busy,
    /// It only shows its card. Its menu has to say that a computer controls it.
    WrongMode,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct Plugged {
    pub model: String,
    pub state: PluggedState,
}

/// How it is with the cameras on a cable, as far as this computer can tell.
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(tag = "_tag", rename_all = "camelCase")]
pub enum CameraState {
    /// The program that speaks with cameras is not installed.
    Missing,
    Searching,
    /// Another page has them all.
    Busy,
    Found {
        cameras: Vec<Plugged>,
    },
}

/// Bytes, which JSON can only carry as text.
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Bytes(pub Vec<u8>);

impl Serialize for Bytes {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&STANDARD.encode(&self.0))
    }
}

impl<'de> Deserialize<'de> for Bytes {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        STANDARD
            .decode(text)
            .map(Self)
            .map_err(serde::de::Error::custom)
    }
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(tag = "_tag", rename_all = "camelCase")]
pub enum ToPage {
    Hello {
        version: u32,
        nonce: String,
    },
    Welcome {
        proof: String,
        assistants: Vec<Found>,
    },
    Refused,
    Acp {
        message: AcpMessage,
    },
    Camera {
        state: CameraState,
    },
    /// A file that a camera made. Its parts follow, until there are `size` bytes.
    Shot {
        id: String,
        name: String,
        size: u64,
    },
    Part {
        bytes: Bytes,
    },
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(tag = "_tag", rename_all = "camelCase")]
pub enum ToCompanion {
    Prove {
        nonce: String,
        proof: String,
    },
    /// Starts an assistant, which ends with the connection.
    Start {
        assistant: AssistantId,
    },
    Acp {
        message: AcpMessage,
    },
    /// Waits for photos of all cameras, until the connection ends.
    Shoot,
    /// The page has this one for good, so the copy here can go.
    Kept {
        id: String,
    },
}

#[cfg(test)]
mod tests {
    use super::{ToCompanion, ToPage, VERSION};
    use serde::Deserialize;
    use serde_json::Value;

    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Samples {
        version: u32,
        to_page: Vec<Value>,
        to_companion: Vec<Value>,
    }

    #[test]
    fn are_the_same_as_those_of_the_page() -> serde_json::Result<()> {
        let samples: Samples = serde_json::from_str(include_str!("../../src/messages.json"))?;
        assert_eq!(samples.version, VERSION);
        for sample in samples.to_page {
            let read: ToPage = serde_json::from_value(sample.clone())?;
            assert_eq!(serde_json::to_value(read)?, sample);
        }
        for sample in samples.to_companion {
            let read: ToCompanion = serde_json::from_value(sample.clone())?;
            assert_eq!(serde_json::to_value(read)?, sample);
        }
        Ok(())
    }
}
