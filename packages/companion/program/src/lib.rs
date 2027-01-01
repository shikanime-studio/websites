//! Lets a page of ours use what is on this computer: an assistant that the
//! person installed, or a camera on a cable. It listens on this computer only.

mod adapters;
mod agent;
mod assistants;
mod camera;
mod cameras;
mod children;
mod companion;
mod connection;
mod gate;
mod greeting;
mod home;
mod messages;
mod policy;
mod programs;

pub use companion::{Companion, NotStarted};
pub use policy::{Policy, WrongSetting};
