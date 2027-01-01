//! Finds the cameras that are plugged in, and opens them.

use crate::cameras::{Camera, Maker};
use crate::children;
use crate::policy::CameraPolicy;
use crate::stand_in::{self, StandIn};
use mtp_rs::ptp::{PtpError, PtpSession};
use mtp_rs::transport::{NusbTransport, Transport};
use nusb::{DeviceInfo, ErrorKind};
use std::io;
use std::sync::Arc;

/// What cameras say that they are: for still pictures, over PTP.
const PICTURES: (u8, u8, u8) = (6, 1, 1);

fn camera_of(device: &DeviceInfo) -> Option<Camera> {
    let is_camera = device
        .interfaces()
        .any(|one| (one.class(), one.subclass(), one.protocol()) == PICTURES);
    Some(Camera {
        maker: Maker::of(device.vendor_id()).filter(|_| is_camera)?,
        port: format!("usb:{}:{}", device.bus_id(), device.device_address()),
        product: device.product_string().map(str::to_owned),
    })
}

/// The cameras that are plugged in now.
pub async fn find_cameras(policy: &CameraPolicy) -> io::Result<Vec<Camera>> {
    if let Some(folders) = &policy.stand_ins {
        return Ok(folders
            .iter()
            .enumerate()
            .filter_map(stand_in::find)
            .collect());
    }
    if cfg!(windows) {
        // It keeps each camera for itself, so none could be opened.
        return Ok(Vec::new());
    }
    match nusb::list_devices().await {
        Ok(devices) => Ok(devices.filter_map(|device| camera_of(&device)).collect()),
        // This computer has no USB at all, as in a container.
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(Vec::new()),
        Err(error) => Err(error.into()),
    }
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

async fn open_usb(camera: &Camera, policy: &CameraPolicy) -> Result<NusbTransport, PtpError> {
    let device = nusb::list_devices()
        .await
        .map_err(io::Error::from)
        .map_err(PtpError::Io)?
        .find(|device| camera_of(device).as_ref() == Some(camera))
        .ok_or(PtpError::NoDevice)?;
    free_camera().await;
    let device = device
        .open()
        .await
        .map_err(io::Error::from)
        .map_err(PtpError::Io)?;
    NusbTransport::open_with_timeout(device, policy.answer).await
}

/// Opens a camera, which nobody else can use from then on.
pub async fn open_camera(camera: &Camera, policy: &CameraPolicy) -> Result<PtpSession, PtpError> {
    let transport: Arc<dyn Transport> = if policy.stand_ins.is_some() {
        Arc::new(StandIn::open(&camera.port).await.map_err(PtpError::Io)?)
    } else {
        Arc::new(open_usb(camera, policy).await?)
    };
    PtpSession::open(transport, 1).await
}
