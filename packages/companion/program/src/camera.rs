//! Hands the photos of all cameras on a cable to a page, as they are taken. Each
//! stays in a folder of the companion until the page says that it has it. So
//! none is lost when a tab closes, and the next one gets those that are left.

use crate::cameras::{Camera, Cameras};
use crate::connection::{Connection, Gone, Incoming, Outgoing};
use crate::home::home_of;
use crate::messages::{Bytes, CameraState, PluggedState, ToCompanion, ToPage};
use crate::policy::{CameraPolicy, Policy};
use crate::shots::{NotSaved, forget, left_over, new_id, save};
use crate::tether::{Refused, Tether};
use crate::usb::{find_cameras, open_camera};
use futures_util::StreamExt;
use futures_util::stream::FuturesUnordered;
use mtp_rs::ptp::{ObjectInfo, PtpError, PtpSession};
use std::collections::BTreeMap;
use std::convert::Infallible;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tokio::io::AsyncReadExt;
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

/// What ends the time with one camera.
#[derive(Debug, thiserror::Error)]
enum Left {
    #[error(transparent)]
    Ended(#[from] Ended),
    #[error(transparent)]
    Camera(#[from] Refused),
}

impl From<Gone> for Left {
    fn from(gone: Gone) -> Self {
        Self::Ended(gone.into())
    }
}

impl From<PtpError> for Left {
    fn from(error: PtpError) -> Self {
        Self::Camera(error.into())
    }
}

impl From<NotSaved> for Left {
    fn from(error: NotSaved) -> Self {
        match error {
            NotSaved::Camera(error) => error.into(),
            NotSaved::Computer(error) => Self::Ended(error.into()),
        }
    }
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
    cameras: Mutex<Cameras>,
    /// The cameras that are open, by their port. They are told when it is over.
    open: Mutex<BTreeMap<String, Arc<PtpSession>>>,
    /// Where photos wait.
    home: PathBuf,
    policy: &'a CameraPolicy,
}

impl Session<'_> {
    /// Changes what is known of the cameras, and tells the page how it is then.
    async fn note<T>(&self, change: impl FnOnce(&mut Cameras) -> T) -> Result<T, Gone> {
        let mut cameras = self.cameras.lock().await;
        let result = change(&mut cameras);
        if let Some(state) = cameras.state() {
            self.page.tell(state).await?;
        }
        Ok(result)
    }

    /// Looks for cameras, again and again, and passes on each new one.
    async fn look(&self, find: UnboundedSender<Camera>) -> Result<(), Ended> {
        let mut is_told = false;
        loop {
            // None can be there on a computer that has no USB at all.
            let plugged_in = find_cameras(self.policy).await.unwrap_or_else(|error| {
                if !is_told {
                    eprintln!("No camera can be found: {error}");
                }
                is_told = true;
                Vec::new()
            });
            for camera in self.note(|cameras| cameras.see(plugged_in)).await? {
                let _ = find.send(camera);
            }
            sleep(self.policy.round).await;
        }
    }

    /// Stays with all cameras that are found, each by itself.
    async fn watch(&self, waiting: &UnboundedSender<PathBuf>) -> Result<(), Ended> {
        let (find, mut found) = unbounded_channel();
        let staying = async {
            let mut held = FuturesUnordered::new();
            loop {
                tokio::select! {
                    Some(camera) = found.recv() => held.push(self.stay_with(camera, waiting)),
                    Some(ended) = held.next() => ended?,
                    else => return Ok(()),
                }
            }
        };
        tokio::try_join!(self.look(find), staying).map(|_| ())
    }

    /// Stays with one camera until it is gone, or someone else has it.
    async fn stay_with(
        &self,
        camera: Camera,
        waiting: &UnboundedSender<PathBuf>,
    ) -> Result<(), Ended> {
        let state = match self.hold(&camera, waiting).await {
            Err(Left::Ended(ended)) => return Err(ended),
            Err(Left::Camera(Refused::WrongMode)) => PluggedState::WrongMode,
            Err(Left::Camera(Refused::Failed(error))) => {
                // Once, and not each time that it is tried again.
                if !self.cameras.lock().await.is_busy(&camera) {
                    eprintln!("The camera at {} stopped: {error}", camera.port);
                }
                PluggedState::Busy
            }
            Ok(never) => match never {},
        };
        self.close(&camera.port).await;
        self.note(|cameras| cameras.let_go(&camera, state)).await?;
        Ok(())
    }

    /// Passes on what a camera takes, for as long as it is there.
    async fn hold(
        &self,
        camera: &Camera,
        waiting: &UnboundedSender<PathBuf>,
    ) -> Result<Infallible, Left> {
        let session = Arc::new(open_camera(camera, self.policy).await?);
        let port = camera.port.clone();
        self.open.lock().await.insert(port, Arc::clone(&session));
        let model = session.get_device_info().await?.model;
        self.cameras.lock().await.name(camera, &model);
        let mut tether = Tether::begin(camera.maker, &session, self.policy).await?;
        self.note(|cameras| cameras.open(camera)).await?;
        loop {
            while let Some(photo) = tether.next(&session).await? {
                self.collect(&session, &photo, waiting).await?;
            }
            self.rest(&session, &mut tether).await?;
        }
    }

    async fn collect(
        &self,
        session: &Arc<PtpSession>,
        photo: &ObjectInfo,
        waiting: &UnboundedSender<PathBuf>,
    ) -> Result<(), Left> {
        let _ = waiting.send(save(session, photo, &self.home).await?);
        Ok(())
    }

    /// Waits a moment, or until the camera says something.
    async fn rest(&self, session: &PtpSession, tether: &mut Tether) -> Result<(), PtpError> {
        match timeout(self.policy.look, session.poll_event()).await {
            Ok(Ok(Some(event))) => tether.hear(&event),
            Ok(Err(PtpError::Disconnected)) => return Err(PtpError::Disconnected),
            // What it says can't be read. Its photos still can.
            Ok(_) => sleep(self.policy.look).await,
            Err(_) => {}
        }
        Ok(())
    }

    /// Ends the time with a camera, so that it works by itself again.
    async fn close(&self, port: &str) {
        let session = self.open.lock().await.remove(port);
        if let Some(session) = session.and_then(Arc::into_inner) {
            let _ = timeout(self.policy.farewell, session.close()).await;
        }
    }

    async fn close_all(&self) {
        let ports: Vec<_> = self.open.lock().await.keys().cloned().collect();
        for port in ports {
            self.close(&port).await;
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
        let name = path.file_name().unwrap_or_default().to_string_lossy();
        self.page
            .send(&ToPage::Shot {
                id: id.clone(),
                name: name.into_owned(),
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
        forget(path).await?;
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
    let home = home_of("photos").await?;
    let (wait, waiting) = unbounded_channel();
    for photo in left_over(&home).await? {
        let _ = wait.send(photo);
    }
    let session = Session {
        page,
        cameras: Mutex::default(),
        open: Mutex::default(),
        home,
        policy: &policy.camera,
    };
    let ended = tokio::select! {
        ended = session.watch(&wait) => ended,
        ended = session.hand_on_all(waiting, kept) => ended,
        ended = listen(&mut connection.incoming, &keep) => ended,
    };
    session.close_all().await;
    ended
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
