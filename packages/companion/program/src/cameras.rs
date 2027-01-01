//! What gPhoto2 says, and what that means. Nothing in it touches a camera.

use crate::messages::CameraState;
use regex::Regex;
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

/// The camera to wait for: one of Sony or Fujifilm before any other. Without one
/// that can be controlled, a Sony that could be if its menu said so.
pub fn choose_camera(cameras: &[Camera]) -> Option<&Camera> {
    let known = || cameras.iter().filter(|camera| is_known(camera));
    known()
        .find(|camera| is_ready(camera))
        .or_else(|| cameras.iter().find(|camera| is_ready(camera)))
        .or_else(|| known().next())
}

/// How it is with the camera before anything was asked of it.
pub fn state_of(camera: Option<&Camera>) -> CameraState {
    camera.map_or(CameraState::Searching, |camera| {
        let model = camera.model.clone();
        if is_ready(camera) {
            CameraState::Ready { model }
        } else {
            CameraState::WrongMode { model }
        }
    })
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
        Camera, CameraState, cameras_in, choose_camera, is_photo, lasting_name, saved_in, state_of,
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
        fn waits_for_sony_or_fujifilm_first(others in vec(other(), 0..4), own in known()) {
            let all = [others.clone(), vec![own.clone()]].concat();
            prop_assert_eq!(choose_camera(&all), Some(&own));
            prop_assert_eq!(choose_camera(&others), others.first());
        }

        #[test]
        fn is_no_phone_and_a_sony_that_shows_its_card_says_so(phone in other(), own in known()) {
            let phone = Camera { model: format!("{} (MTP)", phone.model), ..phone };
            let card = Camera { model: format!("{} (MTP mode)", own.model), ..own };
            let only_phone = [phone.clone()];
            prop_assert_eq!(state_of(choose_camera(&only_phone)), CameraState::Searching);
            let model = card.model.clone();
            let both = [phone, card];
            prop_assert_eq!(state_of(choose_camera(&both)), CameraState::WrongMode { model });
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
