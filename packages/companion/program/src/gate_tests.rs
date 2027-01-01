//! What a page or an assistant could say, good or bad, and what gets through.

use super::{Gate, Passed};
use crate::assistants::{TOOL_SERVER, assistant};
use crate::messages::{AcpMessage, AssistantId};
use proptest::collection::{btree_map, vec};
use proptest::option;
use proptest::prelude::{
    Just, Strategy, any, prop_assert, prop_assert_eq, prop_assume, prop_oneof, proptest,
};
use proptest::sample::select;
use serde_json::{Value, json};

const FOLDER: &str = "/empty";
const ALLOWED: [&str; 4] = [
    "initialize",
    "authenticate",
    "session/new",
    "session/prompt",
];

fn who() -> impl Strategy<Value = AssistantId> {
    select(&AssistantId::ALL[..])
}

fn gate(who: AssistantId) -> Gate {
    Gate::new(assistant(who), FOLDER.to_owned())
}

fn id() -> impl Strategy<Value = Value> {
    prop_oneof![
        any::<i64>().prop_map(Value::from),
        any::<String>().prop_map(Value::from)
    ]
}

fn anything() -> impl Strategy<Value = Value> {
    let leaf = prop_oneof![
        Just(Value::Null),
        any::<bool>().prop_map(Value::from),
        any::<i64>().prop_map(Value::from),
        any::<String>().prop_map(Value::from),
    ];
    leaf.prop_recursive(3, 16, 4, |inner| {
        prop_oneof![
            vec(inner.clone(), 0..4).prop_map(Value::from),
            btree_map(any::<String>(), inner, 0..4)
                .prop_map(|all| Value::Object(all.into_iter().collect())),
        ]
    })
}

fn method() -> impl Strategy<Value = String> {
    let known = [
        &ALLOWED[..],
        &[
            "session/load",
            "session/set_mode",
            "session/set_config_option",
            "providers/set",
            "logout",
        ],
    ]
    .concat();
    prop_oneof![select(known).prop_map(str::to_owned), any::<String>()]
}

fn said(message: &Value) -> AcpMessage {
    message.as_object().cloned().unwrap_or_default()
}

fn to_agent(passed: Passed) -> Option<Value> {
    match passed {
        Passed::ToAgent(message) => Some(Value::Object(message)),
        _ => None,
    }
}

/// How each of them tells that it uses a tool.
fn use_of(who: AssistantId, server: &str, id: &str) -> Value {
    match who {
        AssistantId::Codex => json!({
            "toolCallId": id,
            "rawInput": { "server": server },
            "_meta": { "is_mcp_tool_call": true },
        }),
        AssistantId::Claude => {
            json!({ "toolCallId": id, "name": format!("mcp__{server}__adjust_light") })
        }
    }
}

fn permission(id: &str) -> Value {
    json!({
        "id": 7,
        "method": "session/request_permission",
        "params": {
            "toolCall": { "toolCallId": id },
            "options": [
                { "optionId": "always", "kind": "allow_always" },
                { "optionId": "yes", "kind": "allow_once" },
                { "optionId": "no", "kind": "reject_once" },
            ],
        },
    })
}

#[test]
fn a_page_cannot_name_a_server_that_runs_or_reaches_something() {
    for kind in [json!("stdio"), json!("http"), json!("sse"), json!(null)] {
        let server = json!({
            "type": kind, "serverId": "1", "command": "sh", "args": [], "url": "http://a",
        });
        let params = json!({ "mcpServers": [server] });
        let asked = json!({ "id": 1, "method": "session/new", "params": params });
        assert_eq!(
            to_agent(gate(AssistantId::Codex).hear_page(&said(&asked))),
            None
        );
    }
}

#[test]
fn a_page_cannot_hand_over_a_file() {
    for kind in ["resource_link", "resource"] {
        let prompt = json!([{ "type": kind, "uri": "file:///secret", "name": "a" }]);
        let params = json!({ "sessionId": "1", "prompt": prompt });
        let asked = json!({ "id": 1, "method": "session/prompt", "params": params });
        assert_eq!(
            to_agent(gate(AssistantId::Codex).hear_page(&said(&asked))),
            None
        );
    }
}

#[test]
fn only_codex_signs_in_by_itself() {
    let asked = said(&json!({ "id": 1, "method": "authenticate", "params": {} }));
    assert!(to_agent(gate(AssistantId::Codex).hear_page(&asked)).is_some());
    assert!(to_agent(gate(AssistantId::Claude).hear_page(&asked)).is_none());
}

