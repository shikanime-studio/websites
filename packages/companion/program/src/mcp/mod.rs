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

use crate::local_key::LocalKey;
use crate::policy::Policy;
use std::io;
use std::sync::Arc;
use studio::Studio;

/// Goes on until the assistant app closes stdin. Stdout belongs to it, so the
/// key may show nothing there.
///
/// # Errors
///
/// When the assistant app is gone.
pub async fn serve(policy: Policy, key: LocalKey) -> io::Result<()> {
    let studio = Arc::new(Studio::new(policy, key)?);
    let tabs = tokio::spawn(Arc::clone(&studio).wait_for_tabs());
    let ended = session::talk(studio).await;
    tabs.abort();
    ended
}
