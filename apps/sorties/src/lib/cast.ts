import type { SortieRole } from "../schema";
import type { CharacterRef } from "./types";
import { Schema } from "effect";

export const SORTIE_ROLES = ["photographer", "cosplayer", "assistant"] as const;

export const isSortieRole = Schema.is(Schema.Literals(SORTIE_ROLES));

const NAME_MAX = 80;
const HALF_CHARACTER = /[\uD800-\uDBFF]$/;

/** A name of 80 at most, that ends in a whole character and no space. */
const toName = (text: string): string =>
  text.trim().slice(0, NAME_MAX).replace(HALF_CHARACTER, "").trimEnd();

export interface CastEntry {
  role: SortieRole;
  name: string;
}

/** Trim, drop blanks and duplicates, cap the list — the same rules the server
 *  applies, so the form can show exactly what will be stored. */
export function normalizeCast(entries: readonly CastEntry[]): CastEntry[] {
  const seen = new Set<string>();
  const out: CastEntry[] = [];
  for (const entry of entries) {
    const name = toName(entry.name);
    if (name.length === 0) continue;
    const key = `${entry.role}:${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ role: entry.role, name });
    if (out.length >= 12) break;
  }
  return out;
}

/** Who is on set: those named, whoever leads, and whoever asked them to. */
export function castOf(
  named: readonly CastEntry[],
  lead: string,
  asker: string | null,
): CastEntry[] {
  const isLed = named.some(({ role }) => role === "photographer");
  const led: CastEntry[] = isLed
    ? [...named]
    : [{ role: "photographer", name: lead }, ...named];
  return asker === null || led.some(({ name }) => name === asker)
    ? led
    : [...led, { role: "cosplayer", name: asker }];
}

export interface CharacterEntry {
  name: string;
  series: string;
}

/** "Hu Tao — Genshin Impact" typed by hand still becomes a usable pair. */
export function normalizeCharacters(
  entries: readonly CharacterEntry[],
): CharacterEntry[] {
  const seen = new Set<string>();
  const out: CharacterEntry[] = [];
  for (const entry of entries) {
    const name = toName(entry.name);
    if (name.length === 0) continue;
    const series = toName(entry.series);
    const key = `${series.toLowerCase()}:${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, series });
    if (out.length >= 8) break;
  }
  return out;
}

/** One line to search and list a shoot by. */
export const charactersLine = (entries: readonly CharacterEntry[]): string =>
  entries
    .map(({ name, series }) => (series ? `${name} — ${series}` : name))
    .join(", ")
    .slice(0, 120);

/** Where the parenthesis that ends `text` opens: "Saber (Fate (2004))". */
function lastOpening(text: string): number {
  if (!text.endsWith(")")) return -1;
  let depth = 0;
  for (let at = text.length - 1; at >= 0; at -= 1) {
    if (text[at] === ")") depth += 1;
    if (text[at] === "(") depth -= 1;
    if (depth === 0) return at;
  }
  return -1;
}

/** Splits "Character — Series" or "Character (Series)" into its two parts. */
export function parseCharacterInput(raw: string): CharacterEntry | null {
  const value = raw.trim();
  if (value.length === 0) return null;
  const emDash = value.indexOf(" — ");
  if (emDash > 0) {
    return {
      name: value.slice(0, emDash).trim(),
      series: value.slice(emDash + 3).trim(),
    };
  }
  const open = lastOpening(value);
  if (open > 0) {
    const name = value.slice(0, open).trim();
    const series = value.slice(open + 1, -1).trim();
    if (name.length > 0 && series.length > 0) {
      return { name, series };
    }
  }
  return { name: value, series: "" };
}

const INVITE_TOKEN_PATTERN = /^[a-f0-9]{32}$/;

export function createInviteToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export function isInviteToken(value: string): boolean {
  return INVITE_TOKEN_PATTERN.test(value);
}

/** The recap page doubles as the acceptance page: one link, one role. */
export function inviteUrl(shareToken: string, inviteToken: string): string {
  return `/s/${shareToken}?invite=${inviteToken}`;
}

export interface InviteState {
  revokedAt: Date | null;
  expiresAt: Date | null;
}

/** A link is usable when it was not revoked and has not expired. */
export function isInviteUsable(invite: InviteState, now = new Date()): boolean {
  if (invite.revokedAt) return false;
  if (invite.expiresAt && invite.expiresAt.getTime() <= now.getTime()) {
    return false;
  }
  return true;
}

/** "Hu Tao (Genshin Impact), Frieren" */
export function charactersText(characters: readonly CharacterRef[]): string {
  return characters
    .map(({ name, series }) => (series ? `${name} (${series})` : name))
    .join(", ");
}
