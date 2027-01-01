//! What the studio's programs on this computer share with the open tabs of the
//! same person. Accounts gives it to who signs in.

use crate::key_file::KeyFile;
use crate::policy::Policy;
use crate::sign_in::Attempt;
use std::collections::HashSet;
use std::io;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::{Mutex as Turn, watch};
use tokio::time::timeout;

/// Shows the person a page, such as in their browser.
pub type Show = Box<dyn Fn(&str) + Send + Sync>;

/// The sign-in of the person, which every program of the studio here shares.
#[derive(Clone)]
pub struct LocalKey(Arc<Inner>);

struct Inner {
    file: Arc<KeyFile>,
    policy: Policy,
    show: Show,
    /// The page of a sign-in that is under way.
    link: Turn<Option<String>>,
    /// The keys that a page had another one than, each asked about once.
    refused: Mutex<HashSet<String>>,
    signed_in: watch::Sender<bool>,
}

impl LocalKey {
    #[must_use]
    pub fn new(policy: &Policy, show: Show) -> Self {
        let file = Arc::new(KeyFile::of_person());
        let signed_in = watch::Sender::new(file.read().is_some());
        Self(Arc::new(Inner {
            file,
            policy: policy.clone(),
            show,
            link: Turn::default(),
            refused: Mutex::default(),
            signed_in,
        }))
    }

    /// The key of who is signed in. It works offline.
    pub(crate) fn kept(&self) -> Option<String> {
        let key = self.0.file.read().map(|kept| kept.key);
        self.0.signed_in.send_if_modified(|was| {
            let is_new = *was != key.is_some();
            *was = key.is_some();
            is_new
        });
        key
    }

    /// Whether someone is signed in, now and from then on.
    #[must_use]
    pub fn signed_in(&self) -> watch::Receiver<bool> {
        self.0.signed_in.subscribe()
    }

    /// Shows the page to sign in on. While one is open, it starts no other.
    ///
    /// # Errors
    ///
    /// When there is no port for the browser to come back to.
    pub async fn sign_in(&self) -> io::Result<()> {
        let mut link = self.0.link.lock().await;
        if let Some(link) = link.as_deref() {
            (self.0.show)(link);
            return Ok(());
        }
        let attempt = Attempt::listen(&self.0.policy, Arc::clone(&self.0.file)).await?;
        (self.0.show)(link.insert(attempt.link()));
        let (own, patience) = (self.clone(), self.0.policy.sign_in);
        tokio::spawn(async move { own.wait(attempt, patience).await });
        Ok(())
    }

    /// Until the person is back, or took too long.
    async fn wait(&self, attempt: Attempt, patience: Duration) {
        let _ = timeout(patience, attempt.done()).await;
        *self.0.link.lock().await = None;
        self.kept();
    }

    /// Asks for a new sign-in, as a page belongs to someone else than this key
    /// does. Once for each key, so that no page can go on and on about it.
    pub(crate) async fn refuse(&self, key: String) {
        let is_new = self.0.refused.lock().is_ok_and(|mut keys| keys.insert(key));
        if !is_new {
            return;
        }
        if let Err(error) = self.sign_in().await {
            eprintln!("No port to sign in on: {error}");
        }
    }
}
