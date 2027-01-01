//! A folder of the companion for what has to outlast it: the sign-in of an
//! assistant, away from what is for code, or photos that no page has yet.

use std::io;
use std::path::PathBuf;

/// Where programs keep what is theirs, as each system says it.
pub fn base() -> Option<PathBuf> {
    ["XDG_CONFIG_HOME", "APPDATA"]
        .into_iter()
        .find_map(std::env::var_os)
        .map(PathBuf::from)
        .or_else(|| std::env::home_dir().map(|home| home.join(".config")))
}

pub async fn home_of(name: &str) -> io::Result<PathBuf> {
    let base = base().ok_or(io::ErrorKind::NotFound)?;
    let home = base.join("studio-companion").join(name);
    let mut folder = tokio::fs::DirBuilder::new();
    folder.recursive(true);
    // For nobody else on this computer. On Windows, its place sees to that.
    #[cfg(unix)]
    folder.mode(0o700);
    folder.create(&home).await?;
    Ok(home)
}
