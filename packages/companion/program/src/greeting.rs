//! Both sides prove that they know the secret, and neither says it. So a program
//! that took the port learns nothing, and neither does a page that only found it.

use crate::connection::{Connection, Gone};
use hmac::{Hmac, Mac};
use serde::{Deserialize, Serialize};
use sha2::Sha256;

#[derive(Clone, Copy)]
enum Side {
    Bridge,
    Page,
}

struct Nonces {
    bridge: String,
    page: String,
}

/// What only a side that knows the secret can say, before it is written down.
fn seal(secret: &str, side: Side, nonces: &Nonces) -> Option<Hmac<Sha256>> {
    let side = match side {
        Side::Bridge => "bridge",
        Side::Page => "page",
    };
    let said = serde_json::to_vec(&[side, &nonces.bridge, &nonces.page]).ok()?;
    let mut seal = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).ok()?;
    seal.update(&said);
    Some(seal)
}

fn is_proven(secret: &str, side: Side, nonces: &Nonces, proof: &str) -> bool {
    let Ok(proof) = hex::decode(proof) else {
        return false;
    };
    // Takes as long for every wrong proof.
    seal(secret, side, nonces).is_some_and(|seal| seal.verify_slice(&proof).is_ok())
}

/// Something new to prove the secret with, so that no proof works twice.
fn make_nonce() -> Option<String> {
    let mut bytes = [0; 16];
    getrandom::fill(&mut bytes).ok()?;
    Some(hex::encode(bytes))
}

/// What a program says to every kind of page before it knows it.
#[derive(Serialize)]
#[serde(tag = "_tag", rename_all = "camelCase")]
enum ToStranger {
    Hello { version: u32, nonce: String },
    Refused,
}

#[derive(Deserialize)]
#[serde(tag = "_tag", rename_all = "camelCase")]
enum OfStranger {
    Prove {
        nonce: String,
        proof: String,
    },
    #[serde(other)]
    Else,
}

/// How this program proves itself to a page that knows the secret, which is the
/// first thing that the page hears of it. Nothing for a page that doesn't know.
pub async fn greet(
    connection: &mut Connection,
    version: u32,
    secret: &str,
) -> Result<Option<String>, Gone> {
    let bridge = make_nonce().ok_or(Gone)?;
    let nonce = bridge.clone();
    connection
        .send(&ToStranger::Hello { version, nonce })
        .await?;
    let OfStranger::Prove { nonce: page, proof } = connection.receive().await? else {
        return Ok(None);
    };
    let nonces = Nonces { bridge, page };
    if !is_proven(secret, Side::Page, &nonces, &proof) {
        connection.send(&ToStranger::Refused).await?;
        return Ok(None);
    }
    let seal = seal(secret, Side::Bridge, &nonces).ok_or(Gone)?;
    Ok(Some(hex::encode(seal.finalize().into_bytes())))
}

#[cfg(test)]
mod tests {
    use super::{Nonces, Side, is_proven, seal};
    use hmac::Mac;
    use proptest::prelude::{any, prop_assert, prop_assert_eq, proptest};

    fn prove(secret: &str, side: Side, nonces: &Nonces) -> Option<String> {
        seal(secret, side, nonces).map(|seal| hex::encode(seal.finalize().into_bytes()))
    }

    proptest! {
        #[test]
        fn only_who_knows_the_secret_can_prove_it(
            secret in any::<String>(),
            other in any::<String>(),
            bridge in any::<String>(),
            page in any::<String>(),
        ) {
            let nonces = Nonces { bridge, page };
            let proof = prove(&secret, Side::Page, &nonces).unwrap_or_default();
            prop_assert!(is_proven(&secret, Side::Page, &nonces, &proof));
            prop_assert!(!is_proven(&secret, Side::Bridge, &nonces, &proof));
            // HMAC fills a short key up with zeros, so those count for nothing.
            let trim = |key: &str| key.trim_end_matches('\0').to_owned();
            prop_assert_eq!(
                is_proven(&other, Side::Page, &nonces, &proof),
                trim(&other) == trim(&secret)
            );
        }
    }
}
