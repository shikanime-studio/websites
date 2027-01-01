//! What gPhoto2 says, and what that means. Nothing in it touches a camera.

use crate::messages::{CameraState, Plugged, PluggedState};
use regex::Regex;
use std::collections::BTreeMap;
use std::sync::LazyLock;
use time::OffsetDateTime;

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Camera {
    pub model: String,
    /// Where it is plugged in.
    pub port: String,
}

fn pattern(text: &str) -> Option<Regex> {
    Regex::new(text).ok()
}

/// A line of its table: the model, filled up with spaces, and the port.
static ROW: LazyLock<Option<Regex>> = LazyLock::new(|| pattern(r"^(\S.*?)\s+(usb:\S+)\s*$"));
/// One that only lends its card. Phones say so too.
static CARD_ONLY: LazyLock<Option<Regex>> = LazyLock::new(|| pattern(r"\bMTP\b"));
/// A name of gPhoto2's own: Sony's cameras tell it none. It begins at 0 again.
static NUMBERED: LazyLock<Option<Regex>> = LazyLock::new(|| pattern(r"^capt(\d+\.[^.]+)$"));

/// The cameras on a cable, in the order in which they are listed.
pub fn cameras_in(table: &str) -> Vec<Camera> {
    let row = |line| {
        let found = ROW.as_ref()?.captures(line)?;
        Some(Camera {
            model: found.get(1)?.as_str().to_owned(),
            port: found.get(2)?.as_str().to_owned(),
        })
    };
    table.lines().filter_map(row).collect()
}

/// Of the makers whose files Fade reads in full.
fn is_known(camera: &Camera) -> bool {
    camera.model.starts_with("Sony") || camera.model.starts_with("Fuji")
}

fn is_ready(camera: &Camera) -> bool {
    CARD_ONLY
        .as_ref()
        .is_some_and(|only| !only.is_match(&camera.model))
}

/// The cameras to wait for: all of Sony and Fujifilm. Only without one of those,
/// any other that can be controlled, as a phone can be there just to charge.
fn wanted(cameras: &[Camera]) -> Vec<&Camera> {
    let known: Vec<_> = cameras.iter().filter(|camera| is_known(camera)).collect();
    if known.is_empty() {
        cameras.iter().filter(|camera| is_ready(camera)).collect()
    } else {
        known
    }
}

/// One camera, as it is known here.
#[derive(Debug)]
struct Entry {
    model: String,
    /// Nothing until it was tried.
    state: Option<PluggedState>,
    /// Whether gPhoto2 is with it. Then only that one tells when it is gone.
    is_held: bool,
}

/// The cameras that are plugged in, by their port.
#[derive(Debug, Default)]
pub struct Cameras(BTreeMap<String, Entry>);

impl Cameras {
    /// Takes note of what is plugged in now. Returns those to hold from now on.
    pub fn see(&mut self, plugged_in: &[Camera]) -> Vec<Camera> {
        let wanted = wanted(plugged_in);
        self.0.retain(|port, entry| {
            entry.is_held
                || wanted
                    .iter()
                    .any(|camera| camera.port == *port && camera.model == entry.model)
        });
        wanted
            .into_iter()
            .filter(|camera| self.holds(camera))
            .cloned()
            .collect()
    }

    /// Whether this one is to be held from now on, and was not before.
    fn holds(&mut self, camera: &Camera) -> bool {
        let entry = self.0.entry(camera.port.clone()).or_insert_with(|| Entry {
            model: camera.model.clone(),
            state: None,
            is_held: false,
        });
        if entry.is_held {
            return false;
        }
        entry.is_held = is_ready(camera);
        if !entry.is_held {
            entry.state = Some(PluggedState::WrongMode);
        }
        entry.is_held
    }

    /// It is open, so no photo of it is missed.
    pub fn open(&mut self, camera: &Camera) {
        if let Some(entry) = self.0.get_mut(&camera.port) {
            entry.state = Some(PluggedState::Ready);
        }
    }

    /// It is held no longer. One that was open is gone. Another program has one
    /// that never was, so it is tried again.
    pub fn let_go(&mut self, camera: &Camera) {
        let Some(entry) = self.0.get_mut(&camera.port) else {
            return;
        };
        if entry.state == Some(PluggedState::Ready) {
            self.0.remove(&camera.port);
        } else {
            entry.state = Some(PluggedState::Busy);
            entry.is_held = false;
        }
    }

