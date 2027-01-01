//! What the companion decides for itself, each with the variable for it.

use crate::messages::AssistantId;
use std::path::PathBuf;
use std::time::Duration;

/// Where it usually listens. The apps only look there.
const PORT: u16 = 47831;
const FADE: &str = "https://fade.shikanime.studio";
const ACCOUNTS: &str = "https://accounts.shikanime.studio";

#[derive(Debug, thiserror::Error)]
#[error("{name} can't be {value:?}")]
pub struct WrongSetting {
    name: &'static str,
    value: String,
}

/// How it waits for the photos of a camera.
#[derive(Clone, Debug)]
pub struct CameraPolicy {
    /// Folders that stand in for cameras, in place of what is plugged in.
    pub stand_ins: Option<Vec<PathBuf>>,
    /// Between two looks for one.
    pub round: Duration,
    /// Between two looks for a photo in one, unless it says something before.
    pub look: Duration,
    /// For a camera to answer. A long exposure can keep it from that.
    pub answer: Duration,
    /// For one to hear that it is over.
    pub farewell: Duration,
    /// How often one is asked that isn't ready yet, `look` apart.
    pub tries: usize,
    /// Bytes of a photo in one message.
    pub part: usize,
}

/// How it stands between an assistant app and the tabs.
#[derive(Clone, Debug)]
pub struct ToolPolicy {
    /// For a tab to answer. Fade may have to develop a photo.
    pub answer: Duration,
    /// So long before its end a token is renewed, as an app reads it later.
    pub margin: Duration,
    /// Whether the apps are those of the development servers of this computer.
    pub is_development: bool,
    /// Another address of Fade than the usual one.
    pub fade: Option<String>,
}

#[derive(Clone, Debug)]
pub struct Policy {
    /// The address of Fade, the only one that is let in.
    pub site: String,
    /// Where a person signs in.
    pub accounts: String,
    /// For the person to sign in.
    pub sign_in: Duration,
    /// For Accounts to answer.
    pub answer: Duration,
    /// Whether the page to sign in on opens by itself, and is not only named.
    pub is_opening: bool,
    /// For a tab to prove that it knows the secret.
    pub greeting: Duration,
    /// Bytes of one message of a tab, such as one with a preview of a photo.
    pub message: usize,
    pub port: u16,
    /// Programs that speak ACP, in place of those that it fetches.
    pub codex_adapter: Option<PathBuf>,
    /// What runs the adapters, in place of the one that it fetches.
    pub runner: Option<PathBuf>,
    /// Where packages come from.
    pub registry: String,
    /// The folders in which this computer looks for programs.
    pub searched: String,
    pub camera: CameraPolicy,
    pub tools: ToolPolicy,
}

type Look<'a> = &'a dyn Fn(&str) -> Option<String>;

/// A time as people write it, such as `10 seconds`.
fn read_span(text: &str) -> Option<Duration> {
    let (count, unit) = text.trim().split_once(' ')?;
    let count: u64 = count.parse().ok()?;
    match unit {
        "milli" | "millis" => Some(Duration::from_millis(count)),
        "second" | "seconds" => Some(Duration::from_secs(count)),
        "minute" | "minutes" => Some(Duration::from_secs(count.checked_mul(60)?)),
        _ => None,
    }
}

/// An address without anything after it, as a browser names a site.
fn read_site(text: &str) -> Option<String> {
    let rest = text
        .strip_prefix("https://")
        .or_else(|| text.strip_prefix("http://"))?;
    let is_site = !rest.is_empty() && !rest.contains(['/', '?', '#', '@', ' ']);
    is_site.then(|| text.to_owned())
}

/// What a variable says, or what is usual.
fn setting<T>(
    look: Look,
    name: &'static str,
    usual: T,
    read: impl Fn(&str) -> Option<T>,
) -> Result<T, WrongSetting> {
    look(name).map_or(Ok(usual), |value| {
        read(&value).ok_or(WrongSetting { name, value })
    })
}

impl Policy {
    /// What the variables of this program say.
    ///
    /// # Errors
    ///
    /// When one of them makes no sense.
    pub fn from_env() -> Result<Self, WrongSetting> {
        Self::from(&|name| std::env::var(name).ok())
    }

