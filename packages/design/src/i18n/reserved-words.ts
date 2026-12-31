import type { Language } from "./languages";

/** The assistant by its name, in a key or in any of the languages. */
const assistantName = /assistant|アシスタント/i;

/**
 * "Ask" is what one does with the assistant. In French every form of the verb
 * counts but "demande" and "demandes", as "une demande" is a request, and so is
 * who makes it. In Japanese「頼もしい」is another word.
 */
const asking: Readonly<Record<Language, RegExp>> = {
  en: /\bask(?:s|ed|ing)?\b/i,
  fr: /(?<!\p{L})demand(?!(?:es?|eurs?|euses?)(?!\p{L}))\p{L}+/iu,
  ja: /頼(?:[まみむめ]|ん[でだ]|もう)/,
};

/** People meet an assistant. That it is an AI is how it is made. */
const ai = /(?<![A-Z])(?:AI|IA)(?![A-Z])/;

interface Message {
  readonly language: Language;
  /** Its key says whether it is about the assistant. So can its text. */
  readonly key: string;
  readonly text: string;
}

/** Whether a message, by its key or its text, names the assistant. */
export const isOfAssistant = ({ key, text }: Omit<Message, "language">) =>
  assistantName.test(key) || assistantName.test(text);

/** Whether a message says "AI", which people read as "assistant". */
export const saysAi = (text: string) => ai.test(text);

/** Whether a message says "ask" of something else than the assistant. */
export const asksOthers = (message: Message) =>
  asking[message.language].test(message.text) && !isOfAssistant(message);
