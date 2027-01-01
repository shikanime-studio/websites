//! Lets a page of ours use what is on this computer: an assistant that the
//! person installed, or a camera on a cable. It listens on this computer only.

mod accounts;
mod adapters;
mod agent;
mod assistants;
mod browser;
mod camera;
mod cameras;
mod children;
mod companion;
mod connection;
mod fujifilm;
mod gate;
mod greeting;
mod home;
mod key_file;
mod local_key;
mod mcp;
mod messages;
mod net;
mod policy;
mod programs;
mod shots;
mod sign_in;
mod sony;
mod stand_in;
mod tether;
mod usb;

pub use browser::open_browser;
pub use companion::{Companion, NotStarted};
pub use local_key::{LocalKey, Show};
pub use mcp::serve;
pub use policy::{Policy, WrongSetting};
