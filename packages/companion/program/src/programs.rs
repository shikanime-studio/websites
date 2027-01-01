//! What is installed on this computer.

use crate::assistants::assistant;
use crate::messages::{AssistantId, Found, FoundState};
use std::path::PathBuf;

/// What a program may end with: what Windows says, or nothing.
fn ends() -> Vec<String> {
    let said = std::env::var("PATHEXT").unwrap_or_default();
    let named = said.split(';').filter(|end| !end.is_empty());
    named
        .map(str::to_owned)
        .chain(std::iter::once(String::new()))
        .collect()
}

/// Where a program is, when it is installed in one of the folders.
pub fn find_program(name: &str, searched: &str) -> Option<PathBuf> {
    let ends = ends();
    std::env::split_paths(searched)
        .filter(|folder| !folder.as_os_str().is_empty())
        .flat_map(|folder| {
            ends.iter()
                .map(move |end| folder.join(format!("{name}{end}")))
        })
        .find(|file| file.is_file())
}

/// All assistants, each with whether it is here.
pub fn find_all(searched: &str) -> Vec<Found> {
    AssistantId::ALL
        .into_iter()
        .map(|id| {
            let program = find_program(assistant(id).program, searched);
            let state = program.map_or(FoundState::Missing, |_| FoundState::Ready);
            Found { id, state }
        })
        .collect()
}
