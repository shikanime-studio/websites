//! Fujifilm's cameras while "USB tether shooting" is on. They list each photo as
//! a file, and seldom say that there is a new one. So the list is read again and
//! again, and what is new in it was just taken.

use crate::policy::CameraPolicy;
use crate::tether::{Refused, is_answer, patiently};
use mtp_rs::ptp::{
    DevicePropertyCode, EventCode, EventContainer, ObjectFormatCode, ObjectHandle, ObjectInfo,
    PropertyValue, PtpError, PtpSession, StorageId,
};
use std::collections::HashSet;

/// How the camera is. Only one that a computer controls has it.
const STATE: DevicePropertyCode = DevicePropertyCode::Unknown(0xD212);
/// Who releases the shutter.
const PRIORITY: DevicePropertyCode = DevicePropertyCode::Unknown(0xD207);
const BY_HAND: PropertyValue = PropertyValue::Uint16(1);

#[derive(Debug, Default)]
pub struct Fujifilm {
    /// What was on it before, or came from it already.
    known: HashSet<ObjectHandle>,
}

async fn list(session: &PtpSession) -> Result<Vec<ObjectHandle>, PtpError> {
    session.get_object_handles(StorageId::ALL, None, None).await
}

impl Fujifilm {
    pub async fn begin(session: &PtpSession, policy: &CameraPolicy) -> Result<Self, Refused> {
        match patiently(policy, || session.get_device_prop_value(STATE)).await {
            Err(error) if is_answer(&error) => return Err(Refused::WrongMode),
            state => state?,
        };
        let give = || session.set_device_prop_value_typed(PRIORITY, &BY_HAND);
        match patiently(policy, give).await {
            // Older ones only know this way, and have nothing to set.
            Err(error) if is_answer(&error) => {}
            given => given?,
        }
        let known = match patiently(policy, || list(session)).await {
            // One with nothing on it may refuse to tell.
            Err(error) if is_answer(&error) => HashSet::new(),
            listed => listed?.into_iter().collect(),
        };
        Ok(Self { known })
    }

    /// The next photo that is there and was not handed out yet.
    pub async fn next(&mut self, session: &PtpSession) -> Result<Option<ObjectInfo>, PtpError> {
        let listed = match list(session).await {
            Err(error) if is_answer(&error) => return Ok(None),
            listed => listed?,
        };
        for handle in listed {
            if self.known.contains(&handle) {
                continue;
            }
            let mut info = match session.get_object_info(handle).await {
                // Still being written, or just deleted.
                Err(error) if is_answer(&error) => continue,
                info => info?,
            };
            self.known.insert(handle);
            info.handle = handle;
            if info.format != ObjectFormatCode::Association {
                return Ok(Some(info));
            }
        }
        Ok(None)
    }

    /// Takes note of what the camera says by itself. Another photo can get the
    /// place of one that was deleted.
    pub fn hear(&mut self, event: &EventContainer) {
        if event.code == EventCode::ObjectRemoved {
            self.known.remove(&ObjectHandle(event.params[0]));
        }
    }
}
