//! The companion without an icon, for a terminal. With `mcp`, it is what an
//! assistant app starts to use our apps.

use std::error::Error;
use std::process::{Command, Stdio};
use studio_companion::{Companion, LocalKey, Policy, serve};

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

fn local_key(policy: &Policy, is_for_assistant: bool) -> LocalKey {
    let is_opening = policy.is_opening;
    let show = move |link: &str| {
        // An assistant app reads what is printed, and hears of the link itself.
        if !is_for_assistant {
            println!("Sign in with your studio account, on this page: {link}");
        }
        if is_opening {
            open_browser(link);
        }
    };
    LocalKey::new(policy, Box::new(show))
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    let policy = Policy::from_env()?;
    let given: Vec<_> = std::env::args().skip(1).collect();
    match given.iter().map(String::as_str).collect::<Vec<_>>()[..] {
        [] => wait_for_fade(policy).await,
        ["mcp"] => {
            let key = local_key(&policy, true);
            serve(policy, key).await?;
            // Nothing is left to do, and stdin may still be read.
            std::process::exit(0);
        }
        _ => Err("Start it with nothing after its name, or with mcp for an assistant app".into()),
    }
}

async fn wait_for_fade(policy: Policy) -> Result<(), Box<dyn Error>> {
    let key = local_key(&policy, false);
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
