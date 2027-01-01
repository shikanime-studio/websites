//! Shows a page in the browser of the person.

use std::process::{Command, Stdio};

/// Without a browser nothing happens, and the person has the link.
pub fn open_browser(link: &str) {
    let (program, given): (_, &[_]) = if cfg!(target_os = "macos") {
        ("open", &[])
    } else if cfg!(windows) {
        ("rundll32", &["url.dll,FileProtocolHandler"])
    } else {
        ("xdg-open", &[])
    };
    let mut command = Command::new(program);
    command.args(given).arg(link).stdin(Stdio::null());
    let _ = command.stdout(Stdio::null()).stderr(Stdio::null()).spawn();
}
