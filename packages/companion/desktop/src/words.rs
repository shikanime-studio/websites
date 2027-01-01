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
    pub quit: &'static str,
}

const ENGLISH: Words = Words {
    ready: "Ready for Fade",
    sign_in: "Sign in",
    taken: "Another program is in the way. Quit it, then start this again.",
    restart: "Restart to update",
    open_fade: "Open Fade",
    start_with_computer: "Start with the computer",
    quit: "Quit",
};

const FRENCH: Words = Words {
    ready: "Prêt pour Fade",
    sign_in: "Se connecter",
    taken: "Un autre programme prend sa place. Quittez-le, puis relancez celui-ci.",
    restart: "Redémarrer pour mettre à jour",
    open_fade: "Ouvrir Fade",
    start_with_computer: "Démarrer avec l’ordinateur",
    quit: "Quitter",
};

const JAPANESE: Words = Words {
    ready: "Fade で使えます",
    sign_in: "ログイン",
    taken: "別のプログラムが使用中です。終了してから、もう一度起動してください。",
    restart: "再起動して更新",
    open_fade: "Fade を開く",
    start_with_computer: "コンピューターと同時に起動",
    quit: "終了",
};

/// The words for a locale such as `fr-CA`. English for any other language.
pub fn words_for(locale: &str) -> &'static Words {
    match locale.split(['-', '_']).next() {
        Some("fr") => &FRENCH,
        Some("ja") => &JAPANESE,
        _ => &ENGLISH,
    }
}

#[cfg(test)]
mod tests {
    use super::words_for;

    #[test]
    fn follow_the_language_and_not_the_country() {
        for locale in ["fr", "fr-CA", "fr_FR.UTF-8"] {
            assert_eq!(words_for(locale).quit, "Quitter");
        }
        for locale in ["", "de-DE", "french"] {
            assert_eq!(words_for(locale).quit, "Quit");
        }
    }
}
