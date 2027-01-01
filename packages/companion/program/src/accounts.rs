//! What a program asks Accounts for, to know the key of who is signed in.

use crate::key_file::{Kept, is_key};
use crate::net::agent;
use serde::Deserialize;
use serde_json::{Value, json};
use std::time::Duration;
use url::Url;

/// Every program of the studio on a computer is the same one to Accounts.
pub const CLIENT: &str = "studio-programs";

/// Accounts gave nothing to keep, or said nothing that can be read.
#[derive(Debug, thiserror::Error)]
pub enum NotSignedIn {
    #[error("Accounts can't be asked: {0}")]
    Unreached(#[from] ureq::Error),
    #[error("Accounts gives no key")]
    NoKey,
}

/// A code that Accounts gave, and how to show that it was given to this program.
pub struct Code {
    pub given: String,
    pub back: String,
    pub verifier: String,
}

#[derive(Deserialize)]
struct Tokens {
    access_token: String,
    refresh_token: String,
    /// In seconds.
    expires_in: f64,
}

/// The key in the answer to a call, which is a list of messages.
fn key_in(answer: &str) -> Option<String> {
    let messages: Vec<Value> = serde_json::from_str(answer).ok()?;
    let exit = messages.iter().find(|message| message["_tag"] == "Exit")?;
    let access = &exit["exit"]["value"];
    let key = access["key"].as_str()?;
    (access["_tag"] == "Allowed" && is_key(key)).then(|| key.to_owned())
}

/// What lets a program in to the apps online, for a few minutes.
pub struct Pass {
    pub token: String,
    pub lasts: Duration,
    /// Gets the next one, once.
    pub renewal: String,
}

#[derive(Debug, thiserror::Error)]
pub enum NotRenewed {
    /// Such as to a sign-in that was taken back.
    #[error("Accounts says no")]
    Refused,
    #[error("Accounts is out of reach: {0}")]
    Unreached(String),
}

/// Another pass for the renewal of the last one. It waits for the answer. With a
/// `scope` or a `resource`, Accounts would keep only those for good.
pub fn renew(site: &Url, renewal: &str, patience: Duration) -> Result<Pass, NotRenewed> {
    let lost = |error: &dyn std::fmt::Display| NotRenewed::Unreached(error.to_string());
    let at = site
        .join("/api/auth/oauth2/token")
        .map_err(|error| lost(&error))?;
    let form = [
        ("client_id", CLIENT),
        ("grant_type", "refresh_token"),
        ("refresh_token", renewal),
    ];
    let said = match agent(Some(patience)).post(at.as_str()).send_form(form) {
        Err(ureq::Error::StatusCode(400 | 401)) => return Err(NotRenewed::Refused),
        answer => answer.and_then(|mut answer| answer.body_mut().read_to_string()),
    };
    let said = said.map_err(|error| lost(&error))?;
    let tokens: Tokens = serde_json::from_str(&said).map_err(|error| lost(&error))?;
    Ok(Pass {
        token: tokens.access_token,
        lasts: Duration::try_from_secs_f64(tokens.expires_in).unwrap_or_default(),
        renewal: tokens.refresh_token,
    })
}

/// What a program keeps of a sign-in. It waits for the answers.
pub fn kept_for(site: &Url, code: &Code, patience: Duration) -> Result<Kept, NotSignedIn> {
    let agent = agent(Some(patience));
    let at = |path| site.join(path).map_err(|_| NotSignedIn::NoKey);
    let form = [
        ("client_id", CLIENT),
        ("grant_type", "authorization_code"),
        ("redirect_uri", &code.back),
        ("code_verifier", &code.verifier),
        ("code", &code.given),
    ];
    let said = agent
        .post(at("/api/auth/oauth2/token")?.as_str())
        .send_form(form)?
        .body_mut()
        .read_to_string()?;
    let tokens: Tokens = serde_json::from_str(&said).map_err(|_| NotSignedIn::NoKey)?;
    let call = json!({
        "_tag": "Request", "id": 0, "tag": "localAccess", "payload": null, "headers": [],
    });
    let answer = agent
        .post(at("/rpc/local-key/")?.as_str())
        .header("authorization", format!("Bearer {}", tokens.access_token))
        .header("content-type", "application/json")
        .send(call.to_string())?
        .body_mut()
        .read_to_string()?;
    Ok(Kept {
        key: key_in(&answer).ok_or(NotSignedIn::NoKey)?,
        renewal: Some(tokens.refresh_token),
    })
}

#[cfg(test)]
mod tests {
    use super::key_in;
    use proptest::prelude::{any, prop_assert_eq, proptest};
    use serde_json::json;

    proptest! {
        #[test]
        fn finds_the_key_and_takes_nothing_else_for_one(
            key in "[0-9a-f]{64}",
            tag in "[A-Za-z]{0,9}",
            text in any::<String>(),
        ) {
            let answer = |tag: &str, key: &str| {
                let value = json!({ "_tag": tag, "key": key });
                let exit = json!({ "_tag": "Exit", "exit": { "_tag": "Success", "value": value } });
                json!([{ "_tag": "Other" }, exit]).to_string()
            };
            prop_assert_eq!(key_in(&answer("Allowed", &key)), Some(key.clone()));
            prop_assert_eq!(key_in(&answer("Allowed", &format!("{key}{text}x"))), None);
            if tag != "Allowed" {
                prop_assert_eq!(key_in(&answer(&tag, &key)), None);
            }
            prop_assert_eq!(key_in(&text), None);
        }
    }
}