    /// How it is with all of them, but for those that are only being opened.
    /// Nothing yet, while there is none but those.
    pub fn state(&self) -> Option<CameraState> {
        if self.0.is_empty() {
            return Some(CameraState::Searching);
        }
        let told = |entry: &Entry| {
            let model = entry.model.clone();
            entry.state.map(|state| Plugged { model, state })
        };
        let cameras: Vec<_> = self.0.values().filter_map(told).collect();
        (!cameras.is_empty()).then_some(CameraState::Found { cameras })
    }
}

/// What keeps a photo after it was sent, and never asks anything.
pub fn wait_for(camera: &Camera) -> [&str; 6] {
    [
        "--port",
        &camera.port,
        "--capture-tethered",
        // Without it, gPhoto2 deletes each photo from the card of the camera.
        "--keep",
        // Only its log says when the camera is open.
        "--debug",
        "--debug-loglevel=debug",
    ]
}

/// Whether a line of its log says that the camera is open. From then on, no
/// photo is missed. It comes again each time that it waits for the next one.
pub fn is_waiting(line: &str) -> bool {
    line.contains("waiting for events timeout")
}

/// The file that a line tells of, if it does. With a folder in its name, it
/// would not be where photos wait.
pub fn saved_in(line: &str) -> Option<&str> {
    line.strip_prefix("Saving file as ")
        .filter(|name| !name.is_empty() && !name.contains(['/', '\\']))
}

/// What a photo is called for good, so that no two are mixed up later.
pub fn lasting_name(name: &str, saved_at: OffsetDateTime) -> String {
    let rest = NUMBERED
        .as_ref()
        .and_then(|numbered| numbered.captures(name)?.get(1));
    rest.map_or_else(
        || name.to_owned(),
        |rest| {
            let (date, time) = (saved_at.date(), saved_at.time());
            format!(
                "{:04}{:02}{:02}{:02}{:02}{:02}-{}",
                date.year(),
                u8::from(date.month()),
                date.day(),
                time.hour(),
                time.minute(),
                time.second(),
                rest.as_str()
            )
        },
    )
}

/// Whether it is a whole file of the camera, and nothing of this computer.
/// gPhoto2 calls files that still come from the camera `tmpfile…`.
pub fn is_photo(name: &str) -> bool {
    !name.starts_with('.') && !name.starts_with("tmpfile")
}

#[cfg(test)]
mod tests {
    use super::{
        Camera, CameraState, Cameras, Plugged, PluggedState, cameras_in, is_photo, lasting_name,
        saved_in, wanted,
    };
    use proptest::collection::vec;
    use proptest::prelude::{
        Strategy, prop_assert, prop_assert_eq, prop_assert_ne, prop_assume, proptest,
    };
    use time::OffsetDateTime;

    fn port() -> impl Strategy<Value = String> {
        "usb:[0-9]{3},[0-9]{3}"
    }

    fn known() -> impl Strategy<Value = Camera> {
        ("(Sony|Fuji) [A-L][a-z0-9-]{0,8}", port()).prop_map(|(model, port)| Camera { model, port })
    }

    fn other() -> impl Strategy<Value = Camera> {
        ("[A-E][a-z]{1,8} [A-L][a-z0-9-]{0,8}", port())
            .prop_map(|(model, port)| Camera { model, port })
    }

    fn at(seconds: u32) -> OffsetDateTime {
        OffsetDateTime::UNIX_EPOCH + time::Duration::seconds(seconds.into())
    }

