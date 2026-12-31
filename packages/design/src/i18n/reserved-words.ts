import type { Language } from "./languages";

/** The parts of a key that say that its message is about the assistant. */
const assistantKey = /(?:^|\.)(?:ask|making)(?:\.|$)|assistant/i;

/** The assistant by its name, in any of the languages. */
const assistantName = /assistant|アシスタント/i;

/**
 * "Ask" is what one does with the assistant. In French only the forms that are
 * surely the verb count, as "une demande" is a request.
 */
const asking: Readonly<Record<Language, RegExp>> = {
  en: /\bask(?:s|ed|ing)?\b/i,
  fr: /(?<!\p{L})demand(?:er|ez|ent|ant|ait|era|ée?s?)(?!\p{L})/iu,
  ja: /頼(?:む|み|ん|め|も)/,
};

/** People meet an assistant. That it is an AI is how it is made. */
const ai = /(?<![A-Z])(?:AI|IA)(?![A-Z])/;

interface Message {
  readonly language: Language;
  /** Its key says whether it is about the assistant. So can its text. */
  readonly key: string;
  readonly text: string;
}

/** Whether a message, by its key or its text, is about the assistant. */
export const isOfAssistant = ({ key, text }: Omit<Message, "language">) =>
  assistantKey.test(key) || assistantName.test(text);

/** Whether a message says "AI", which people read as "assistant". */
export const saysAi = (text: string) => ai.test(text);

/** Whether a message says "ask" of something else than the assistant. */
export const asksOthers = (message: Message) =>
  asking[message.language].test(message.text) && !isOfAssistant(message);
