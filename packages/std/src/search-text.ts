const Separators = /[\s:,、]+/;
/** Only these: the marks of Japanese make other letters: か is not が，for one. */
const Accents = /[\u0300-\u036F]/g;

/** Without accents and capitals, and with the wide digits of Japanese as ours. */
export const fold = (text: string): string =>
  text.normalize("NFKC").toLowerCase().normalize("NFD").replace(Accents, "");

/** The words of what someone typed, each folded. */
export const words = (text: string): readonly string[] =>
  fold(text).split(Separators).filter(Boolean);
