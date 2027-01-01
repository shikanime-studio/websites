//! Both sides prove that they know the secret, and neither says it. So a program
//! that took the port learns nothing, and neither does a page that only found it.

use crate::connection::{Connection, Gone};
use crate::messages::{Found, ToCompanion, ToPage, VERSION};
use hmac::{Hmac, Mac};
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

/// Whether the page knows the secret. It hears what assistants there are only then.
pub async fn welcome(
    connection: &mut Connection,
    secret: &str,
    assistants: Vec<Found>,
) -> Result<bool, Gone> {
    let bridge = make_nonce().ok_or(Gone)?;
    connection
        .send(&ToPage::Hello {
            version: VERSION,
            nonce: bridge.clone(),
        })
        .await?;
    let ToCompanion::Prove { nonce, proof } = connection.receive().await? else {
        return Ok(false);
    };
    let nonces = Nonces {
        bridge,
        page: nonce,
    };
    if !is_proven(secret, Side::Page, &nonces, &proof) {
        connection.send(&ToPage::Refused).await?;
        return Ok(false);
    }
    let seal = seal(secret, Side::Bridge, &nonces).ok_or(Gone)?;
    let proof = hex::encode(seal.finalize().into_bytes());
    connection
        .send(&ToPage::Welcome { proof, assistants })
        .await?;
    Ok(true)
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
