//! The token for the addresses of the apps, renewed in time.

use crate::accounts::{NotRenewed, Pass, renew};
use crate::key_file::{Kept, KeyFile};
use crate::policy::Policy;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::sync::Mutex;
use url::Url;

struct Held {
    token: String,
    /// Whose it is. Somebody else may have signed in since.
    key: String,
    until: Instant,
}

pub struct Token {
    file: Arc<KeyFile>,
    accounts: Option<Url>,
    patience: Duration,
    margin: Duration,
    held: Mutex<Option<Held>>,
}

impl Token {
    pub fn new(policy: &Policy, file: Arc<KeyFile>) -> Self {
        Self {
            file,
            accounts: Url::parse(&policy.accounts).ok(),
            patience: policy.answer,
            margin: policy.tools.margin,
            held: Mutex::default(),
        }
    }

    async fn renewed(&self, kept: &Kept) -> Option<Pass> {
        let (accounts, renewal) = (self.accounts.clone()?, kept.renewal.clone()?);
        let patience = self.patience;
        let asked = tokio::task::spawn_blocking(move || renew(&accounts, &renewal, patience)).await;
        match asked.ok()? {
            Ok(pass) => {
                self.file.renew(kept, Some(pass.renewal.clone()));
                Some(pass)
            }
            Err(NotRenewed::Refused) => {
                // What is kept for this computer goes on without it.
                self.file.renew(kept, None);
                None
            }
            Err(error @ NotRenewed::Unreached(_)) => {
                eprintln!("{error}");
                None
            }
        }
    }

    /// Whether Accounts renews it no more, and only another sign-in helps.
    pub fn is_ended(&self) -> bool {
        self.file.read().is_some_and(|kept| kept.renewal.is_none())
    }

    /// Nothing for nobody, for who took the access back, and without a connection.
    pub async fn get(&self) -> Option<String> {
        let mut held = self.held.lock().await;
        let kept = self.file.read()?;
        let now = Instant::now();
        let is_good = |held: &&Held| held.key == kept.key && held.until > now + self.margin;
        if let Some(held) = held.as_ref().filter(is_good) {
            return Some(held.token.clone());
        }
        let pass = self.renewed(&kept).await?;
        *held = Some(Held {
            token: pass.token.clone(),
            key: kept.key,
            until: now + pass.lasts,
        });
        Some(pass.token)
    }
}
