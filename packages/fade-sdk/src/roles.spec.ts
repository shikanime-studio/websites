import type { ProjectAction, ProjectRole } from "./roles";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  GivenRoleSchema,
  mayInProject,
  projectAccess,
  projectRoles,
  ProjectRoleSchema,
  rolesThatMay,
} from "./roles";

/** Every single thing that can be done in a project. */
const actions = Object.entries(projectAccess.statements).flatMap(
  ([subject, verbs]) =>
    verbs.map((verb): ProjectAction => ({ [subject]: [verb] })),
);

describe("what people may do in a project", () => {
  it("grows from who looks, to who edits, to who owns", () => {
    for (const action of actions) {
      const [owner, editor, viewer] = ProjectRoleSchema.literals.map((role) =>
        mayInProject(role, action),
      );
      expect(owner).toBe(true);
      expect(!viewer || editor).toBe(true);
      expect(rolesThatMay(action)).toContain("owner");
    }
  });

  it("is about files and no more, unless it is theirs", () => {
    const allowed = (role: ProjectRole) =>
      actions.filter((action) => mayInProject(role, action));
    expect(allowed("viewer")).toEqual([{ file: ["read"] }]);
    expect(allowed("editor")).toEqual([
      { photo: ["edit"] },
      { file: ["read"] },
      { file: ["add"] },
    ]);
  });

  it("is nothing for what nobody thought of", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...ProjectRoleSchema.literals),
        fc.string(),
        fc.string(),
        (role, subject, verb) => {
          fc.pre(!(subject in projectAccess.statements));
          const action: Record<string, string[]> = { [subject]: [verb] };
          expect(projectRoles[role].authorize(action).success).toBe(false);
        },
      ),
    );
  });

  it("never lets a project have a second owner", () => {
    expect(GivenRoleSchema.literals).not.toContain("owner");
  });
});
