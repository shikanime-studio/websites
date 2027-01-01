//! What an assistant tells the person while an app is not connected.

pub fn open_page(title: &str, page: &str) -> String {
    format!(
        "{title} is not open. Ask the user to open {page} in a browser on this computer, signed in with their studio account, and to keep it open. If the browser asks, they allow it to reach programs on this computer. {title} can also be open on another device, such as a phone: there, the user opens the section Assistant in its settings once. Then try again."
    )
}

pub fn sign_in_first(title: &str, link: &str) -> String {
    format!(
        "{title} is not connected. The user has to sign in with their studio account first. A page for it was opened in their browser, and is at {link} too. It goes on to {title}. Ask the user to allow the access and keep {title} open. If the browser asks, they allow it to reach programs on this computer. Then try again."
    )
}

pub fn sign_in_again(title: &str, link: &str) -> String {
    format!(
        "{title} is open, but signed in to another account than this program, or the access of this program was removed. Ask the user to sign in again, on the page that was opened in their browser, which is at {link} too. Then try again."
    )
}

pub fn sign_in_ended(title: &str, link: &str) -> String {
    format!(
        "{title} is not connected, as the sign-in of this program has ended or its access was removed. Ask the user to sign in again, on the page that was opened in their browser, which is at {link} too. It goes on to {title}, which they keep open. Then try again."
    )
}

pub fn no_sign_in(title: &str) -> String {
    format!(
        "{title} is not connected, and this program could not open a page to sign in on. Ask the user to start the assistant again."
    )
}

pub fn too_slow(title: &str) -> String {
    format!("{title} took too long to answer.")
}
