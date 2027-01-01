//! What makes each assistant speak ACP. It is written in JavaScript, and is
//! fetched from npm the first time, with the program that runs it. So nobody has
//! to install Node. Each is checked against what is written down here.

use crate::children;
use crate::home::home_of;
use crate::messages::AssistantId;
use crate::policy::Policy;
use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use flate2::read::GzDecoder;
use sha2::{Digest, Sha512};
use std::ffi::OsString;
use std::io::{self, Read};
use std::path::{Path, PathBuf};
use tokio::process::Command;
use tokio::sync::Mutex;
use ureq::tls::{RootCerts, TlsConfig};

const RUNNER_VERSION: &str = "1.5.0";
/// More than it has, so that an answer without an end is given up.
const LARGEST_RUNNER: u64 = 200 * 1024 * 1024;

/// The package with the runner for this kind of computer, and its checksum. The
/// ones for older computers are as good for newer ones.
const RUNNER: Option<(&str, &str)> = if cfg!(all(target_os = "linux", target_arch = "x86_64")) {
    Some((
        "bun-linux-x64-baseline",
        "IqKaO8sYyULHJnqfkC7fd8UxtUD92W08UjbQXDmode8b1vu3KOL0FKo3NitCi74Nua1+RESMdBBIyc1fPATCvA==",
    ))
} else if cfg!(all(target_os = "linux", target_arch = "aarch64")) {
    Some((
        "bun-linux-aarch64",
        "2wuCl4uzDRyEcce91YcO/znzgCJPHNQ4tWp8tA24hreFW0jVlOwochNZ4ikPQ7rLFuh13ZpnWj766m3JcrVYhQ==",
    ))
} else if cfg!(all(target_os = "macos", target_arch = "x86_64")) {
    Some((
        "bun-darwin-x64",
        "89GflEv5byPV6J6z+Zxu0l6HOxoNp69bY1gDezNp9Cxjb1Oy+ZHf8+9XrOfEdPxgAItKGsQBzaJTGtHdFYEJRg==",
    ))
} else if cfg!(all(target_os = "macos", target_arch = "aarch64")) {
    Some((
        "bun-darwin-aarch64",
        "4TxAYZCfVYcbjWLSCJQHnSHy6MO+XcVeyntguKYiUZfuYsQAVb3M0urLb4e6GkUosL6r3hfbZUwvjKTiG3uNNQ==",
    ))
} else if cfg!(all(target_os = "windows", target_arch = "x86_64")) {
    Some((
        "bun-windows-x64-baseline",
        "2/oaXi9osI03HetQeB3n2WyXFaU5W3sPCeMzyWZzb+mibraq69EQA2Nl/eWacA4H0dLD0VcTkaVP0ZwmSp3/mA==",
    ))
} else if cfg!(all(target_os = "windows", target_arch = "aarch64")) {
    Some((
        "bun-windows-aarch64",
        "ggpDqzEelHMQ3oEQXE+oRcOozstKZdDe9UJVZMsvCzZSIVQXSHAfv36xOZfIk9tj2y2nm0wBaiJfCQxgInEQeg==",
    ))
} else {
    None
};

const RUNNER_FILE: &str = if cfg!(windows) { "bun.exe" } else { "bun" };

/// An adapter, with the versions and checksums of all that it is made of.
struct Adapter {
    name: &'static str,
    start: &'static str,
    manifest: &'static str,
    lock: &'static str,
}

const fn adapter(id: AssistantId) -> Adapter {
    match id {
        AssistantId::Codex => Adapter {
            name: "codex",
            start: "node_modules/@agentclientprotocol/codex-acp/dist/index.js",
            manifest: include_str!("../../adapters/codex/package.json"),
            lock: include_str!("../../adapters/codex/bun.lock"),
        },
        AssistantId::Claude => Adapter {
            name: "claude",
            start: "node_modules/@agentclientprotocol/claude-agent-acp/dist/index.js",
            manifest: include_str!("../../adapters/claude/package.json"),
            lock: include_str!("../../adapters/claude/bun.lock"),
        },
    }
}

/// Two conversations that start at once fetch it only one time.
static FETCHING: Mutex<()> = Mutex::const_new(());

fn wrong(what: &'static str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, what)
}

fn is_same(bytes: &[u8], checksum: &str) -> bool {
    STANDARD.encode(Sha512::digest(bytes)) == checksum
}

/// Takes one program out of a package of npm, and puts it there as a whole.
fn unpack(package: &[u8], file: &Path) -> io::Result<()> {
    let folder = file.parent().ok_or_else(|| wrong("no folder"))?;
    let inside = Path::new("package/bin").join(file.file_name().unwrap_or_default());
    let mut archive = tar::Archive::new(GzDecoder::new(package));
    for entry in archive.entries()? {
        let mut entry = entry?;
        if entry.path()? != inside {
            continue;
        }
        let mut unfinished = tempfile::NamedTempFile::new_in(folder)?;
        io::copy(&mut entry, &mut unfinished)?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let only_own = std::fs::Permissions::from_mode(0o700);
            unfinished.as_file().set_permissions(only_own)?;
        }
        unfinished.persist(file)?;
        return Ok(());
    }
    Err(wrong("the package has no such program"))
}

