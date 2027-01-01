//! What a sign-in gave is kept, so that a person signs in once for every program
//! of the studio on this computer.

use crate::home::base;
use serde::{Deserialize, Serialize};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

const KEY_LENGTH: usize = 64;

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Kept {
    /// What the open tabs of the same person know too.
    pub key: String,
    /// Lets a program in to the apps online. This one only keeps it for others.
    pub renewal: Option<String>,
}

/// 32 bytes in hexadecimal, as Accounts gives them.
pub fn is_key(text: &str) -> bool {
    let is_digit = |digit: u8| digit.is_ascii_digit() || (b'a'..=b'f').contains(&digit);
    text.len() == KEY_LENGTH && text.bytes().all(is_digit)
}

pub struct KeyFile {
    folder: Option<PathBuf>,
    /// For a computer where nothing can be kept.
    last: Mutex<Option<Kept>>,
}

impl KeyFile {
    /// Where the programs of the studio keep it.
    pub fn of_person() -> Self {
        Self::within(base().map(|base| base.join("shikanime-studio")))
    }

    fn within(folder: Option<PathBuf>) -> Self {
        let last = Mutex::new(None);
        Self { folder, last }
    }

    fn read_file(&self) -> Option<Kept> {
        let file = self.folder.as_ref()?.join("sign-in.json");
        let kept: Kept = serde_json::from_slice(&std::fs::read(file).ok()?).ok()?;
        is_key(&kept.key).then_some(kept)
    }

    /// Reads the file each time, as another program may have signed in since.
    pub fn read(&self) -> Option<Kept> {
        let last = || self.last.lock().ok()?.clone();
        self.read_file().or_else(last)
    }

    /// Changes how the apps online are reached, unless another program or another
    /// sign-in did so meanwhile.
    pub fn renew(&self, old: &Kept, renewal: Option<String>) {
        if self.read().as_ref() == Some(old) {
            let key = old.key.clone();
            self.write(Kept { key, renewal });
        }
    }

    pub fn write(&self, kept: Kept) {
        let written = self
            .folder
            .as_deref()
            .ok_or_else(|| io::ErrorKind::NotFound.into())
            .and_then(|folder| write_to(folder, &kept));
        if let Err(error) = written {
            eprintln!("The sign-in lasts until this program stops: {error}");
        }
        if let Ok(mut last) = self.last.lock() {
            *last = Some(kept);
        }
    }
}

/// Another program never reads half of it, and nobody else any of it.
fn write_to(folder: &Path, kept: &Kept) -> io::Result<()> {
    let mut making = std::fs::DirBuilder::new();
    making.recursive(true);
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut making, 0o700);
    making.create(folder)?;
    // A draft is readable by the person alone.
    let mut draft = tempfile::NamedTempFile::new_in(folder)?;
    draft.write_all(&serde_json::to_vec(kept)?)?;
    draft.persist(folder.join("sign-in.json"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{Kept, KeyFile, is_key};
    use proptest::option::of;
    use proptest::prelude::{any, prop_assert, prop_assert_eq, proptest};

    proptest! {
        #[test]
        fn keeps_the_last_sign_in(
            keys in proptest::collection::vec("[0-9a-f]{64}", 1..4),
            renewal in of(any::<String>()),
            has_folder in any::<bool>(),
        ) {
            let folder = tempfile::tempdir()?;
            let inner = folder.path().join("studio");
            let file = KeyFile::within(has_folder.then(|| inner.clone()));
            prop_assert_eq!(file.read(), None);
            for key in keys {
                let kept = Kept { key, renewal: renewal.clone() };
                file.write(kept.clone());
                prop_assert_eq!(file.read(), Some(kept.clone()));
                // Another program sees it, and no draft stays.
                let other = KeyFile::within(Some(inner.clone()));
                prop_assert_eq!(other.read(), has_folder.then_some(kept));
                if has_folder {
                    prop_assert_eq!(std::fs::read_dir(&inner)?.count(), 1);
                }
            }
        }

        #[test]
        fn takes_only_what_accounts_gives(text in any::<String>(), key in "[0-9a-f]{64}") {
            prop_assert!(is_key(&key));
            let longer = format!("{key}{text}0");
            prop_assert!(!is_key(&longer));
            prop_assert!(!is_key(&key.replace(|_: char| true, "G")));
        }
    }
}
