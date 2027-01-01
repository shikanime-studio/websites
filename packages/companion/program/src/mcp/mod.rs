//! Lets an assistant app on this computer, such as Claude or Codex, use the apps
//! of the studio. It speaks MCP on stdin and stdout, and asks the open tabs.
//! `packages/mcp` has the side of the page, and says what the tools are.

mod connecting;
mod online;
mod session;
mod studio;
mod tab;
mod token;
mod told;

use crate::browser::open_browser;
use crate::local_key::LocalKey;
use crate::policy::Policy;
use std::io;
use std::sync::Arc;
use studio::Studio;

/// Goes on until the assistant app closes stdin. Stdout belongs to it, so a
/// sign-in only opens its page, and the assistant is told the link.
///
/// # Errors
///
/// When the assistant app is gone.
pub async fn serve(policy: Policy) -> io::Result<()> {
    let is_opening = policy.is_opening;
    let show = move |link: &str| {
        if is_opening {
            open_browser(link);
        }
    };
    let key = LocalKey::new(&policy, Box::new(show));
    let studio = Arc::new(Studio::new(policy, key)?);
    let tabs = tokio::spawn(Arc::clone(&studio).wait_for_tabs());
    let ended = session::talk(studio).await;
    tabs.abort();
    ended
}
