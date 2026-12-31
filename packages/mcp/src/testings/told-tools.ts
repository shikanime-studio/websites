import type { ToldTool } from "../messages";
import * as fc from "fast-check";

/** What a tab of Fade can add to the tools. */
export const toldTools: fc.Arbitrary<readonly ToldTool[]> = fc.uniqueArray(
  fc.record({
    name: fc.stringMatching(/^adjust_[a-z]{1,8}$/),
    title: fc.string(),
    description: fc.string(),
    edits: fc.boolean(),
    inputSchema: fc
      .dictionary(fc.stringMatching(/^[a-z]{1,8}$/), fc.constant({}), {
        maxKeys: 3,
      })
      .map((properties) => ({ type: "object", properties })),
  }),
  { selector: ({ name }) => name, maxLength: 5 },
);
