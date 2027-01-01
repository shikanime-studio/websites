//! One assistant, which runs for as long as a conversation in the page.

use crate::adapters::command_for;
use crate::assistants::{assistant, environment};
use crate::children;
use crate::connection::Connection;
use crate::gate::{Gate, Passed};
use crate::home::home_of;
use crate::messages::{AcpMessage, AssistantId, ToCompanion, ToPage};
use crate::policy::Policy;
use crate::programs::find_program;
use std::io;
use std::process::Stdio;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{ChildStdin, ChildStdout};
use tokio::sync::mpsc::{UnboundedReceiver, UnboundedSender, unbounded_channel};

/// Writes one message after the other to the assistant.
async fn tell(mut stdin: ChildStdin, mut messages: UnboundedReceiver<AcpMessage>) {
    while let Some(message) = messages.recv().await {
        let Ok(mut line) = serde_json::to_vec(&message) else {
            continue;
        };
        line.push(b'\n');
        if stdin.write_all(&line).await.is_err() {
            return;
        }
    }
}

/// The next message of the assistant. What else it prints is no message.
async fn hear(stdout: &mut BufReader<ChildStdout>, line: &mut Vec<u8>) -> Option<AcpMessage> {
    loop {
        // What was read so far stays in `line` when this is given up in between.
        if stdout.read_until(b'\n', line).await.ok()? == 0 && line.is_empty() {
            return None;
        }
        let message = serde_json::from_slice(line).ok();
        line.clear();
        if message.is_some() {
            return message;
        }
    }
}

/// Keeps what the page says while its assistant is not there yet.
async fn hold(connection: &mut Connection, early: &mut Vec<ToCompanion>) {
    while let Ok(said) = connection.receive().await {
        early.push(said);
    }
}

/// Carries messages both ways, past the gate, until either side ends.
async fn carry(
    connection: &mut Connection,
    gate: &mut Gate,
    early: Vec<ToCompanion>,
    stdout: ChildStdout,
    to_agent: &UnboundedSender<AcpMessage>,
) {
    let mut stdout = BufReader::new(stdout);
    let mut line = Vec::new();
    let mut early = early.into_iter();
    loop {
        let first = early.next();
        let from_page = async {
            match first {
                Some(said) => Ok(said),
                None => connection.incoming.receive().await,
            }
        };
        let passed = tokio::select! {
            biased;
            said = from_page => match said {
                Ok(ToCompanion::Acp { message }) => gate.hear_page(&message),
                Ok(_) => Passed::Nowhere,
                Err(_) => return,
            },
            said = hear(&mut stdout, &mut line) => match said {
                Some(message) => gate.hear_agent(&message),
                None => return,
            },
        };
        let is_gone = match passed {
            Passed::ToAgent(message) => to_agent.send(message).is_err(),
            Passed::ToPage(message) => {
                let message = ToPage::Acp { message };
                connection.outgoing.send(&message).await.is_err()
            }
            Passed::Nowhere => false,
        };
        if is_gone {
            return;
        }
    }
}

pub async fn run_agent(
    connection: &mut Connection,
    id: AssistantId,
    policy: &Policy,
) -> io::Result<()> {
    let assistant = assistant(id);
    let Some(program) = find_program(assistant.program, &policy.searched) else {
        return Ok(());
    };
    // An empty one, to stand in. It goes when the assistant ends.
    let folder = tempfile::tempdir()?;
    let home = home_of(assistant.program).await?;
    let mut early = Vec::new();
    let mut command = tokio::select! {
        command = command_for(id, policy) => command?,
        () = hold(connection, &mut early) => return Ok(()),
    };
    // Nothing in this comes from the page.
    command
        .args(assistant.flags)
        .envs(environment(id, &home))
        .env(assistant.program_variable, program)
        .env("PATH", &policy.searched)
        // It is for the companion, and no business of an assistant.
        .env_remove("STUDIO_LOCAL_KEY")
        .current_dir(folder.path())
        .stdin(Stdio::piped());
    let mut child = children::start(command)?;
    let (Some(stdin), Some(stdout)) = (child.stdin(), child.stdout()) else {
        return Ok(());
    };
    let mut gate = Gate::new(assistant, folder.path().to_string_lossy().into_owned());
    let (to_agent, messages) = unbounded_channel();
    tokio::select! {
        () = tell(stdin, messages) => {}
        () = carry(connection, &mut gate, early, stdout, &to_agent) => {}
    }
    Ok(())
}
