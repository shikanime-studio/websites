//! Sony's cameras while "PC Remote" is on. They hold each photo ready in one
//! place, one after the other, and count how many there are.

use crate::policy::CameraPolicy;
use crate::tether::{Refused, is_answer, is_busy, patiently};
use mtp_rs::ptp::{ObjectHandle, ObjectInfo, OperationCode, PtpError, PtpSession, ResponseCode};

/// Greets the camera, in three steps.
const CONNECT: OperationCode = OperationCode::Unknown(0x9201);
/// What it can do. It has nothing to say while it is not ready.
const ABOUT: OperationCode = OperationCode::Unknown(0x9202);
/// How everything is set.
const SETTINGS: OperationCode = OperationCode::Unknown(0x9209);
/// The newest way to speak. An older camera answers with its own.
const NEWEST: u32 = 300;
/// The setting that counts the photos.
const COUNT: u16 = 0xD215;
/// Added to the count once the first is ready. To read it before that makes the
/// camera crash.
const READY: u16 = 0x8000;
/// Where that photo is.
const PLACE: ObjectHandle = ObjectHandle(0xFFFF_C001);
/// No setting has a code below this one, and no list is that long.
const FIRST_CODE: u16 = 0x0200;

const ARRAY: u16 = 0x4000;
const TEXT: u16 = 0xFFFF;

/// Reads what came from a camera, from front to back.
struct Reader<'a>(&'a [u8]);

impl<'a> Reader<'a> {
    fn bytes(&mut self, count: usize) -> Option<&'a [u8]> {
        let (taken, rest) = self.0.split_at_checked(count)?;
        self.0 = rest;
        Some(taken)
    }

    fn u8(&mut self) -> Option<u8> {
        self.bytes(1)?.first().copied()
    }

    fn u16(&mut self) -> Option<u16> {
        Some(u16::from_le_bytes(self.bytes(2)?.try_into().ok()?))
    }

    fn length(&mut self) -> Option<usize> {
        let length = u32::from_le_bytes(self.bytes(4)?.try_into().ok()?);
        usize::try_from(length).ok()
    }

    /// The bytes of one value of this kind.
    fn value(&mut self, kind: u16) -> Option<&'a [u8]> {
        if kind == TEXT {
            let length = usize::from(self.u8()?);
            return self.bytes(length * 2);
        }
        let size = match kind & !ARRAY {
            1 | 2 => 1,
            3 | 4 => 2,
            5 | 6 => 4,
            7 | 8 => 8,
            9 | 10 => 16,
            _ => return None,
        };
        let count = if kind & ARRAY == 0 { 1 } else { self.length()? };
        self.bytes(count.checked_mul(size)?)
    }

    fn values(&mut self, kind: u16, count: u16) -> Option<()> {
        (0..count).try_for_each(|_| self.value(kind).map(|_| ()))
    }

    /// Passes over the values that a setting can have.
    fn choices(&mut self, kind: u16) -> Option<()> {
        match self.u8()? {
            0 => Some(()),
            1 => self.values(kind, 3),
            2 => {
                let count = self.u16()?;
                self.values(kind, count)?;
                // Newer ones add a second list, and nothing says so.
                let next = Reader(self.0).u16();
                match next.filter(|next| *next < FIRST_CODE) {
                    Some(count) => {
                        self.u16()?;
                        self.values(kind, count)
                    }
                    None => Some(()),
                }
            }
            _ => None,
        }
    }

    /// The next setting: its code, and how it is set now.
    fn setting(&mut self) -> Option<(u16, &'a [u8])> {
        let code = self.u16()?;
        let kind = self.u16()?;
        // Whether it can be changed, and whether it can be now.
        self.bytes(2)?;
        let _usual = self.value(kind)?;
        let now = self.value(kind)?;
        self.choices(kind)?;
        Some((code, now))
    }
}

/// How many photos the camera holds, with `READY` once one can be read. Nothing
/// if it doesn't count them.
fn count_in(settings: &[u8]) -> Option<u16> {
    let mut reader = Reader(settings);
    // How many settings there are.
    reader.bytes(8)?;
    std::iter::from_fn(|| reader.setting())
        .find(|(code, _)| *code == COUNT)
        .and_then(|(_, now)| Reader(now).u16())
}

fn is_ready(count: u16) -> bool {
    count > READY
}

async fn ask(
    session: &PtpSession,
    operation: OperationCode,
    about: &[u32],
) -> Result<Vec<u8>, PtpError> {
    let (answer, data) = session.execute_with_receive(operation, about).await?;
    if answer.code == ResponseCode::Ok {
        return Ok(data);
    }
    Err(PtpError::Protocol {
        code: answer.code,
        operation,
    })
}

/// Takes the three steps. It is ready for the last once it says what it can do.
async fn greet(session: &PtpSession) -> Result<(), PtpError> {
    ask(session, CONNECT, &[1, 0, 0]).await?;
    ask(session, CONNECT, &[2, 0, 0]).await?;
    if ask(session, ABOUT, &[NEWEST]).await?.is_empty() {
        return Err(PtpError::Protocol {
            code: ResponseCode::DeviceBusy,
            operation: ABOUT,
        });
    }
    ask(session, CONNECT, &[3, 0, 0]).await.map(|_| ())
}

