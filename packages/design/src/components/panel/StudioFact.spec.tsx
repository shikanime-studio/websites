import type { StudioLightState } from "../state/StudioLight";
import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StudioFact } from "./StudioFact";
import { StudioFacts } from "./StudioFacts";

const words = fc.stringMatching(/^\w[\w ]{0,30}$/);
const light = fc.constantFrom<StudioLightState>("off", "on", "running");
const fact = fc.oneof(
  fc.record({ label: words }),
  fc.record({ name: words }),
  fc.record({ name: words, light }),
);

describe("facts", () => {
  it("pair what it is with what is known, whichever way it is named", async () => {
    await fc.assert(
      fc.property(fc.array(fc.tuple(fact, words)), (given) => {
        const html = renderToStaticMarkup(
          <StudioFacts>
            {given.map(([what, known], index) => (
              // eslint-disable-next-line react/no-array-index-key
              <StudioFact key={index} {...what}>
                {known}
              </StudioFact>
            ))}
          </StudioFacts>,
        );
        const lines = html.matchAll(
          /([^<>]*)(?:<\/span>)?<\/dt><dd>([^<>]*)<\/dd>/g,
        );
        expect(Array.from(lines, ([, what, known]) => [what, known])).toEqual(
          given.map(([what, known]) => [
            "label" in what ? what.label : what.name,
            known,
          ]),
        );
        expect(html.split("studio-led").length > 1).toBe(
          given.some(([what]) => "light" in what),
        );
      }),
    );
  });
});
