//! Waits for the tabs of Fade, and goes along with each until it closes.

use crate::agent::run_agent;
use crate::camera::run_camera;
use crate::connection::{Connection, Gone, open};
use crate::greeting::greet;
use crate::local_key::LocalKey;
use crate::messages::{ToCompanion, ToPage, VERSION};
use crate::policy::Policy;
use crate::programs::find_all;
use std::io;
use std::net::{Ipv4Addr, SocketAddr};
use std::sync::Arc;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::Semaphore;
use tokio::task::JoinSet;
use tokio::time::timeout;

/// Another program listens there, or this one already does.
#[derive(Debug, thiserror::Error)]
#[error("nothing can listen on port {port}: {cause}")]
pub struct NotStarted {
    port: u16,
    cause: io::Error,
}

struct Shared {
    policy: Policy,
    /// What the page knows too. It is never sent.
    key: LocalKey,
    /// Only one tab at a time has the camera.
    turn: Semaphore,
}

/// The companion, once it listens.
pub struct Companion {
    listener: TcpListener,
    shared: Arc<Shared>,
}

impl Companion {
    /// Listens, unless something else does so on its port.
    ///
    /// # Errors
    ///
    /// When the port is taken.
    pub async fn start(policy: Policy, key: LocalKey) -> Result<Self, NotStarted> {
        let port = policy.port;
        // This computer, which no other one can reach. Never another address.
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, port))
            .await
            .map_err(|cause| NotStarted { port, cause })?;
        let turn = Semaphore::new(1);
        let shared = Arc::new(Shared { policy, key, turn });
        Ok(Self { listener, shared })
    }

    /// Where it listens.
    ///
    /// # Errors
    ///
    /// When this computer does not say.
    pub fn address(&self) -> io::Result<SocketAddr> {
        self.listener.local_addr()
    }

    /// Goes along with every tab until then, and ends all that it started.
    pub async fn run(self, until: impl Future<Output = ()>) {
        let mut tabs = JoinSet::new();
        let mut until = std::pin::pin!(until);
        loop {
            tokio::select! {
                () = &mut until => return tabs.shutdown().await,
                Some(_) = tabs.join_next() => {}
                Ok((stream, _)) = self.listener.accept() => {
                    let shared = Arc::clone(&self.shared);
                    tabs.spawn(async move { attach(stream, &shared).await });
                }
            }
        }
    }
}

/// It may stay only to see what there is, start one assistant, or wait for the
/// photos of a camera. Both end with it.
async fn stay(connection: &mut Connection, shared: &Shared) -> Result<(), Gone> {
    let Shared { policy, key, turn } = shared;
    // Nobody signed in yet.
    let Some(secret) = key.kept() else {
        return Ok(());
    };
    let proof = timeout(policy.greeting, greet(connection, VERSION, &secret)).await;
    let Some(proof) = proof.map_err(|_| Gone)?? else {
        key.refuse(secret).await;
        return Ok(());
    };
    let assistants = find_all(&policy.searched);
    connection
        .send(&ToPage::Welcome { proof, assistants })
        .await?;
    match connection.receive().await? {
        ToCompanion::Start { assistant } => {
            if let Err(error) = run_agent(connection, assistant, policy).await {
                eprintln!("The assistant can't be started: {error}");
            }
        }
        ToCompanion::Shoot => {
            if let Err(error @ crate::camera::Ended::Failed(_)) =
                run_camera(connection, policy, turn).await
            {
                eprintln!("The camera can't be used: {error}");
            }
        }
        _ => {}
    }
    Ok(())
}

async fn attach(stream: TcpStream, shared: &Shared) {
    let Policy {
        greeting,
        message,
        site,
        ..
    } = &shared.policy;
    // Fade only.
    let opening = open(stream, *message, |origin| (origin == site).then_some(()));
    let Ok(Some((mut connection, ()))) = timeout(*greeting, opening).await else {
        return;
    };
    // A tab that closes is no error, and there is nobody else to tell.
    let _ = stay(&mut connection, shared).await;
    connection.close().await;
}
