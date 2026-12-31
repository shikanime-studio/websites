import type { ActionRequest } from "../added-action";
import { ParamName } from "@shikanime-studio/images";
import * as fc from "fast-check";

/** A name that nothing else has. */
export const anyName = fc
  .stringMatching(/^[a-z][a-zA-Z0-9]{0,8}$/)
  .filter((name) => ParamName.test(name) && !(name in {}));

/** Without -0, which text can't tell from 0. */
const anyNumber = fc
  .double({ noDefaultInfinity: true, noNaN: true })
  .map((value) => value + 0);

export const anySettings = fc.dictionary(
  anyName,
  fc.dictionary(anyName, anyNumber, { maxKeys: 4 }),
  { maxKeys: 4 },
);

export const anyRequest: fc.Arbitrary<ActionRequest> = fc.record({
  photos: fc.array(fc.record({ settings: anySettings }), {
    minLength: 1,
    maxLength: 6,
  }),
  sliders: fc.dictionary(anyName, anyNumber, { maxKeys: 4 }),
});
