import { Struct } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { access, holds, may, roleOf, roles } from "./roles";

const names = Struct.keys(roles);
/** Every right there is, as [thing, action]. */
const everyRight = Struct.keys(access.statements).flatMap((thing) =>
  access.statements[thing].map((action) => [thing, action] as const),
);
const allowedTo = (role: (typeof names)[number]) =>
  everyRight.filter(([thing, action]) => may(role, thing, action));

// There are few roles and rights, so all of them are checked.
describe("the roles", () => {
  it("give someone without a role no right at all", () => {
    expect(allowedTo("user")).toEqual([]);
  });

  it("grow: a developer has less than an admin, who has everything", () => {
    expect(allowedTo("admin")).toEqual(everyRight);
    expect(everyRight).toEqual(expect.arrayContaining(allowedTo("developer")));
  });

  it("let only helpers and admins treat tickets, and helpers nothing else", () => {
    expect(allowedTo("support")).toEqual([["ticket", "treat"]]);
    for (const role of names) {
      expect(holds(role, "ticket:treat")).toBe(
        role === "support" || role === "admin",
      );
    }
  });

  it("leave people, and apps of others, to admins", () => {
    for (const role of names) {
      const isAdmin = role === "admin";
      expect(may(role, "app", "oversee")).toBe(isAdmin);
      for (const action of access.statements.user) {
        expect(may(role, "user", action)).toBe(isAdmin);
      }
    }
  });

  it("refuse what is not a right, whoever asks", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...names),
        fc.constantFrom(...Struct.keys(access.statements)),
        fc.oneof(
          fc.string(),
          fc.constantFrom("delete", "impersonate", "ban", "set-password"),
        ),
        (role, thing, action) => {
          fc.pre(
            !everyRight.some((right) => right.join() === `${thing},${action}`),
          );
          expect(may(role, thing, action)).toBe(false);
        },
      ),
    );
  });

  it("are read back as they were kept, and anything else is a user", async () => {
    for (const role of names) expect(roleOf(role)).toBe(role);
    await fc.assert(
      fc.property(fc.anything(), (kept) => {
        fc.pre(!new Set<unknown>(names).has(kept));
        expect(roleOf(kept)).toBe("user");
      }),
    );
    expect(roleOf("developer,admin")).toBe("user");
    expect(roleOf("toString")).toBe("user");
  });
});
