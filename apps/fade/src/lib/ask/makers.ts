import { Messages } from "@shikanime-studio/companion";
import { OwnKey } from "@shikanime-studio/harness";
import { Schema } from "effect";

/**
 * Where what the assistant is told goes: a provider where the person has an
 * account, or whoever makes the assistant on their computer.
 */
export const MakerSchema = Schema.Union([
  OwnKey.ProviderId,
  Messages.AssistantId,
]);
export type MakerId = typeof MakerSchema.Type;

interface Assistant {
  readonly name: string;
  readonly company: string;
}

export const assistants: Readonly<Record<Messages.AssistantId, Assistant>> = {
  codex: { name: "Codex", company: "OpenAI" },
  claude: { name: "Claude", company: "Anthropic" },
};

export const isAssistant = Schema.is(Messages.AssistantId);

export const companyOf = (maker: MakerId): string =>
  isAssistant(maker)
    ? assistants[maker].company
    : OwnKey.providers[maker].company;
