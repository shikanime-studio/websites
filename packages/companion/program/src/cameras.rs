//! Which cameras are plugged in, and how it is with each. Nothing in it touches
//! one.

use crate::messages::{CameraState, Plugged, PluggedState};
use std::collections::BTreeMap;

/// The makers whose files Fade reads in full.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Maker {
    Fujifilm,
    Sony,
}

impl Maker {
    /// By the number that each maker has for USB.
    pub fn of(vendor: u16) -> Option<Self> {
        match vendor {
            0x04CB => Some(Self::Fujifilm),
            0x054C => Some(Self::Sony),
            _ => None,
        }
    }

    pub fn name(self) -> &'static str {
        match self {
            Self::Fujifilm => "Fujifilm",
            Self::Sony => "Sony",
        }
    }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Camera {
    pub maker: Maker,
    /// Where it is plugged in. Another one each time, so also after its USB
    /// setting was changed.
    pub port: String,
    /// What it is called over USB.
    pub product: Option<String>,
}

impl Camera {
    /// What to call it until it is open. Fujifilm calls all of its own the same
    /// over USB, whatever model they are.
    fn first_name(&self) -> String {
        let product = self
            .product
            .as_deref()
            .filter(|_| self.maker == Maker::Sony);
        named(self.maker, product.unwrap_or_default())
    }
}

fn named(maker: Maker, model: &str) -> String {
    format!("{} {model}", maker.name()).trim_end().to_owned()
}

/// One camera, as it is known here.
#[derive(Debug)]
struct Entry {
    model: String,
    /// Nothing until it was tried.
    state: Option<PluggedState>,
    /// Whether it is held. Then only who holds it tells when it is gone.
    is_held: bool,
}

/// The cameras that are plugged in, by their port.
#[derive(Debug, Default)]
pub struct Cameras(BTreeMap<String, Entry>);

impl Cameras {
    /// Takes note of what is plugged in now. Returns those to hold from now on.
    pub fn see(&mut self, plugged_in: Vec<Camera>) -> Vec<Camera> {
        self.0.retain(|port, entry| {
            entry.is_held || plugged_in.iter().any(|camera| camera.port == *port)
        });
        plugged_in
            .into_iter()
            .filter(|camera| self.holds(camera))
            .collect()
    }

    /// Whether this one is to be held from now on, and was not before.
    fn holds(&mut self, camera: &Camera) -> bool {
        let entry = self.0.entry(camera.port.clone()).or_insert_with(|| Entry {
            model: camera.first_name(),
            state: None,
            is_held: false,
        });
        if entry.is_held || entry.state == Some(PluggedState::WrongMode) {
            return false;
        }
        entry.is_held = true;
        true
    }

    /// Whether it was busy the last time, and was not open since.
    pub fn is_busy(&self, camera: &Camera) -> bool {
        let entry = self.0.get(&camera.port);
        entry.is_some_and(|entry| entry.state == Some(PluggedState::Busy))
    }

    /// It says what it is.
    pub fn name(&mut self, camera: &Camera, model: &str) {
        if let Some(entry) = self.0.get_mut(&camera.port) {
            entry.model = named(camera.maker, model);
        }
    }

    /// It is open, so no photo of it is missed.
    pub fn open(&mut self, camera: &Camera) {
        if let Some(entry) = self.0.get_mut(&camera.port) {
            entry.state = Some(PluggedState::Ready);
        }
    }

    /// It is held no longer. One that was open is gone. One that never was is
    /// like this, and is tried again unless it has to be set first.
    pub fn let_go(&mut self, camera: &Camera, state: PluggedState) {
        let Some(entry) = self.0.get_mut(&camera.port) else {
            return;
        };
        if entry.state == Some(PluggedState::Ready) {
            self.0.remove(&camera.port);
        } else {
            entry.state = Some(state);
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

#[cfg(test)]
mod tests {
    use super::{Camera, CameraState, Cameras, Maker, Plugged, PluggedState};
    use proptest::collection::vec;
    use proptest::prelude::{prop_assert_eq, proptest};

    proptest! {
        #[test]
        fn is_one_of_sony_or_fujifilm_and_no_other(vendor: u16) {
            let is_known = [0x04CB, 0x054C].contains(&vendor);
            prop_assert_eq!(Maker::of(vendor).is_some(), is_known);
        }

        /// Whatever happens in whatever order, each camera is held once at most,
        /// and told of exactly when it was tried and is still there. One that
        /// has to be set first is left alone until it was pulled out.
        #[test]
        fn holds_each_camera_once(steps in vec((0..3_usize, 0..5_u8), 0..40)) {
            let all = ["1", "2", "3"].map(|port| Camera {
                maker: Maker::Sony,
                port: port.to_owned(),
                product: None,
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
                        let taken = cameras.see(there);
                        for one in 0..3 {
                            if !held[one] && !plugged[one] {
                                told[one] = None;
                            }
                            let is_wrong = told[one] == Some(PluggedState::WrongMode);
                            let is_new = plugged[one] && !held[one] && !is_wrong;
                            prop_assert_eq!(taken.contains(&all[one]), is_new);
                            held[one] |= is_new;
                        }
                    }
                    2 if held[which] => {
                        cameras.name(camera, &camera.port);
                        cameras.open(camera);
                        told[which] = Some(PluggedState::Ready);
                    }
                    3 | 4 if held[which] => {
                        let state = if step == 3 {
                            PluggedState::Busy
                        } else {
                            PluggedState::WrongMode
                        };
                        cameras.name(camera, &camera.port);
                        cameras.let_go(camera, state);
                        held[which] = false;
                        let was_open = told[which] == Some(PluggedState::Ready);
                        told[which] = (!was_open).then_some(state);
                    }
                    _ => {}
                }
                let now: Vec<_> = (0..3)
                    .filter_map(|one| {
                        let model = format!("Sony {}", all[one].port);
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
    }

    #[test]
    fn says_what_is_known_of_one_that_is_not_open() {
        let name = |maker, product: &str| {
            let product = Some(product.to_owned());
            let port = String::new();
            Camera {
                maker,
                port,
                product,
            }
            .first_name()
        };
        assert_eq!(name(Maker::Sony, "ILCE-7CM2"), "Sony ILCE-7CM2");
        assert_eq!(name(Maker::Fujifilm, "USB PTP Camera"), "Fujifilm");
    }
}
