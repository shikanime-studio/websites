//! What the menu says, in the languages of our apps.

/// The words of one language.
pub struct Words {
    pub ready: &'static str,
    /// Signs in, and says that nobody has yet.
    pub sign_in: &'static str,
    /// Something else listens on its port.
    pub taken: &'static str,
    /// A newer version is in its place already.
    pub restart: &'static str,
    pub open_fade: &'static str,
    pub start_with_computer: &'static str,
    pub about: &'static str,
    pub quit: &'static str,
}

const ENGLISH: Words = Words {
    ready: "Ready for Fade",
    sign_in: "Sign in",
    taken: "Another program is in the way. Quit it, then start this again.",
    restart: "Restart to update",
    open_fade: "Open Fade",
    start_with_computer: "Start with the computer",
    about: "About Studio Companion",
    quit: "Quit Studio Companion",
};

/// A Mac writes a menu with capitals, puts dots after what asks for more, and
/// has words of its own for what every app does.
const ENGLISH_ON_A_MAC: Words = Words {
    sign_in: "Sign In…",
    restart: "Restart to Update",
    start_with_computer: "Open at Login",
    ..ENGLISH
};

const FRENCH: Words = Words {
    ready: "Prêt pour Fade",
    sign_in: "Se connecter",
    taken: "Un autre programme prend sa place. Quittez-le, puis relancez celui-ci.",
    restart: "Redémarrer pour mettre à jour",
    open_fade: "Ouvrir Fade",
    start_with_computer: "Démarrer avec l’ordinateur",
    about: "À propos de Studio Companion",
    quit: "Quitter Studio Companion",
};

const FRENCH_ON_A_MAC: Words = Words {
    sign_in: "Se connecter…",
    start_with_computer: "Ouvrir avec la session",
    ..FRENCH
};

const JAPANESE: Words = Words {
    ready: "Fade で使えます",
    sign_in: "ログイン",
    taken: "別のプログラムが使用中です。終了してから、もう一度起動してください。",
    restart: "再起動して更新",
    open_fade: "Fade を開く",
    start_with_computer: "コンピューターと同時に起動",
    about: "Studio Companion について",
    quit: "Studio Companion を終了",
};

const JAPANESE_ON_A_MAC: Words = Words {
    sign_in: "ログイン…",
    start_with_computer: "ログイン時に開く",
    ..JAPANESE
};

/// The words for a locale such as `fr-CA`. English for any other language.
pub fn words_for(locale: &str, is_mac: bool) -> &'static Words {
    match (locale.split(['-', '_']).next(), is_mac) {
        (Some("fr"), false) => &FRENCH,
        (Some("fr"), true) => &FRENCH_ON_A_MAC,
        (Some("ja"), false) => &JAPANESE,
        (Some("ja"), true) => &JAPANESE_ON_A_MAC,
        (_, false) => &ENGLISH,
        (_, true) => &ENGLISH_ON_A_MAC,
    }
}

#[cfg(test)]
mod tests {
    use super::words_for;

    #[test]
    fn follow_the_language_and_not_the_country() {
        for is_mac in [false, true] {
            for locale in ["fr", "fr-CA", "fr_FR.UTF-8"] {
                assert_eq!(words_for(locale, is_mac).open_fade, "Ouvrir Fade");
            }
            for locale in ["", "de-DE", "french"] {
                assert_eq!(words_for(locale, is_mac).open_fade, "Open Fade");
            }
        }
    }

    #[test]
    fn say_on_a_mac_what_other_apps_say_there() {
        for (locale, start) in [
            ("en", "Open at Login"),
            ("fr", "Ouvrir avec la session"),
            ("ja", "ログイン時に開く"),
        ] {
            let (words, others) = (words_for(locale, true), words_for(locale, false));
            assert_eq!(words.start_with_computer, start);
            assert!(words.sign_in.ends_with('…'));
            assert_ne!(others.start_with_computer, start);
            assert_eq!(words.quit, others.quit);
        }
    }
}