    proptest! {
        #[test]
        fn has_each_camera_of_the_table_and_no_other_line(plugged in vec(other(), 0..4)) {
            let rows = plugged
                .iter()
                .fold(String::new(), |rows, one| rows + &format!("{:30} {}   \n", one.model, one.port));
            let head = "Model                          Port            ";
            let table = format!("{head}\n{}\n{rows}", "-".repeat(58));
            prop_assert_eq!(cameras_in(&table), plugged);
        }

        #[test]
        fn names_the_file_unless_that_is_in_another_folder(file in r"[\w()-]{1,12}\.[a-z]{3}") {
            let saving = format!("Saving file as {file}");
            let outside = format!("Saving file as ../{file}");
            let keeping = format!("Keeping file {file} on the camera");
            prop_assert_eq!(saved_in(&saving), Some(file.as_str()));
            prop_assert_eq!(saved_in(&outside), None);
            prop_assert_eq!(saved_in(&keeping), None);
            let unfinished = format!("tmpfile{file}");
            prop_assert!(!is_photo(&unfinished));
        }

        #[test]
        fn waits_for_all_of_sony_and_fujifilm_or_else_for_any(
            others in vec(other(), 0..4),
            own in vec(known(), 1..4),
        ) {
            let all = [others.clone(), own.clone()].concat();
            prop_assert_eq!(wanted(&all), own.iter().collect::<Vec<_>>());
            prop_assert_eq!(wanted(&others), others.iter().collect::<Vec<_>>());
        }

        #[test]
        fn is_no_phone_and_a_sony_that_shows_its_card_says_so(phone in other(), own in known()) {
            let phone = Camera { model: format!("{} (MTP)", phone.model), ..phone };
            let card = Camera { model: format!("{} (MTP mode)", own.model), ..own };
            let mut cameras = Cameras::default();
            prop_assert_eq!(cameras.see(std::slice::from_ref(&phone)), []);
            prop_assert_eq!(cameras.state(), Some(CameraState::Searching));
            let model = card.model.clone();
            prop_assert_eq!(cameras.see(&[phone, card]), []);
            let only = Plugged { model, state: PluggedState::WrongMode };
            prop_assert_eq!(cameras.state(), Some(CameraState::Found { cameras: vec![only] }));
            prop_assert_eq!(cameras.see(&[]), []);
            prop_assert_eq!(cameras.state(), Some(CameraState::Searching));
        }

        /// Whatever happens in whatever order, each camera is held once at most,
        /// and told of exactly when it was tried and is still there.
        #[test]
        fn holds_each_camera_once(steps in vec((0..3_usize, 0..4_u8), 0..40)) {
            let all = ["1", "2", "3"].map(|port| Camera {
                model: format!("Sony {port}"),
                port: format!("usb:001,00{port}"),
            });
            let mut cameras = Cameras::default();
            let (mut plugged, mut held, mut told) = ([false; 3], [false; 3], [None; 3]);
            for (which, step) in steps {
                let camera = &all[which];
                match step {
                    0 => plugged[which] = !plugged[which],
                    1 => {
                        let there = (0..3).filter(|&one| plugged[one]);
                        let there: Vec<_> = there.map(|one| all[one].clone()).collect();
                        let taken = cameras.see(&there);
                        for one in 0..3 {
                            let is_new = plugged[one] && !held[one];
                            prop_assert_eq!(taken.contains(&all[one]), is_new);
                            if !held[one] && !plugged[one] {
                                told[one] = None;
                            }
                            held[one] |= is_new;
                        }
                    }
                    2 if held[which] => {
                        cameras.open(camera);
                        told[which] = Some(PluggedState::Ready);
                    }
                    3 if held[which] => {
                        cameras.let_go(camera);
                        held[which] = false;
                        let was_open = told[which] == Some(PluggedState::Ready);
                        told[which] = (!was_open).then_some(PluggedState::Busy);
                    }
                    _ => {}
                }
                let now: Vec<_> = (0..3)
                    .filter_map(|one| {
                        let model = all[one].model.clone();
                        told[one].map(|state| Plugged { model, state })
                    })
                    .collect();
                let expected = if !now.is_empty() {
                    Some(CameraState::Found { cameras: now })
                } else if held.contains(&true) {
                    None
                } else {
                    Some(CameraState::Searching)
                };
                prop_assert_eq!(cameras.state(), expected);
            }
        }

        #[test]
        fn differs_from_one_time_to_the_next(count in 0..9999, one: u32, other: u32) {
            prop_assume!(one != other);
            let name = format!("capt{count:04}.arw");
            let lasting = lasting_name(&name, at(one));
            let end = format!("-{count:04}.arw");
            prop_assert!(lasting.ends_with(&end));
            prop_assert_eq!(lasting.len(), "20270101000000-0000.arw".len());
            prop_assert_ne!(lasting, lasting_name(&name, at(other)));
        }

        #[test]
        fn stays_as_the_camera_has_it(name in r"(DSCF|DSC0)[0-9]{4}\.(JPG|RAF|ARW)", when: u32) {
            prop_assert_eq!(lasting_name(&name, at(when)), name);
        }
    }
}
