import type { Auth, BetterAuthOptions } from "better-auth";
import type { projectPlugin } from "./project-plugin";
import { Option, Schema } from "effect";

/** What projects need of Better Auth, whoever else signs in with it. */
export interface ProjectAuth {
  readonly api: Pick<
    Auth<
      BetterAuthOptions & { plugins: [ReturnType<typeof projectPlugin>] }
    >["api"],
    | "acceptInvitation"
    | "addMember"
    | "cancelInvitation"
    | "createInvitation"
    | "createOrganization"
    | "rejectInvitation"
  >;
}

const readRefusal = Schema.decodeUnknownOption(
  Schema.Struct({ body: Schema.Struct({ code: Schema.String }) }),
);

/** Why Better Auth refused, or null when it broke. */
export const codeOf = (error: unknown): string | null =>
  Option.match(readRefusal(error), {
    onNone: () => null,
    onSome: ({ body }) => body.code,
  });
