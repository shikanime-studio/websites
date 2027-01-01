//! All apps, side by side: a tab of one never takes the place of another's.

use super::connecting::{
    no_sign_in, open_page, sign_in_again, sign_in_ended, sign_in_first, too_slow,
};
use super::online::Address;
use super::tab::{Answer, Request, Seat, Unanswered};
use super::token::Token;
use super::told::{App, Told, Tool};
use crate::connection::open;
use crate::local_key::LocalKey;
use crate::policy::Policy;
use std::io;
use std::net::Ipv4Addr;
use std::sync::Arc;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::watch;
use tokio::task::JoinSet;
use tokio::time::timeout;

/// Where it listens: on the first of these that is free, since every assistant
/// app starts a program of its own. The pages know them.
const PORTS: [u16; 4] = [47821, 47822, 47823, 47824];

/// Ends the address of a page that looks for programs on this computer then.
const TO_PROGRAM: &str = "#computer";

pub struct Place {
    pub app: App,
    seat: Seat,
}

impl Place {
    /// The tools as they are now. What a tab adds takes the place of none.
    pub fn tools(&self) -> Vec<Tool> {
        let own = &self.app.tools;
        let is_new = |tool: &&Tool| own.iter().all(|known| known.name != tool.name);
        let added = self.seat.added();
        let added = added.borrow();
        let added = added
            .iter()
            .filter(is_new)
            .filter(|tool| tool.is_readable());
        own.iter().chain(added).cloned().collect()
    }

    /// What assistants call a tool, as many apps can list or show something.
    pub fn name_of(&self, tool: &str) -> String {
        format!("{}_{tool}", self.app.name)
    }
}

pub struct Studio {
    pub instructions: String,
    pub places: Vec<Place>,
    version: u32,
    policy: Policy,
    key: LocalKey,
    token: Token,
}

impl Studio {
    pub fn new(policy: Policy, key: LocalKey) -> serde_json::Result<Self> {
        let told = Told::read(&policy.tools)?;
        let place = |app| Place {
            app,
            seat: Seat::new(),
        };
        Ok(Self {
            instructions: told.instructions,
            places: told.apps.into_iter().map(place).collect(),
            version: told.version,
            token: Token::new(&policy, key.file()),
            policy,
            key,
        })
    }

    /// Hears of it when a tab adds other tools than before.
    pub fn added(&self) -> Vec<watch::Receiver<Vec<Tool>>> {
        self.places.iter().map(|place| place.seat.added()).collect()
    }

    /// The app of a tool, and what the app itself calls it.
    pub fn find(&self, name: &str) -> Option<(&Place, String)> {
        self.places.iter().find_map(|place| {
            let mut tools = place.tools().into_iter();
            let tool = tools.find(|tool| place.name_of(&tool.name) == name)?;
            Some((place, tool.name))
        })
    }

    async fn ask_online(&self, place: &Place, request: Request) -> Result<Answer, Unanswered> {
        let token = self.token.get().await.ok_or(Unanswered::Away)?;
        let name = place.name_of(&request.tool);
        let address = Address {
            title: place.app.title.clone(),
            site: place.app.site.clone(),
            patience: self.policy.tools.answer,
            largest: self.policy.message,
        };
        tokio::task::spawn_blocking(move || address.call(&token, &name, &request))
            .await
            .map_err(|_| Unanswered::Away)?
    }

    /// The open tab, on this computer first and online otherwise.
    pub async fn ask(&self, place: &Place, request: Request) -> Result<Answer, Unanswered> {
        let Some(answer) = place.seat.ask(request.clone()) else {
            return self.ask_online(place, request).await;
        };
        let slow = |_| Unanswered::Failed(too_slow(&place.app.title));
        timeout(self.policy.tools.answer, answer)
            .await
            .map_err(slow)?
    }

    /// Says what is missing now, and begins the sign-in when that is it.
    pub async fn how_to_connect(&self, place: &Place) -> String {
        let App {
            title,
            site,
            settings,
            ..
        } = &place.app;
        let page = format!("{site}{settings}?section=assistant{TO_PROGRAM}");
        let say = match self.key.kept() {
            Some(key) if place.seat.has_refused(&key) => sign_in_again,
            // No page would say so: it has no key any more, and so stays away.
            Some(_) if self.token.is_ended() => sign_in_ended,
            Some(_) => return open_page(title, &page),
            None => sign_in_first,
        };
        match self.key.sign_in_for(page).await {
            Ok(link) => say(title, &link),
            Err(error) => {
                eprintln!("No port to sign in on: {error}");
                no_sign_in(title)
            }
        }
    }

    async fn attach(&self, stream: TcpStream) {
        let greeting = self.policy.greeting;
        let find = |site: &str| self.places.iter().find(|place| place.app.site == site);
        let opening = open(stream, self.policy.message, find);
        let Ok(Some((mut connection, place))) = timeout(greeting, opening).await else {
            return;
        };
        // Without a key there is nothing to say yet, and the tab comes again.
        if let Some(key) = self.key.kept() {
            // A tab that closes is no error, and there is nobody else to tell.
            let _ = place
                .seat
                .attach(&mut connection, self.version, key, greeting)
                .await;
        }
        connection.close().await;
    }

    /// Goes along with every tab on this computer, as long as it is polled.
    pub async fn wait_for_tabs(self: Arc<Self>) {
        let Some(listener) = listen().await else {
            eprintln!("No port is free for the apps on this computer. They are asked online only.");
            return;
        };
        let mut tabs = JoinSet::new();
        loop {
            tokio::select! {
                Some(_) = tabs.join_next() => {}
                Ok((stream, _)) = listener.accept() => {
                    let studio = Arc::clone(&self);
                    tabs.spawn(async move { studio.attach(stream).await });
                }
            }
        }
    }
}

async fn listen() -> Option<TcpListener> {
    for port in PORTS {
        // This computer, which no other one can reach. Never another address.
        let bound: io::Result<_> = TcpListener::bind((Ipv4Addr::LOCALHOST, port)).await;
        if let Ok(listener) = bound {
            return Some(listener);
        }
    }
    None
}
