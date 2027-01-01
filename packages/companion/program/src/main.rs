//! The companion without an icon, for a terminal. With `mcp`, it is what an
//! assistant app starts to use our apps.

use std::error::Error;
use studio_companion::{Companion, LocalKey, Policy, open_browser, serve};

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
    let given: Vec<_> = std::env::args().skip(1).collect();
    match given.iter().map(String::as_str).collect::<Vec<_>>()[..] {
        [] => wait_for_fade(policy).await,
        ["mcp"] => {
            serve(policy).await?;
            // Nothing is left to do, and stdin may still be read.
            std::process::exit(0);
        }
        _ => Err("Start it with nothing after its name, or with mcp for an assistant app".into()),
    }
}

async fn wait_for_fade(policy: Policy) -> Result<(), Box<dyn Error>> {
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