/// What tells one photo from the next, as all are in the same place.
type Offer = (u16, String, u64);

#[derive(Debug, Default)]
pub struct Sony {
    /// The last one. The camera may need a moment to go on to the next.
    last: Option<Offer>,
}

impl Sony {
    pub async fn begin(session: &PtpSession, policy: &CameraPolicy) -> Result<Self, Refused> {
        let about = session.get_device_info().await?;
        if !about.operations_supported.contains(&CONNECT) {
            return Err(Refused::WrongMode);
        }
        patiently(policy, || greet(session)).await?;
        // That the computer goes before the dials is left off, as people shoot
        // with the camera in their hands.
        Ok(Self::default())
    }

    /// The photo that is ready. One that looks like the one before is left for
    /// the next time: then it is another, as two can be alike in all of this.
    pub async fn next(&mut self, session: &PtpSession) -> Result<Option<ObjectInfo>, PtpError> {
        let settings = match ask(session, SETTINGS, &[]).await {
            Err(error) if is_busy(&error) => return Ok(None),
            settings => settings?,
        };
        let Some(count) = count_in(&settings).filter(|count| is_ready(*count)) else {
            self.last = None;
            return Ok(None);
        };
        let mut info = match session.get_object_info(PLACE).await {
            Err(error) if is_answer(&error) => return Ok(None),
            info => info?,
        };
        let offer = Some((count, info.filename.clone(), info.size));
        if self.last == offer {
            self.last = None;
            return Ok(None);
        }
        self.last = offer;
        info.handle = PLACE;
        Ok(Some(info))
    }
}

#[cfg(test)]
mod tests {
    use super::{ARRAY, COUNT, FIRST_CODE, TEXT, count_in};
    use proptest::collection::vec;
    use proptest::option;
    use proptest::prelude::{
        Just, Strategy, any, prop_assert, prop_assert_eq, prop_oneof, proptest,
    };

    /// A value of some kind, as it comes from a camera.
    fn value(kind: u16) -> impl Strategy<Value = Vec<u8>> + Clone {
        let size = match kind & 0xF {
            1 | 2 => 1,
            3 | 4 => 2,
            5 | 6 => 4,
            7 | 8 => 8,
            _ => 16,
        };
        let (one, most) = if kind == TEXT { (2, 9) } else { (size, 9) };
        let is_single = kind != TEXT && kind & ARRAY == 0;
        let count = if is_single { 1..2 } else { 0..most };
        vec(vec(any::<u8>(), one), count).prop_map(move |values| {
            let head = match kind {
                TEXT => vec![u8::try_from(values.len()).unwrap_or_default()],
                _ if is_single => vec![],
                _ => u32::try_from(values.len())
                    .unwrap_or_default()
                    .to_le_bytes()
                    .to_vec(),
            };
            [head, values.concat()].concat()
        })
    }

    fn list(kind: u16) -> impl Strategy<Value = Vec<u8>> {
        vec(value(kind), 0..5).prop_map(|values| {
            let count = u16::try_from(values.len()).unwrap_or_default();
            [count.to_le_bytes().to_vec(), values.concat()].concat()
        })
    }

    fn choices(kind: u16) -> impl Strategy<Value = Vec<u8>> {
        prop_oneof![
            Just(vec![0]),
            vec(value(kind), 3).prop_map(|all| [vec![1], all.concat()].concat()),
            (list(kind), option::of(list(kind))).prop_map(|(one, two)| [
                vec![2],
                one,
                two.unwrap_or_default()
            ]
            .concat()),
        ]
    }

    fn setting() -> impl Strategy<Value = Vec<u8>> {
        let kind = prop_oneof![
            1..=10_u16,
            (1..=10_u16).prop_map(|kind| kind | ARRAY),
            Just(TEXT)
        ];
        let code = (FIRST_CODE..COUNT).prop_map(u16::to_le_bytes);
        (code, kind, any::<[u8; 2]>()).prop_flat_map(|(code, kind, flags)| {
            (value(kind), value(kind), choices(kind)).prop_map(move |(usual, now, choices)| {
                [
                    &code[..],
                    &kind.to_le_bytes(),
                    &flags,
                    &usual,
                    &now,
                    &choices,
                ]
                .concat()
            })
        })
    }

    fn count(now: u16) -> Vec<u8> {
        [COUNT, 4, 0, 0, now]
            .into_iter()
            .flat_map(u16::to_le_bytes)
            .chain([0])
            .collect()
    }

    proptest! {
        #[test]
        fn finds_the_count_behind_whatever_else_is_set(
            before in vec(setting(), 0..6),
            after in vec(setting(), 0..3),
            now: u16,
        ) {
            let head = vec![0; 8];
            let without = [head.clone(), before.concat(), after.concat()].concat();
            let with = [head, before.concat(), count(now), after.concat()].concat();
            prop_assert_eq!(count_in(&with), Some(now));
            prop_assert_eq!(count_in(&without), None);
        }

        #[test]
        fn takes_whatever_a_camera_says(said in vec(any::<u8>(), 0..200)) {
            prop_assert!(count_in(&said).is_none_or(|_| said.len() > 8));
        }
    }
}
