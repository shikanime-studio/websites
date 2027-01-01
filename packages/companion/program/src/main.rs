//! The companion without an icon, for a terminal.

use std::error::Error;
use studio_companion::{Companion, Policy};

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

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    // What the person's own programs and tabs share, and nobody else knows.
    let secret = std::env::var("STUDIO_LOCAL_KEY")?;
    let companion = Companion::start(Policy::from_env()?, secret).await?;
    println!(
        "The companion is running on {}. Leave this open while you use Fade.",
        companion.address()?
    );
    let until = async {
        if let Err(error) = goodbye().await {
            eprintln!("It can't wait to be ended: {error}");
        }
    };
    companion.run(until).await;
    Ok(())
}
