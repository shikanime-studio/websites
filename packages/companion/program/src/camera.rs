//! Hands the photos of a camera on a cable to a page, as they are taken. Each
//! stays in a folder of the companion until the page says that it has it. So
//! none is lost when a tab closes, and the next one gets those that are left.

use crate::cameras::{
    Camera, cameras_in, choose_camera, is_photo, is_waiting, lasting_name, saved_in, state_of,
    wait_for,
};
use crate::children;
use crate::connection::{Connection, Gone, Incoming, Outgoing};
use crate::home::home_of;
use crate::messages::{Bytes, CameraState, ToCompanion, ToPage};
use crate::policy::{CameraPolicy, Policy};
use crate::programs::find_program;
use std::path::{Path, PathBuf};
use std::time::SystemTime;
use time::OffsetDateTime;
use tokio::io::{AsyncBufReadExt, AsyncRead, AsyncReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::mpsc::{UnboundedReceiver, UnboundedSender, unbounded_channel};
use tokio::sync::{Mutex, Semaphore};
use tokio::time::{sleep, timeout};

/// What ends a page's turn: it is gone, or this computer fails at something.
#[derive(Debug, thiserror::Error)]
pub enum Ended {
    #[error(transparent)]
    Gone(#[from] Gone),
    #[error(transparent)]
    Failed(#[from] std::io::Error),
}

/// The page, as all that goes on at once speaks to it.
struct Page<'a> {
    outgoing: Mutex<&'a mut Outgoing>,
    /// What it was last told, as it is told only what is new.
    told: Mutex<Option<CameraState>>,
}

impl Page<'_> {
    async fn send(&self, message: &ToPage) -> Result<(), Gone> {
        self.outgoing.lock().await.send(message).await
    }

    async fn tell(&self, state: CameraState) -> Result<(), Gone> {
        let mut told = self.told.lock().await;
        if told.as_ref() == Some(&state) {
            return Ok(());
        }
        *told = Some(state.clone());
        self.send(&ToPage::Camera { state }).await
    }
}

struct Session<'a> {
    page: Page<'a>,
    program: PathBuf,
    searched: &'a str,
    /// Where photos wait, each run of the program in a folder of its own.
    home: PathBuf,
    policy: &'a CameraPolicy,
}

impl Session<'_> {
    fn command(&self) -> Command {
        let mut command = children::command(&self.program);
        // In English, whatever this computer speaks: its words are read.
        command
            .env("LC_ALL", "C")
            .env("PATH", self.searched)
            .kill_on_drop(true);
        command
    }

    async fn find_camera(&self) -> std::io::Result<Option<Camera>> {
        let said = self.command().arg("--auto-detect").output().await?;
        let cameras = cameras_in(&String::from_utf8_lossy(&said.stdout));
        Ok(choose_camera(&cameras).cloned())
    }

    /// Looks for a camera, again and again, and stays with the one that it finds.
    async fn watch(&self, waiting: &UnboundedSender<PathBuf>) -> Result<(), Ended> {
        loop {
            let camera = self.find_camera().await?;
            let state = state_of(camera.as_ref());
            match camera {
                Some(camera) if matches!(state, CameraState::Ready { .. }) => {
                    self.stay_with(&camera, state, waiting).await?;
                }
                _ => self.page.tell(state).await?,
            }
            sleep(self.policy.round).await;
        }
    }

    /// Stays with one camera until it is gone, or someone else has it.
    async fn stay_with(
        &self,
        camera: &Camera,
        ready: CameraState,
        waiting: &UnboundedSender<PathBuf>,
    ) -> Result<(), Ended> {
        let folder = self.home.join(new_id()?);
        tokio::fs::create_dir(&folder).await?;
        free_camera().await;
        let mut command = self.command();
        command
            .args(wait_for(camera))
            .current_dir(&folder)
            .stderr(std::process::Stdio::piped());
        let mut child = children::start(command)?;
        let (say, said) = unbounded_channel();
        let reading = read_both(child.stdout(), child.stderr(), say);
        let hearing = self.hear(said, &folder, ready, waiting);
        let ((), after) = tokio::try_join!(reading, hearing)?;
        drop(child);
        photos_in(&folder).await;
        Ok(self.page.tell(after).await?)
    }

    /// Follows what gPhoto2 says until it ends, and returns how it is then: a
    /// camera that never opened is taken, and one that was pulled out is looked for.
    async fn hear(
        &self,
        mut said: UnboundedReceiver<String>,
        folder: &Path,
        ready: CameraState,
        waiting: &UnboundedSender<PathBuf>,
    ) -> Result<CameraState, Ended> {
        let mut after = CameraState::Busy;
        while let Some(line) = said.recv().await {
            let name = saved_in(&line);
            if name.is_some() || is_waiting(&line) {
                after = CameraState::Searching;
                self.page.tell(ready.clone()).await?;
            }
            if let Some(name) = name {
                self.collect(folder.join(name), waiting).await;
            }
        }
        Ok(after)
    }

    /// Puts a file in line. It gets its name a moment after the program said so.
    async fn collect(&self, file: PathBuf, waiting: &UnboundedSender<PathBuf>) {
        let named = async {
            while tokio::fs::metadata(&file).await.is_err() {
                sleep(self.policy.look).await;
            }
        };
        if timeout(self.policy.named, named).await.is_ok() {
            let _ = waiting.send(file);
        }
    }

    /// Sends one photo, and deletes the copy here once the page has it.
    async fn hand_on(
        &self,
        path: &Path,
        kept: &mut UnboundedReceiver<String>,
    ) -> Result<(), Ended> {
        let id = new_id()?;
        let mut file = tokio::fs::File::open(path).await?;
        let about = file.metadata().await?;
        let saved_at = about.modified().unwrap_or_else(|_| SystemTime::now());
        let name = path.file_name().unwrap_or_default().to_string_lossy();
        self.page
            .send(&ToPage::Shot {
                id: id.clone(),
                name: lasting_name(&name, OffsetDateTime::from(saved_at)),
                size: about.len(),
            })
            .await?;
        loop {
            let mut part = Vec::with_capacity(self.policy.part);
            let most = self.policy.part as u64;
            if (&mut file).take(most).read_to_end(&mut part).await? == 0 {
                break;
            }
            let bytes = Bytes(part);
            self.page.send(&ToPage::Part { bytes }).await?;
        }
        while kept.recv().await.ok_or(Gone)? != id {}
        drop(file);
        tokio::fs::remove_file(path).await?;
        Ok(())
    }

    async fn hand_on_all(
        &self,
        mut waiting: UnboundedReceiver<PathBuf>,
        mut kept: UnboundedReceiver<String>,
    ) -> Result<(), Ended> {
        while let Some(path) = waiting.recv().await {
            self.hand_on(&path, &mut kept).await?;
        }
        Ok(())
    }
}