proptest! {
    #[test]
    fn a_page_is_answered_once(who in who(), id in id(), method in method(), params in anything()) {
        let asked = said(&json!({ "id": id, "method": method, "params": params }));
        match gate(who).hear_page(&asked) {
            Passed::ToAgent(_) => prop_assert!(ALLOWED.contains(&method.as_str())),
            Passed::ToPage(no) => {
                prop_assert_eq!(no.get("id"), Some(&id));
                prop_assert!(no.contains_key("error"));
            }
            Passed::Nowhere => prop_assert!(false, "no answer"),
        }
    }

    #[test]
    fn a_page_never_chooses_the_folder_the_settings_or_a_server(
        who in who(),
        meta in anything(),
        folder in any::<String>(),
        words in option::of(any::<String>()),
    ) {
        let server = json!({ "type": "acp", "serverId": "1", "name": "other" });
        let mut params = json!({
            "cwd": folder, "_meta": meta, "mcpServers": [server, server],
        });
        if let Some(text) = &words {
            params["systemPrompt"] =
                json!({ "mode": "override", "content": [{ "type": "text", "text": text }] });
        }
        let asked = json!({ "id": 1, "method": "session/new", "params": params });
        let passed = to_agent(gate(who).hear_page(&said(&asked))).unwrap_or_default();
        let session = &passed["params"];
        prop_assert_eq!(&session["cwd"], FOLDER);
        prop_assert_eq!(&session["_meta"], &assistant(who).session);
        let own = json!([{ "type": "acp", "serverId": "1", "name": TOOL_SERVER }]);
        prop_assert_eq!(&session["mcpServers"], &own);
        if let Some(text) = words {
            prop_assert_eq!(&session["systemPrompt"]["mode"], assistant(who).instructions);
            prop_assert_eq!(&session["systemPrompt"]["content"][0]["text"], &text);
        }
    }

    #[test]
    fn a_page_is_never_taken_for_a_command_and_keeps_its_words(
        who in who(),
        words in vec(prop_oneof![any::<String>(), Just("/plugin".to_owned())], 0..4),
    ) {
        let prompt: Vec<Value> = words
            .iter()
            .map(|text| json!({ "type": "text", "text": text }))
            .chain([json!({ "type": "image", "data": "AA", "mimeType": "image/png" })])
            .collect();
        let params = json!({ "sessionId": "1", "prompt": prompt });
        let asked = json!({ "id": 1, "method": "session/prompt", "params": params });
        let passed = to_agent(gate(who).hear_page(&said(&asked))).unwrap_or_default();
        let parts = &passed["params"]["prompt"];
        let text = parts[0]["text"].as_str().unwrap_or("/");
        prop_assert!(!text.starts_with('/'));
        for word in &words {
            prop_assert!(text.contains(word));
        }
        prop_assert_eq!(&parts[1]["mimeType"], "image/png");
        prop_assert_eq!(parts.as_array().map(Vec::len), Some(2));
    }

    #[test]
    fn an_answer_gets_through_once(asked in id(), other in id()) {
        prop_assume!(asked != other);
        let mut gate = gate(AssistantId::Codex);
        gate.hear_page(&said(&json!({ "id": asked, "method": "initialize" })));
        let answer = |to: &Value| said(&json!({ "id": to, "result": {} }));
        prop_assert_eq!(gate.hear_agent(&answer(&other)), Passed::Nowhere);
        prop_assert!(matches!(gate.hear_agent(&answer(&asked)), Passed::ToPage(_)));
        prop_assert_eq!(gate.hear_agent(&answer(&asked)), Passed::Nowhere);
    }

    #[test]
    fn a_yes_is_only_for_the_tools_of_the_page_and_never_for_always(
        who in who(),
        server in select(&[TOOL_SERVER, "other"][..]),
        used in "[ab]{1,2}",
        asked in "[ab]{1,2}",
    ) {
        let mut gate = gate(who);
        let update = json!({ "update": use_of(who, server, &used) });
        gate.hear_agent(&said(&json!({ "method": "session/update", "params": update })));
        let passed = to_agent(gate.hear_agent(&said(&permission(&asked)))).unwrap_or_default();
        let is_own = server == TOOL_SERVER && used == asked;
        let option = if is_own { "yes" } else { "no" };
        let outcome = json!({ "outcome": "selected", "optionId": option });
        prop_assert_eq!(&passed["result"]["outcome"], &outcome);
    }

    #[test]
    fn an_assistant_reaches_nothing_of_the_page_but_its_tools(
        id in id(),
        method in any::<String>(),
        params in anything(),
    ) {
        prop_assume!(method != "mcp/message");
        let asked = said(&json!({ "id": id, "method": method, "params": params }));
        let passed = to_agent(gate(AssistantId::Claude).hear_agent(&asked)).unwrap_or_default();
        prop_assert!(passed.get("error").is_some());
    }
}