fn fetch_runner(registry: &str, file: &Path) -> io::Result<()> {
    let (package, checksum) = RUNNER.ok_or(io::ErrorKind::Unsupported)?;
    let address = format!("{registry}/@oven/{package}/-/{package}-{RUNNER_VERSION}.tgz");
    // Trusts what this computer trusts, such as the proxy of a school.
    let trust = TlsConfig::builder().root_certs(RootCerts::PlatformVerifier);
    let config = ureq::Agent::config_builder().tls_config(trust.build());
    let agent = config.build().new_agent();
    let mut answer = agent.get(&address).call().map_err(io::Error::other)?;
    let mut bytes = Vec::new();
    answer
        .body_mut()
        .as_reader()
        .take(LARGEST_RUNNER)
        .read_to_end(&mut bytes)?;
    if !is_same(&bytes, checksum) {
        return Err(wrong("what came is not what was asked for"));
    }
    unpack(&bytes, file)
}

async fn runner(
    Policy {
        registry, runner, ..
    }: &Policy,
) -> io::Result<PathBuf> {
    if let Some(runner) = runner {
        return Ok(runner.clone());
    }
    let file = home_of(&format!("bun-{RUNNER_VERSION}"))
        .await?
        .join(RUNNER_FILE);
    if !file.is_file() {
        let (registry, to) = (registry.clone(), file.clone());
        tokio::task::spawn_blocking(move || fetch_runner(&registry, &to)).await??;
    }
    Ok(file)
}

/// Fetches an adapter with all that it uses, in exactly the versions written down.
async fn install(adapter: &Adapter, runner: &Path, registry: &str) -> io::Result<PathBuf> {
    let version = hex::encode(&Sha512::digest(adapter.lock)[..8]);
    let folder = home_of(&format!("adapters/{}-{version}", adapter.name)).await?;
    let (start, done) = (folder.join(adapter.start), folder.join("done"));
    if done.is_file() {
        return Ok(start);
    }
    tokio::fs::write(folder.join("package.json"), adapter.manifest).await?;
    tokio::fs::write(folder.join("bun.lock"), adapter.lock).await?;
    let mut command = Command::new(runner);
    command
        .args(["install", "--frozen-lockfile", "--ignore-scripts"])
        // The program is here already, so its copy need not be fetched.
        .args(["--omit", "optional", "--registry", registry])
        .current_dir(&folder)
        .stdout(std::process::Stdio::null())
        .kill_on_drop(true);
    if !command.status().await?.success() {
        return Err(wrong("the adapter can't be installed"));
    }
    tokio::fs::write(done, "").await?;
    Ok(start)
}

/// How to start what speaks ACP for an assistant.
pub async fn command_for(id: AssistantId, policy: &Policy) -> io::Result<Command> {
    if let Some(program) = policy.adapter(id) {
        return Ok(children::command(program));
    }
    let _turn = FETCHING.lock().await;
    let runner = runner(policy).await?;
    let start = install(&adapter(id), &runner, &policy.registry).await?;
    let mut command = children::command(OsString::from(runner));
    command.arg(start);
    Ok(command)
}

#[cfg(test)]
mod tests {
    use super::{is_same, unpack};
    use flate2::Compression;
    use flate2::write::GzEncoder;
    use proptest::collection::vec;
    use proptest::prelude::{any, prop_assert, prop_assert_eq, proptest};
    use std::io;

    fn package(path: &str, bytes: &[u8]) -> io::Result<Vec<u8>> {
        let mut archive = tar::Builder::new(GzEncoder::new(vec![], Compression::fast()));
        let mut header = tar::Header::new_gnu();
        header.set_size(bytes.len() as u64);
        header.set_cksum();
        archive.append_data(&mut header, path, bytes)?;
        archive.into_inner()?.finish()
    }

    proptest! {
        #[test]
        fn takes_out_the_program_and_nothing_else(bytes in vec(any::<u8>(), 0..2000)) {
            let folder = tempfile::tempdir()?;
            let file = folder.path().join("bun");
            unpack(&package("package/bin/bun", &bytes)?, &file)?;
            prop_assert_eq!(std::fs::read(&file)?, bytes.clone());
            let other = folder.path().join("other");
            prop_assert!(unpack(&package("package/bin/bun", &bytes)?, &other).is_err());
            prop_assert_eq!(std::fs::read_dir(folder.path())?.count(), 1);
        }

        #[test]
        fn takes_nothing_with_another_checksum(bytes in vec(any::<u8>(), 0..99)) {
            prop_assert!(!is_same(&bytes, "another"));
        }
    }
}
