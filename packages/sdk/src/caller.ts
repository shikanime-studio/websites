import type { AssistantApp } from "./assistants";
import type { Access, OwnAccess } from "./scopes";
import type { TokenKeys } from "./signed-token";
import { Effect, Option, Schema } from "effect";
import {
  assistantAddress,
  assistantScopes,
  programsAddress,
  programsClient,
  programsScope,
} from "./assistants";
import { accessScopes, ownScopes } from "./scopes";
import { readSigned } from "./signed-token";

/** An app that asks for something in someone's name. */
export interface Caller {
  /** The app, as Accounts knows it. */
  readonly app: string;
  /** The person, as Accounts knows them. */
  readonly subject: string;
  /** What it showed. Accounts says more about the person to who has it. */
  readonly token: string;
}

const Text = Schema.String.check(Schema.isMinLength(1));
const readClaims = Schema.decodeUnknownOption(
  Schema.Struct({
    sub: Text,
    client_id: Text,
    scope: Text,
    // Only for who also proves to hold a key, which nobody asks for here.
    cnf: Schema.optional(Schema.Never),
  }),
);

const Bearer = /^Bearer ([\w.~+/-]+=*)$/i;

/** Where tokens come from, and where they count. */
interface Tokens {
  accountsSite: string;
  /** Where this app lives, which its tokens name. */
  site: string;
  /** The keys of Accounts, for Accounts itself: it can't call its address. */
  keys?: TokenKeys;
}

/**
 * Reads the token that Accounts gave another app for this one. `null` for one
 * that is missing, old or made for another app. `AppAway` is Accounts that can't
 * be asked for its keys, which says nothing about the token.
 */
export const tokensOf = ({ accountsSite, site, keys }: Tokens) =>
  Effect.fnUntraced(function* (headers: Headers) {
    const [, token] = Bearer.exec(headers.get("authorization") ?? "") ?? [];
    if (!token) return null;
    const signed = yield* readSigned(token, {
      accountsSite,
      audience: site,
      keys,
    });
    return Option.match(readClaims(signed), {
      onNone: () => null,
      onSome: ({ sub, client_id, scope }) => ({
        app: client_id,
        subject: sub,
        token,
        scopes: scope.split(" "),
      }),
    });
  });

/** What a token that allows this says, or `null` for any other one. */
const signedFor = (tokens: Tokens, scope: string) => {
  const read = tokensOf(tokens);
  return (headers: Headers) =>
    Effect.map(read(headers), (shown): Caller | null => {
      if (!shown?.scopes.includes(scope)) return null;
      const { app, subject, token } = shown;
      return { app, subject, token };
    });
};

/** Accounts gives an app its own token as if the app were the person. */
const isOwn = ({ app, subject }: Caller) => app === subject;

/**
 * Finds who asks this app for something, from the token that Accounts gave the
 * other app: `null` when nobody allowed it.
 */
export const callersOf = ({
  access,
  ...tokens
}: Tokens & {
  /** What the token has to allow. */
  access: Access;
}) => {
  const read = signedFor(tokens, accessScopes[access]);
  return (headers: Headers) =>
    Effect.map(read(headers), (caller) =>
      caller && !isOwn(caller) ? caller : null,
    );
};

/** Finds whose program asks, with the one token that it has for every app. */
export const programsOf = (tokens: Omit<Tokens, "site">) => {
  const site = programsAddress(tokens.accountsSite);
  const read = signedFor({ ...tokens, site }, programsScope);
  return (headers: Headers) =>
    Effect.map(read(headers), (caller) =>
      caller?.app === programsClient ? caller : null,
    );
};

/**
 * Finds the assistant that asks for what it is allowed in an app, and for whom.
 * Its token names the address for assistants, and not the app itself. One on the
 * computer of the user asks through a program of the studio there.
 */
export const assistantsOf = ({
  app,
  site,
  ...tokens
}: Tokens & { app: AssistantApp }) => {
  const read = signedFor(
    { ...tokens, site: assistantAddress(site) },
    assistantScopes[app],
  );
  const readProgram = programsOf(tokens);
  return Effect.fnUntraced(function* (headers: Headers) {
    const caller = yield* read(headers);
    return caller && !isOwn(caller) ? caller : yield* readProgram(headers);
  });
};

/** What finds who asks a server, from the headers of a request. */
export type FindCaller = ReturnType<typeof callersOf>;

/**
 * Finds which app asks in its own name, for nobody in particular. A token that
 * a person gave the app does not do, whatever it allows.
 */
export const appsOf = ({
  access,
  ...tokens
}: Tokens & {
  /** What the token has to allow. */
  access: OwnAccess;
}) => {
  const read = signedFor(tokens, ownScopes[access]);
  return (headers: Headers) =>
    Effect.map(read(headers), (caller) =>
      caller && isOwn(caller) ? caller.app : null,
    );
};