    fn from(look: Look) -> Result<Self, WrongSetting> {
        let span = |name, usual| setting(look, name, usual, read_span);
        let size = |name, usual| {
            setting(look, name, usual, |text| {
                text.parse().ok().filter(|size| *size > 0)
            })
        };
        let is = |name, usual| setting(look, name, usual, |text| text.parse().ok());
        let millis = Duration::from_millis;
        Ok(Self {
            site: setting(look, "STUDIO_FADE", FADE.to_owned(), read_site)?,
            accounts: setting(look, "STUDIO_ACCOUNTS", ACCOUNTS.to_owned(), read_site)?,
            sign_in: span("STUDIO_SIGN_IN_TIME", millis(600_000))?,
            answer: span("STUDIO_ACCOUNTS_TIME", millis(10_000))?,
            is_opening: is("STUDIO_OPENS_BROWSER", true)?,
            greeting: span("STUDIO_GREETING_TIME", millis(10_000))?,
            message: size("STUDIO_LARGEST_MESSAGE", 32 * 1024 * 1024)?,
            port: setting(look, "STUDIO_COMPANION_PORT", PORT, |text| {
                text.parse().ok()
            })?,
            codex_adapter: look("STUDIO_CODEX_ADAPTER").map(PathBuf::from),
            runner: look("STUDIO_RUNNER").map(PathBuf::from),
            registry: look("STUDIO_REGISTRY")
                .unwrap_or_else(|| "https://registry.npmjs.org".to_owned()),
            searched: look("PATH").unwrap_or_default(),
            camera: CameraPolicy {
                stand_ins: look("STUDIO_CAMERA_STAND_INS")
                    .map(|folders| std::env::split_paths(&folders).collect()),
                round: span("STUDIO_CAMERA_ROUND", millis(2000))?,
                look: span("STUDIO_CAMERA_LOOK", millis(200))?,
                answer: span("STUDIO_CAMERA_ANSWER", millis(60_000))?,
                farewell: span("STUDIO_CAMERA_FAREWELL", millis(2000))?,
                tries: size("STUDIO_CAMERA_TRIES", 20)?,
                part: size("STUDIO_CAMERA_PART", 1024 * 1024)?,
            },
            tools: ToolPolicy {
                answer: span("STUDIO_ANSWER_TIME", millis(60_000))?,
                margin: span("STUDIO_TOKEN_MARGIN", millis(30_000))?,
                is_development: is("STUDIO_DEVELOPMENT", false)?,
                fade: setting(look, "STUDIO_FADE", None, |text| read_site(text).map(Some))?,
            },
        })
    }

    pub(crate) fn adapter(&self, id: AssistantId) -> Option<&PathBuf> {
        match id {
            AssistantId::Codex => self.codex_adapter.as_ref(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{Policy, read_site, read_span};
    use proptest::prelude::{any, prop_assert, prop_assert_eq, proptest};
    use std::time::Duration;

    #[test]
    fn has_a_value_for_everything() {
        assert!(Policy::from(&|_| None).is_ok());
    }

    proptest! {
        #[test]
        fn reads_a_time(count in any::<u32>()) {
            let seconds = Duration::from_secs(count.into());
            prop_assert_eq!(read_span(&format!("{count} seconds")), Some(seconds));
            prop_assert_eq!(read_span(&format!("{count} years")), None);
            prop_assert_eq!(read_span(&count.to_string()), None);
        }

        #[test]
        fn starts_with_no_setting_that_it_does_not_understand(text in "[a-z]{1,9}") {
            for name in ["STUDIO_COMPANION_PORT", "STUDIO_CAMERA_ROUND", "STUDIO_FADE"] {
                let wrong = Policy::from(&|asked| (asked == name).then(|| text.clone()));
                prop_assert!(wrong.is_err_and(|wrong| wrong.name == name));
            }
        }

        #[test]
        fn takes_only_the_address_of_a_site(host in "[a-z]{1,9}", path in "[/?#][a-z]{0,5}") {
            let site = format!("https://{host}");
            prop_assert_eq!(read_site(&site), Some(site.clone()));
            prop_assert_eq!(read_site(&format!("{site}{path}")), None);
        }
    }
}
