//! Asks servers for something, as this computer allows it.

use std::time::Duration;
use ureq::Agent;
use ureq::tls::{RootCerts, TlsConfig};

/// Trusts what this computer trusts, such as the proxy of a school.
pub fn agent(patience: Option<Duration>) -> Agent {
    let trust = TlsConfig::builder().root_certs(RootCerts::PlatformVerifier);
    Agent::config_builder()
        .tls_config(trust.build())
        .timeout_global(patience)
        .build()
        .new_agent()
}
