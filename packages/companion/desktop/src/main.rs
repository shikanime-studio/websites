//! The app that people install, so that Fade can use what is on their computer.

// Without it, Windows opens a black window next to the app.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod folders;
mod tray;
mod updates;
mod words;

use std::sync::Mutex;
use studio_companion::{Companion, LocalKey, Policy, serve};
use tauri::async_runtime::{JoinHandle, block_on, spawn};
use tauri::{App, AppHandle, Manager, RunEvent};
use tauri_plugin_autostart::MacosLauncher;
use tokio::sync::oneshot;
use tray::{Fade, Tray};
use words::Words;

/// What the computer says when it starts the app, and not the person.
const BY_ITSELF: &str = "--by-itself";

/// What runs beside the icon, and how to end it.
struct Running(Mutex<Option<(oneshot::Sender<()>, JoinHandle<()>)>>);

impl Running {
    /// Lets a camera go, and ends the assistants, before the app does.
    fn end(&self) {
        let running = self.0.lock().ok().and_then(|mut running| running.take());
        if let Some((end, ended)) = running {
            let _ = end.send(());
            let _ = block_on(ended);
        }
    }
}

/// Says in the menu whether someone is signed in, now and from then on.
async fn follow(key: &LocalKey, tray: &Tray, words: &Words) {
    let mut signed_in = key.signed_in();
    loop {
        if *signed_in.borrow_and_update() {
            tray.say(words.ready);
        } else {
            tray.offer_sign_in(words);
        }
        if signed_in.changed().await.is_err() {
            return;
        }
    }
}

/// Lets Fade in for as long as the app runs, and says in the menu how that is.
async fn run(
    mut policy: Policy,
    key: LocalKey,
    tray: Tray,
    words: &'static Words,
    until: oneshot::Receiver<()>,
) {
    if let Some(folders) = folders::of_terminal().await {
        policy.searched = folders;
    }
    match Companion::start(policy, key.clone()).await {
        Ok(companion) => {
            let end = async {
                tokio::select! {
                    _ = until => {}
                    () = follow(&key, &tray, words) => {}
                }
            };
            companion.run(end).await;
        }
        Err(error) => {
            eprintln!("{error}");
            tray.say(words.taken);
        }
    }
}

fn set_up(app: &App) -> Result<(), Box<dyn std::error::Error>> {
    let policy = Policy::from_env()?;
    let locale = sys_locale::get_locale().unwrap_or_default();
    let words = words::words_for(&locale, cfg!(target_os = "macos"));
    let browser = app.handle().clone();
    let show = move |link: &str| tray::open_page(&browser, link);
    let key = LocalKey::new(&policy, Box::new(show));
    let tray = tray::show(app, words, Fade(policy.site.clone()), key.clone())?;
    app.manage(Fade(policy.site.clone()));
    if !std::env::args().any(|word| word == BY_ITSELF) {
        if *key.signed_in().borrow() {
            tray::open_fade(app.handle(), &app.state::<Fade>());
        } else {
            tray::sign_in(key.clone());
        }
    }
    spawn(updates::keep_up(app.handle().clone(), tray.clone(), words));
    let (end, until) = oneshot::channel();
    let ended = spawn(run(policy, key, tray, words, until));
    app.manage(Running(Mutex::new(Some((end, ended)))));
    Ok(())
}

/// What an assistant's own app starts to use our apps, without an icon. So who
/// installed this app needs no other program for that.
fn serve_assistant() -> Result<(), Box<dyn std::error::Error>> {
    block_on(serve(Policy::from_env()?))?;
    Ok(())
}

fn main() -> tauri::Result<()> {
    if std::env::args().nth(1).as_deref() == Some("mcp") {
        let ended = serve_assistant();
        if let Err(error) = &ended {
            eprintln!("{error}");
        }
        // Nothing is left to do, and stdin may still be read.
        std::process::exit(i32::from(ended.is_err()));
    }
    let builder = tauri::Builder::default()
        // Opened twice, it stays one, and shows what it is for.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            tray::open_fade(app, &app.state::<Fade>());
        }))
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![BY_ITSELF]),
        ))
        .plugin(tauri_plugin_opener::init())
        .setup(|app| set_up(app));
    #[cfg_attr(not(target_os = "macos"), expect(unused_mut))]
    let mut app = builder.build(tauri::generate_context!())?;
    // No icon in the Dock, as there is no window to go to. It has to be said
    // before the app runs, or the Dock shows the icon first, and keeps it.
    #[cfg(target_os = "macos")]
    app.set_activation_policy(tauri::ActivationPolicy::Accessory);
    app.run(|app: &AppHandle, event| match event {
        // Without a window, it would otherwise end at once.
        RunEvent::ExitRequested {
            code: None, api, ..
        } => api.prevent_exit(),
        RunEvent::Exit => app.state::<Running>().end(),
        _ => {}
    });
    Ok(())
}
