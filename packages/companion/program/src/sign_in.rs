//! Signing in with Accounts from a program, as RFC 8252 says: in the browser of
//! the person, who is sent back to a port that only this computer reaches.

use crate::accounts::{CLIENT, Code, kept_for};
use crate::key_file::KeyFile;
use crate::policy::Policy;
use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::io;
use std::net::Ipv4Addr;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::task::JoinSet;
use tokio::time::timeout;
use url::Url;

/// More than a browser sends, so that nobody fills the memory.
const LARGEST_REQUEST: usize = 64 * 1024;

/// One sign-in, with what only this program knows of it.
pub struct Attempt {
    listener: TcpListener,
    about: Arc<About>,
}

struct About {
    state: String,
    verifier: String,
    /// The address of this program, which the browser comes back to.
    host: String,
    accounts: Url,
    /// Where the person goes on afterwards, which can change until then.
    then: Arc<Mutex<String>>,
    patience: Duration,
    /// For a browser to say what it wants.
    request: Duration,
    file: Arc<KeyFile>,
}

fn random_text() -> io::Result<String> {
    let mut bytes = [0; 32];
    getrandom::fill(&mut bytes).map_err(io::Error::other)?;
    Ok(URL_SAFE_NO_PAD.encode(bytes))
}

impl Attempt {
    /// Listens for one sign-in.
    pub async fn listen(
        policy: &Policy,
        file: Arc<KeyFile>,
        then: Arc<Mutex<String>>,
    ) -> io::Result<Self> {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await?;
        let about = About {
            state: random_text()?,
            verifier: random_text()?,
            host: listener.local_addr()?.to_string(),
            accounts: Url::parse(&policy.accounts).map_err(io::Error::other)?,
            then,
            patience: policy.answer,
            request: policy.greeting,
            file,
        };
        let about = Arc::new(about);
        Ok(Self { listener, about })
    }

    /// Where the sign-in starts.
    pub fn link(&self) -> String {
        format!("http://{}/", self.about.host)
    }

    /// Ends once the person is back, with a yes or a no. A browser opens more
    /// connections than it uses, so none waits for another.
    pub async fn done(self) {
        let mut visits = JoinSet::new();
        loop {
            tokio::select! {
                Some(is_back) = visits.join_next() => {
                    if matches!(is_back, Ok(true)) {
                        return;
                    }
                }
                Ok((stream, _)) = self.listener.accept() => {
                    let about = Arc::clone(&self.about);
                    visits.spawn(async move { about.visit(stream).await });
                }
            }
        }
    }
}

impl About {
    fn next(&self) -> String {
        let then = self.then.lock().map(|then| then.clone());
        then.unwrap_or_else(|_| self.accounts.to_string())
    }

    fn back(&self) -> String {
        format!("http://{}/callback", self.host)
    }

    /// Where Accounts asks the person for a yes.
    fn asking_page(&self) -> Option<String> {
        let mut page = self.accounts.join("/api/auth/oauth2/authorize").ok()?;
        let resource = self.accounts.join("/programs").ok()?;
        let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(&self.verifier));
        page.query_pairs_mut()
            .append_pair("client_id", CLIENT)
            .append_pair("redirect_uri", &self.back())
            .append_pair("response_type", "code")
            .append_pair("code_challenge", &challenge)
            .append_pair("code_challenge_method", "S256")
            .append_pair("state", &self.state)
            .append_pair("scope", "accounts.local offline_access")
            .append_pair("resource", resource.as_str());
        Some(page.into())
    }

    /// The path that a browser asks for. A website can have its own name lead
    /// here, and would read the answer, so only this address is right.
    fn asked(&self, request: &str) -> Option<Url> {
        let mut lines = request.split("\r\n");
        let path = lines.next()?.strip_prefix("GET ")?.split(' ').next()?;
        let mut hosts = lines.filter_map(|line| {
            let (name, value) = line.split_once(':')?;
            name.eq_ignore_ascii_case("host").then(|| value.trim())
        });
        let is_here = hosts.next() == Some(&self.host) && hosts.next().is_none();
        let asked = Url::parse(&format!("http://{}{path}", self.host)).ok()?;
        (is_here && path.starts_with('/')).then_some(asked)
    }

    /// Keeps what Accounts gives for the code, and says where to go on.
    async fn finish(self: &Arc<Self>, code: Option<String>) -> String {
        let Some(code) = code else {
            return self.next();
        };
        let about = Arc::clone(self);
        let kept = tokio::task::spawn_blocking(move || {
            let (back, verifier) = (about.back(), about.verifier.clone());
            let code = Code {
                given: code,
                back,
                verifier,
            };
            kept_for(&about.accounts, &code, about.patience).map(|kept| about.file.write(kept))
        });
        match kept.await {
            Ok(Ok(())) => return self.next(),
            Ok(Err(error)) => eprintln!("Nobody was signed in: {error}"),
            Err(error) => eprintln!("Nobody was signed in: {error}"),
        }
        let failed = self.accounts.join("/sign-in-failed");
        failed.map_or_else(|_| self.next(), Into::into)
    }

    /// Where to send the browser, and whether the person is back with it.
    async fn answer(self: &Arc<Self>, request: &str) -> Option<(String, bool)> {
        let asked = self.asked(request)?;
        if asked.path() == "/" {
            return Some((self.asking_page()?, false));
        }
        let mut given: HashMap<_, _> = asked.query_pairs().into_owned().collect();
        let is_answer = asked.path() == "/callback" && given.get("state") == Some(&self.state);
        if !is_answer {
            return None;
        }
        Some((self.finish(given.remove("code")).await, true))
    }

    /// Answers one request. Whether the person is back from Accounts.
    async fn visit(self: Arc<Self>, mut stream: TcpStream) -> bool {
        let Ok(Some(request)) = timeout(self.request, read_request(&mut stream)).await else {
            return false;
        };
        let (answer, is_back) = match self.answer(&request).await {
            Some((page, is_back)) => (format!("302 Found\r\nLocation: {page}"), is_back),
            None => ("404 Not Found".to_owned(), false),
        };
        let answer = format!("HTTP/1.1 {answer}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
        // A browser that is gone by now has nothing more to hear.
        let _ = stream.write_all(answer.as_bytes()).await;
        let _ = stream.shutdown().await;
        is_back
    }
}

/// The head of a request, once all of it is there.
async fn read_request(stream: &mut TcpStream) -> Option<String> {
    let mut bytes = Vec::new();
    while !bytes.ends_with(b"\r\n\r\n") {
        if bytes.len() > LARGEST_REQUEST || stream.read_buf(&mut bytes).await.ok()? == 0 {
            return None;
        }
    }
    String::from_utf8(bytes).ok()
}
