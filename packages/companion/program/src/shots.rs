//! Photos that wait on this computer until a page has them for good. Each is in
//! a folder of its own, as two cameras can use the same name.

use mtp_rs::ptp::{ObjectFormatCode, ObjectInfo, PtpError, PtpSession};
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::SystemTime;
use time::OffsetDateTime;
use tokio::io::AsyncWriteExt;

/// A file that still comes from the camera. None of a camera begins like this.
const UNFINISHED: &str = ".unfinished";
const SONY_RAW: ObjectFormatCode = ObjectFormatCode::Unknown(0xB101);

/// Why a photo is not on this computer.
#[derive(Debug, thiserror::Error)]
pub enum NotSaved {
    #[error(transparent)]
    Camera(#[from] PtpError),
    #[error(transparent)]
    Computer(#[from] io::Error),
}

pub fn new_id() -> io::Result<String> {
    let mut bytes = [0; 16];
    getrandom::fill(&mut bytes).map_err(io::Error::other)?;
    Ok(hex::encode(bytes))
}

/// Whether a file can have this name, and stays in its folder with it.
fn is_name(name: &str) -> bool {
    !name.is_empty() && !name.starts_with('.') && !name.contains(['/', '\\', ':', '\0'])
}

/// The name that the camera gave, or else one after the time.
fn name_of(given: &str, format: ObjectFormatCode, now: OffsetDateTime) -> String {
    if is_name(given) {
        return given.to_owned();
    }
    let ending = if format == SONY_RAW { "ARW" } else { "JPG" };
    let (date, time) = (now.date(), now.time());
    format!(
        "{:04}{:02}{:02}-{:02}{:02}{:02}-{:03}.{ending}",
        date.year(),
        u8::from(date.month()),
        date.day(),
        time.hour(),
        time.minute(),
        time.second(),
        time.millisecond(),
    )
}

async fn write(session: &Arc<PtpSession>, photo: &ObjectInfo, path: &Path) -> Result<(), NotSaved> {
    let mut file = tokio::fs::File::create_new(path).await?;
    let mut coming = session.get_object_stream(photo.handle).await?;
    while let Some(part) = coming.next_chunk().await {
        file.write_all(&part?).await?;
    }
    file.flush().await?;
    Ok(())
}

/// Copies a photo from the camera, which keeps its own.
pub async fn save(
    session: &Arc<PtpSession>,
    photo: &ObjectInfo,
    home: &Path,
) -> Result<PathBuf, NotSaved> {
    let folder = home.join(new_id()?);
    tokio::fs::create_dir(&folder).await?;
    let unfinished = folder.join(UNFINISHED);
    write(session, photo, &unfinished).await?;
    let now = OffsetDateTime::now_utc();
    let whole = folder.join(name_of(&photo.filename, photo.format, now));
    tokio::fs::rename(unfinished, &whole).await?;
    Ok(whole)
}

/// Deletes the copy of this computer.
pub async fn forget(photo: &Path) -> io::Result<()> {
    tokio::fs::remove_file(photo).await?;
    if let Some(folder) = photo.parent() {
        let _ = tokio::fs::remove_dir(folder).await;
    }
    Ok(())
}

async fn saved_at(path: &Path) -> SystemTime {
    let about = tokio::fs::metadata(path).await;
    about
        .and_then(|about| about.modified())
        .unwrap_or(SystemTime::UNIX_EPOCH)
}

/// The photos in a folder, which is deleted when it has none.
async fn photos_in(folder: &Path) -> Vec<(SystemTime, PathBuf)> {
    let mut photos = Vec::new();
    // What is no folder has no photos in it either.
    let Ok(mut inside) = tokio::fs::read_dir(folder).await else {
        return photos;
    };
    while let Ok(Some(file)) = inside.next_entry().await {
        if is_name(&file.file_name().to_string_lossy()) {
            photos.push((saved_at(&file.path()).await, file.path()));
        }
    }
    if photos.is_empty() {
        let _ = tokio::fs::remove_dir_all(folder).await;
    }
    photos
}

/// Photos of an earlier time that no page took, the oldest first.
pub async fn left_over(home: &Path) -> io::Result<Vec<PathBuf>> {
    let mut folders = tokio::fs::read_dir(home).await?;
    let mut left = Vec::new();
    while let Some(folder) = folders.next_entry().await? {
        left.extend(photos_in(&folder.path()).await);
    }
    left.sort();
    Ok(left.into_iter().map(|(_, photo)| photo).collect())
}

#[cfg(test)]
mod tests {
    use super::{SONY_RAW, is_name, name_of};
    use mtp_rs::ptp::ObjectFormatCode;
    use proptest::prelude::{
        any, prop_assert, prop_assert_eq, prop_assert_ne, prop_assume, proptest,
    };
    use std::path::Path;
    use time::{Duration, OffsetDateTime};

    fn at(millis: u32) -> OffsetDateTime {
        OffsetDateTime::UNIX_EPOCH + Duration::milliseconds(millis.into())
    }

    proptest! {
        #[test]
        fn stays_as_the_camera_has_it(name in r"(DSCF|DSC0)[0-9]{4}\.(JPG|RAF|ARW)", when: u32) {
            prop_assert_eq!(name_of(&name, SONY_RAW, at(when)), name);
        }

        #[test]
        fn is_a_file_in_its_folder_whatever_the_camera_says(given in any::<String>(), when: u32) {
            let name = name_of(&given, ObjectFormatCode::Jpeg, at(when));
            prop_assert!(is_name(&name));
            let path = Path::new("home").join(&name);
            prop_assert_eq!(path.parent(), Some(Path::new("home")));
        }

        #[test]
        fn differs_from_one_moment_to_the_next(one: u32, other: u32) {
            prop_assume!(one != other);
            let name = |when| name_of("", SONY_RAW, at(when));
            prop_assert_ne!(name(one), name(other));
            prop_assert!(is_name(&name(one)));
        }
    }
}
