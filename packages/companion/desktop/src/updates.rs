//! Puts a newer version in place of this one. Only what was signed with the key
//! of the studio is taken. A build without that key never looks for one.

use crate::tray::Tray;
use crate::words::Words;
use std::time::Duration;
use tauri::AppHandle;
use tauri_plugin_updater::UpdaterExt;

/// Between two looks for a newer version.
const ROUND: Duration = Duration::from_secs(6 * 60 * 60);

/// Whether a newer version is in its place now, for the next start.
async fn update(app: &AppHandle) -> tauri_plugin_updater::Result<bool> {
    let Some(update) = app.updater()?.check().await? else {
        return Ok(false);
    };
    update.download_and_install(|_, _| {}, || {}).await?;
    Ok(true)
}

/// Looks now and then, until there was one.
pub async fn keep_up(app: AppHandle, tray: Tray, words: &'static Words) {
    if !app.config().plugins.0.contains_key("updater") {
        return;
    }
    if let Err(error) = app.plugin(tauri_plugin_updater::Builder::new().build()) {
        eprintln!("It can't update itself: {error}");
        return;
    }
    loop {
        match update(&app).await {
            Ok(true) => {
                let _ = tray.offer_restart(&app, words);
                return;
            }
            Ok(false) => {}
            // Mostly a computer that is offline. The next look is soon enough.
            Err(error) => eprintln!("No look for a newer version: {error}"),
        }
        tokio::time::sleep(ROUND).await;
    }
}
