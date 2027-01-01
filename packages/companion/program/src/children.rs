//! Programs that end together with what started them, and with all that they
//! started themselves.

use process_wrap::tokio::{ChildWrapper, CommandWrap};
use std::ffi::OsStr;
use std::io;
use std::process::Stdio;
#[cfg(unix)]
use std::time::Duration;
use tokio::process::{ChildStderr, ChildStdin, ChildStdout, Command};

/// For a program to end by itself, once it was told to.
#[cfg(unix)]
const GOODBYE: Duration = Duration::from_secs(5);

pub struct Running(Option<Box<dyn ChildWrapper>>);

/// A program, without a window of its own on Windows.
pub fn command(program: impl AsRef<OsStr>) -> Command {
    let mut command = Command::new(program);
    #[cfg(windows)]
    command.creation_flags(0x0800_0000);
    command.stdin(Stdio::null()).stdout(Stdio::piped());
    command
}

pub fn start(command: Command) -> io::Result<Running> {
    let mut wrapped = CommandWrap::from(command);
    #[cfg(unix)]
    wrapped.wrap(process_wrap::tokio::ProcessGroup::leader());
    #[cfg(windows)]
    wrapped.wrap(process_wrap::tokio::JobObject);
    wrapped.spawn().map(|child| Running(Some(child)))
}

impl Running {
    pub fn stdin(&mut self) -> Option<ChildStdin> {
        self.0.as_mut()?.stdin().take()
    }

    pub fn stdout(&mut self) -> Option<ChildStdout> {
        self.0.as_mut()?.stdout().take()
    }

    pub fn stderr(&mut self) -> Option<ChildStderr> {
        self.0.as_mut()?.stderr().take()
    }
}

impl Drop for Running {
    fn drop(&mut self) {
        let Some(mut child) = self.0.take() else {
            return;
        };
        // A camera stays locked when what speaks with it is not let finish.
        #[cfg(unix)]
        if child.signal(15).is_ok() {
            if let Ok(runtime) = tokio::runtime::Handle::try_current() {
                runtime.spawn(async move {
                    if tokio::time::timeout(GOODBYE, child.wait()).await.is_err() {
                        let _ = child.start_kill();
                        let _ = child.wait().await;
                    }
                });
            }
            return;
        }
        let _ = child.start_kill();
    }
}
