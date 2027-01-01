//! Asks an app by its address, for when no tab of it is open on this computer.
//! The address passes it on to another device.

use super::connecting::too_slow;
use super::tab::{Answer, Image, Request, Unanswered};
use crate::net::agent;
use serde::Deserialize;
use serde_json::{Value, json};
use std::fmt::Write;
use std::time::Duration;

/// Later ones have no sessions. With this one, an answer comes as it is read here.
const PROTOCOL: &str = "2025-11-25";
/// An answer that only says that no tab is there either.
const AWAY: &str = "shikanime.studio/away";

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum Content {
    Text {
        text: String,
    },
    Image(Image),
    #[serde(other)]
    Else,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Outcome {
    #[serde(default, rename = "_meta")]
    meta: Value,
    #[serde(default)]
    is_error: bool,
    #[serde(default)]
    structured_content: Value,
    content: Vec<Content>,
}

#[derive(Deserialize)]
struct Said {
    result: Outcome,
}

/// The answer of the tab, as if it were on this computer.
fn answer_in(said: &str) -> Result<Answer, Unanswered> {
    let Ok(Said { result }) = serde_json::from_str(said) else {
        return Err(Unanswered::Away);
    };
    if result.meta[AWAY] == true {
        return Err(Unanswered::Away);
    }
    let (mut texts, mut image) = (Vec::new(), None);
    for part in result.content {
        match part {
            Content::Text { text } => texts.push(text),
            Content::Image(found) => image = image.or(Some(found)),
            Content::Else => {}
        }
    }
    if result.is_error {
        return Err(Unanswered::Failed(texts.join("\n")));
    }
    let value = result.structured_content;
    Ok(Answer { value, image })
}

/// As a header can carry any name.
fn escaped(text: &str) -> String {
    text.bytes().fold(String::new(), |mut escaped, byte| {
        if byte.is_ascii_alphanumeric() || b"-_.~".contains(&byte) {
            escaped.push(byte.into());
        } else {
            let _ = write!(escaped, "%{byte:02X}");
        }
        escaped
    })
}

/// An app at its address, and how long it may take for how much.
pub struct Address {
    pub title: String,
    pub site: String,
    pub patience: Duration,
    pub largest: usize,
}

impl Address {
    /// Calls a tool by its full name. It waits for the answer.
    pub fn call(&self, token: &str, name: &str, request: &Request) -> Result<Answer, Unanswered> {
        let asked = json!({
            "jsonrpc": "2.0", "id": 1, "method": "tools/call",
            "params": { "name": name, "arguments": request.input },
        });
        let said = agent(Some(self.patience))
            .post(format!("{}/mcp", self.site))
            .header("accept", "application/json, text/event-stream")
            .header("authorization", format!("Bearer {token}"))
            .header("content-type", "application/json")
            .header("mcp-protocol-version", PROTOCOL)
            .header("x-studio-assistant", escaped(&request.by))
            .send(asked.to_string())
            .and_then(|mut answer| {
                let limit = u64::try_from(self.largest).unwrap_or(u64::MAX);
                let body = answer.body_mut().with_config().limit(limit);
                body.read_to_string()
            });
        match said {
            Ok(said) => answer_in(&said),
            // It may have been done all the same, so nobody asks again by itself.
            Err(ureq::Error::Timeout(_)) => Err(Unanswered::Failed(too_slow(&self.title))),
            Err(_) => Err(Unanswered::Away),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{AWAY, Unanswered, answer_in, escaped};
    use proptest::prelude::{any, prop_assert, prop_assert_eq, proptest};
    use proptest::test_runner::TestCaseError;
    use serde_json::json;

    proptest! {
        #[test]
        fn reads_what_a_tab_answers(
            value in any::<String>(),
            texts in proptest::collection::vec(any::<String>(), 0..3),
            data in proptest::option::of("[a-z]{4}"),
        ) {
            let mut content: Vec<_> = texts
                .iter()
                .map(|text| json!({ "type": "text", "text": text }))
                .collect();
            if let Some(data) = &data {
                content.push(json!({ "type": "image", "data": data, "mimeType": "image/webp" }));
            }
            let said = |meta, is_error: bool| {
                let result = json!({
                    "_meta": meta, "isError": is_error,
                    "structuredContent": { "value": value }, "content": content,
                });
                answer_in(&json!({ "jsonrpc": "2.0", "id": 1, "result": result }).to_string())
            };
            let Ok(answer) = said(json!({}), false) else {
                return Err(TestCaseError::fail("it has an answer"));
            };
            prop_assert_eq!(&answer.value["value"], &value);
            prop_assert_eq!(answer.image.map(|image| image.data), data);
            let all = texts.join("\n");
            let failed = said(json!({}), true);
            prop_assert!(matches!(failed, Err(Unanswered::Failed(why)) if why == all));
            let away = said(json!({ AWAY: true }), true);
            prop_assert!(matches!(away, Err(Unanswered::Away)));
        }

        #[test]
        fn a_header_can_carry_any_name(name in any::<String>()) {
            let escaped = escaped(&name);
            prop_assert!(escaped.bytes().all(|byte| byte.is_ascii_graphic()));
            let read = url::form_urlencoded::parse(format!("name={escaped}").as_bytes())
                .next()
                .map(|(_, name)| name.into_owned());
            prop_assert_eq!(read, Some(name));
        }
    }
}
