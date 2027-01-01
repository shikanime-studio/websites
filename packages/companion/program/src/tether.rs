//! How cameras hand over what they take, which each maker does in its own way.
//! What is alike is PTP, which `mtp-rs` speaks.

use crate::cameras::Maker;
use crate::fujifilm::Fujifilm;
use crate::policy::CameraPolicy;
use crate::sony::Sony;
use mtp_rs::ptp::{EventContainer, ObjectInfo, PtpError, PtpSession, ResponseCode};
use tokio::time::sleep;

/// Why no photos come from a camera.
#[derive(Debug, thiserror::Error)]
pub enum Refused {
    #[error("its USB setting is for something else")]
    WrongMode,
    #[error(transparent)]
    Failed(#[from] PtpError),
}

/// Whether the camera answered, and only said no.
pub fn is_answer(error: &PtpError) -> bool {
    matches!(error, PtpError::Protocol { .. })
}

/// Whether it only wants to be asked later.
pub fn is_busy(error: &PtpError) -> bool {
    matches!(
        error,
        PtpError::Protocol {
            code: ResponseCode::DeviceBusy,
            ..
        }
    )
}

/// Asks again while the camera is busy, as it is just after it was plugged in.
pub async fn patiently<T, Asked: Future<Output = Result<T, PtpError>>>(
    policy: &CameraPolicy,
    ask: impl Fn() -> Asked,
) -> Result<T, PtpError> {
    for _ in 0..policy.tries {
        match ask().await {
            Err(error) if is_busy(&error) => sleep(policy.look).await,
            answer => return answer,
        }
    }
    Err(PtpError::Timeout)
}

/// A camera that is ready. No photo that it takes from then on is missed.
#[derive(Debug)]
pub enum Tether {
    Fujifilm(Fujifilm),
    Sony(Sony),
}

impl Tether {
    pub async fn begin(
        maker: Maker,
        session: &PtpSession,
        policy: &CameraPolicy,
    ) -> Result<Self, Refused> {
        match maker {
            Maker::Fujifilm => Fujifilm::begin(session, policy).await.map(Self::Fujifilm),
            Maker::Sony => Sony::begin(session, policy).await.map(Self::Sony),
        }
    }

    /// The next photo that can be read, if there is one.
    pub async fn next(&mut self, session: &PtpSession) -> Result<Option<ObjectInfo>, PtpError> {
        match self {
            Self::Fujifilm(camera) => camera.next(session).await,
            Self::Sony(camera) => camera.next(session).await,
        }
    }

    /// Takes note of what the camera says by itself.
    pub fn hear(&mut self, event: &EventContainer) {
        if let Self::Fujifilm(camera) = self {
            camera.hear(event);
        }
    }
}