/// Passes on each line, whatever bytes are in it, until there are no more.
async fn read(output: Option<impl AsyncRead + Unpin>, say: &UnboundedSender<String>) {
    let Some(output) = output else { return };
    let mut lines = BufReader::new(output).split(b'\n');
    while let Ok(Some(line)) = lines.next_segment().await {
        let line = String::from_utf8_lossy(&line);
        let _ = say.send(line.trim_end_matches('\r').to_owned());
    }
}

/// Reads both at once, as a program stands still when nobody reads one.
async fn read_both(
    stdout: Option<impl AsyncRead + Unpin>,
    stderr: Option<impl AsyncRead + Unpin>,
    say: UnboundedSender<String>,
) -> Result<(), Ended> {
    tokio::join!(read(stdout, &say), read(stderr, &say));
    Ok(())
}

fn new_id() -> std::io::Result<String> {
    let mut bytes = [0; 16];
    getrandom::fill(&mut bytes).map_err(std::io::Error::other)?;
    Ok(hex::encode(bytes))
}

/// A Mac gives every camera to a program of its own, which starts again by
/// itself. While it has the camera, nobody else gets it.
async fn free_camera() {
    if cfg!(target_os = "macos") {
        let _ = children::command("killall")
            .args(["-9", "ptpcamerad"])
            .output()
            .await;
    }
}

/// The photos in a folder, which is deleted when it has none.
async fn photos_in(folder: &Path) -> Vec<PathBuf> {
    let mut photos = Vec::new();
    // What is no folder has no photos in it either.
    let Ok(mut inside) = tokio::fs::read_dir(folder).await else {
        return photos;
    };
    while let Ok(Some(file)) = inside.next_entry().await {
        if is_photo(&file.file_name().to_string_lossy()) {
            photos.push(file.path());
        }
    }
    if photos.is_empty() {
        let _ = tokio::fs::remove_dir_all(folder).await;
    }
    photos.sort();
    photos
}

/// Photos of an earlier time that no page took.
async fn left_over(home: &Path) -> std::io::Result<Vec<PathBuf>> {
    let mut folders = tokio::fs::read_dir(home).await?;
    let mut left = Vec::new();
    while let Some(folder) = folders.next_entry().await? {
        left.extend(photos_in(&folder.path()).await);
    }
    Ok(left)
}

/// Hears what the page has for good, until it is gone.
async fn listen(incoming: &mut Incoming, kept: &UnboundedSender<String>) -> Result<(), Ended> {
    loop {
        if let ToCompanion::Kept { id } = incoming.receive().await? {
            let _ = kept.send(id);
        }
    }
}

async fn serve(connection: &mut Connection, policy: &Policy) -> Result<(), Ended> {
    let page = Page {
        outgoing: Mutex::new(&mut connection.outgoing),
        told: Mutex::new(None),
    };
    let (keep, kept) = unbounded_channel();
    let Some(program) = find_program(&policy.camera.program, &policy.searched) else {
        page.tell(CameraState::Missing).await?;
        return listen(&mut connection.incoming, &keep).await;
    };
    let home = home_of("photos").await?;
    let (wait, waiting) = unbounded_channel();
    for photo in left_over(&home).await? {
        let _ = wait.send(photo);
    }
    let session = Session {
        page,
        program,
        home,
        searched: &policy.searched,
        policy: &policy.camera,
    };
    tokio::select! {
        ended = session.watch(&wait) => ended,
        ended = session.hand_on_all(waiting, kept) => ended,
        ended = listen(&mut connection.incoming, &keep) => ended,
    }
}

/// Waits for photos until the page is gone. Another page has to wait for that.
pub async fn run_camera(
    connection: &mut Connection,
    policy: &Policy,
    turn: &Semaphore,
) -> Result<(), Ended> {
    if let Ok(_turn) = turn.try_acquire() {
        return serve(connection, policy).await;
    }
    let state = CameraState::Busy;
    connection.send(&ToPage::Camera { state }).await?;
    let (ignored, _) = unbounded_channel();
    let _turn = tokio::select! {
        turn = turn.acquire() => turn.map_err(|_| Gone)?,
        ended = listen(&mut connection.incoming, &ignored) => return ended,
    };
    serve(connection, policy).await
}
