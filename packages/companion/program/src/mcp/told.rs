//! The apps and their tools, which `packages/mcp` describes. `src/told.spec.ts`
//! writes `told.json`.

use crate::policy::ToolPolicy;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

const LONGEST_NAME: usize = 100;

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Tool {
    pub name: String,
    pub title: String,
    pub description: String,
    /// Whether it changes something. The app refuses it until it may.
    pub edits: bool,
    pub input_schema: Map<String, Value>,
}

impl Tool {
    /// Whether an assistant can read it. This counts for what a tab adds.
    pub fn is_readable(&self) -> bool {
        let is_letter = |letter: char| letter.is_ascii_alphanumeric() || "_-".contains(letter);
        let is_name = (1..=LONGEST_NAME).contains(&self.name.len());
        let is_object = self.input_schema.get("type") == Some(&Value::from("object"));
        is_name && is_object && self.name.chars().all(is_letter)
    }
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct App {
    pub name: String,
    pub title: String,
    pub site: String,
    development_site: String,
    /// The page with its settings.
    pub settings: String,
    pub tools: Vec<Tool>,
}

#[derive(Clone, Debug, Deserialize)]
pub struct Told {
    /// Goes up when an older page or program would not understand.
    pub version: u32,
    /// What an assistant should know before it starts.
    pub instructions: String,
    pub apps: Vec<App>,
}

impl Told {
    /// With the apps where they are, or where they are while they are worked on.
    pub fn read(policy: &ToolPolicy) -> serde_json::Result<Self> {
        let mut told: Self = serde_json::from_str(include_str!("told.json"))?;
        for app in &mut told.apps {
            if policy.is_development {
                app.site.clone_from(&app.development_site);
            }
            if let (Some(site), "fade") = (&policy.fade, app.name.as_str()) {
                app.site.clone_from(site);
            }
        }
        Ok(told)
    }
}

#[cfg(test)]
mod tests {
    use super::{Told, Tool};
    use crate::policy::ToolPolicy;
    use proptest::prelude::{any, prop_assert, prop_assert_eq, proptest};
    use serde_json::{Map, Value};
    use std::time::Duration;

    #[test]
    fn has_only_tools_that_can_be_read() -> serde_json::Result<()> {
        for is_development in [false, true] {
            let told = Told::read(&ToolPolicy {
                answer: Duration::ZERO,
                margin: Duration::ZERO,
                is_development,
                fade: None,
            })?;
            assert!(!told.apps.is_empty());
            for app in told.apps {
                assert_eq!(app.site.contains("localhost"), is_development);
                assert!(app.tools.iter().all(Tool::is_readable));
            }
        }
        Ok(())
    }

    proptest! {
        #[test]
        fn leaves_out_a_name_that_assistants_refuse(
            name in "[a-zA-Z0-9_-]{1,100}",
            wrong in "[^a-zA-Z0-9_-]",
            kind in any::<String>(),
        ) {
            let tool = |name: &str, kind: &str| Tool {
                name: name.to_owned(),
                title: String::new(),
                description: String::new(),
                edits: false,
                input_schema: Map::from_iter([("type".to_owned(), Value::from(kind))]),
            };
            prop_assert!(tool(&name, "object").is_readable());
            prop_assert!(!tool("", "object").is_readable());
            let wrong = format!("{name}{wrong}");
            prop_assert!(!tool(&wrong, "object").is_readable());
            prop_assert!(!tool(&name.repeat(101), "object").is_readable());
            prop_assert_eq!(tool(&name, &kind).is_readable(), kind == "object");
        }
    }
}
