//! The companion without an icon, for a terminal.

use std::error::Error;
use std::process::{Command, Stdio};
use studio_companion::{Companion, LocalKey, Policy};

/// Until the person asks it to end, in the way of this computer.
async fn goodbye() -> std::io::Result<()> {
    #[cfg(unix)]
    {
        use tokio::signal::unix::{SignalKind, signal};
        let mut end = signal(SignalKind::terminate())?;
        tokio::select! {
            _ = end.recv() => Ok(()),
            pressed = tokio::signal::ctrl_c() => pressed,
        }
    }
    #[cfg(not(unix))]
    tokio::signal::ctrl_c().await
}

/// Without a browser nothing happens, and the person has the link.
fn open_browser(link: &str) {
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

fn local_key(policy: &Policy) -> LocalKey {
    let is_opening = policy.is_opening;
    let show = move |link: &str| {
        println!("Sign in with your studio account, on this page: {link}");
        if is_opening {
            open_browser(link);
        }
    };
    LocalKey::new(policy, Box::new(show))
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    let policy = Policy::from_env()?;
    let key = local_key(&policy);
    let companion = Companion::start(policy, key.clone()).await?;
    println!(
        "The companion is running on {}. Leave this open while you use Fade.",
        companion.address()?
    );
    if !*key.signed_in().borrow() {
        key.sign_in().await?;
    }
    let until = async {
        if let Err(error) = goodbye().await {
            eprintln!("It can't wait to be ended: {error}");
        }
    };
    companion.run(until).await;
    Ok(())
}
