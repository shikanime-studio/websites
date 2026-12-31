import type { Role } from "@shikanime-studio/accounts-sdk/role";
import { RoleSchema } from "@shikanime-studio/accounts-sdk/role";
import { Roles } from "@shikanime-studio/accounts-sdk/roles";
import {
  NotAnAdmin,
  RoleUnknown,
} from "@shikanime-studio/fade-sdk/shared-module";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { Effect, Exit, Layer } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { adminOnly } from "./admins";

const accounts = (roles: ReadonlyMap<string, Role>, isAway: boolean) =>
  Layer.succeed(Roles, {
    roleOf: (person) =>
      isAway
        ? Effect.fail(new AppAway({ cause: "away" }))
        : Effect.succeed(roles.get(person) ?? "user"),
    may: () => Effect.die("Fade only asks for the role"),
    whoMay: () => Effect.die("Fade only asks about one person"),
  });

it("lets only admins in, and nobody while Accounts is away", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.uuid(),
      fc.constantFrom(...RoleSchema.literals),
      fc.boolean(),
      async (person, role, isAway) => {
        const exit = await adminOnly(person).pipe(
          Effect.provide(accounts(new Map([[person, role]]), isAway)),
          Effect.runPromiseExit,
        );
        expect(exit).toEqual(
          isAway
            ? Exit.fail(new RoleUnknown())
            : role === "admin"
              ? Exit.succeed(undefined)
              : Exit.fail(new NotAnAdmin()),
        );
      },
    ),
  );
});
