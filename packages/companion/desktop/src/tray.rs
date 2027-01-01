//! The icon near the clock, and its menu. There is no window.

use crate::words::Words;
use studio_companion::LocalKey;
use tauri::async_runtime::spawn;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{App, AppHandle, Wry};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_opener::OpenerExt;

/// What the menu can say once it is there.
#[derive(Clone)]
pub struct Tray {
    menu: Menu<Wry>,
    state: MenuItem<Wry>,
}

impl Tray {
    /// How it is, in the first line.
    pub fn say(&self, text: &str) {
        let _ = self.state.set_text(text);
        let _ = self.state.set_enabled(false);
    }

    /// Offers to sign in, in the first line.
    pub fn offer_sign_in(&self, words: &Words) {
        let _ = self.state.set_text(words.sign_in);
        let _ = self.state.set_enabled(true);
    }

    /// Offers the version that was put in place of this one.
    pub fn offer_restart(&self, app: &AppHandle, words: &Words) -> tauri::Result<()> {
        let text = words.restart;
        let item = MenuItem::with_id(app, "restart", text, true, None::<&str>)?;
        self.menu.insert(&item, 1)
    }
}

/// The address of Fade, as the policy has it.
pub struct Fade(pub String);

/// Opens a page in the browser of the person.
pub fn open_page(app: &AppHandle, page: &str) {
    if let Err(error) = app.opener().open_url(page, None::<&str>) {
        eprintln!("{page} can't be opened: {error}");
    }
}

/// Opens Fade in the browser of the person.
pub fn open_fade(app: &AppHandle, Fade(site): &Fade) {
    open_page(app, site);
}

/// Opens the page to sign in on.
pub fn sign_in(key: LocalKey) {
    spawn(async move {
        if let Err(error) = key.sign_in().await {
            eprintln!("No port to sign in on: {error}");
        }
    });
}

/// Starts with the computer from now on, or no longer. The tick shows what is.
fn switch_start(app: &AppHandle, item: &CheckMenuItem<Wry>) {
    let start = app.autolaunch();
    let changed = if start.is_enabled().unwrap_or(false) {
        start.disable()
    } else {
        start.enable()
    };
    if let Err(error) = changed {
        eprintln!("Starting with the computer can't be changed: {error}");
    }
    let _ = item.set_checked(start.is_enabled().unwrap_or(false));
}

/// Shows the icon. What it gives back changes the menu.
pub fn show(app: &App, words: &Words, fade: Fade, key: LocalKey) -> tauri::Result<Tray> {
    let is_on = app.autolaunch().is_enabled().unwrap_or(false);
    let state = MenuItem::with_id(app, "sign-in", words.sign_in, true, None::<&str>)?;
    let open = MenuItem::with_id(app, "open", words.open_fade, true, None::<&str>)?;
    let label = words.start_with_computer;
    let start = CheckMenuItem::with_id(app, "start", label, true, is_on, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", words.quit, true, None::<&str>)?;
    let line = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&state, &line, &open, &start, &quit])?;
    let mut icon = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("Studio Companion");
    if let Some(image) = app.default_window_icon() {
        icon = icon.icon(image.clone());
    }
    icon.on_menu_event(move |app, event| match event.id().as_ref() {
        "sign-in" => sign_in(key.clone()),
        "open" => open_fade(app, &fade),
        "start" => switch_start(app, &start),
        "restart" => app.request_restart(),
        "quit" => app.exit(0),
        _ => {}
    })
    .build(app)?;
    Ok(Tray { menu, state })
}
