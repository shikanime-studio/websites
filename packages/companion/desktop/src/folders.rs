//! Where programs are. An app that is opened with its icon is not told of the
//! folders that the person's terminal knows, and Codex is often in one of those.

use std::time::Duration;
use tokio::process::Command;
use tokio::time::timeout;

/// A shell that waits for an answer is given up.
const PATIENCE: Duration = Duration::from_secs(5);
/// Around the answer, as a shell may greet first.
const MARK: &str = "\u{1e}";

/// What stands between two marks.
fn marked(said: &str) -> Option<String> {
    let (_, rest) = said.split_once(MARK)?;
    let (folders, _) = rest.split_once(MARK)?;
    (!folders.is_empty()).then(|| folders.to_owned())
}

/// The folders that the terminal of the person looks in, if it has more to say.
pub async fn of_terminal() -> Option<String> {
    if cfg!(windows) {
        return None;
    }
    let shell = std::env::var_os("SHELL")?;
    let said = Command::new(shell)
        .args(["-ilc", "printf '\\036%s\\036' \"$PATH\""])
        .stdin(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .kill_on_drop(true)
        .output();
    let said = timeout(PATIENCE, said).await.ok()?.ok()?;
    marked(&String::from_utf8_lossy(&said.stdout))
}

#[cfg(test)]
mod tests {
    use super::marked;

    #[test]
    fn are_heard_past_what_a_shell_says_first() {
        let said = "Welcome!\n\u{1e}/usr/bin:/opt\u{1e}\nBye";
        assert_eq!(marked(said).as_deref(), Some("/usr/bin:/opt"));
        for nothing in ["", "Welcome!", "\u{1e}\u{1e}", "\u{1e}/usr/bin"] {
            assert_eq!(marked(nothing), None);
        }
    }
}
