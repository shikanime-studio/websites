import { Effect } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { passagesOf, render } from "./markdown";
import { passagesIn as read } from "./passages";

const word = fc.stringMatching(/^[A-Za-z]{2,9}$/);
const words = fc.array(word, { minLength: 1, maxLength: 6 });
const part = fc.record({ title: words, text: words, rest: words });

const passagesIn = async (source: string) =>
  passagesOf(await Effect.runPromise(render("page.md", source)), {
    drawn: ["mermaid"],
  });

it("has each part of a page under its title, without marks", async () => {
  await fc.assert(
    fc.asyncProperty(fc.array(part, { minLength: 1 }), async (parts) => {
      const source = parts
        .map(
          ({ title, text: [first = "", ...text], rest }) =>
            `## ${title.join(" ")}\n\n**${first}** ${text.join(" ")}\n\n- [${rest.join(" ")}](#a)\n`,
        )
        .join("\n");
      const found = await passagesIn(source);
      expect(found.map(({ title, text }) => [title, text])).toEqual(
        parts.map(({ title, text: [first = "", ...text], rest }) => [
          ...[
            title.join(" "),
            `${[first, ...text].join(" ")} · ${rest.join(" ")}`,
          ],
        ]),
      );
    }),
  );
});

it("keeps what comes before the first title, and what looks like a mark", async () => {
  expect(
    await passagesIn(
      'Is `a < b` & "c"?\n\n# Then\n\n| x | y |\n|-|-|\n| 1 | 2 |',
    ),
  ).toEqual([
    { id: undefined, title: "", text: 'Is a < b & "c"?' },
    { id: "then", title: "Then", text: "x · y · 1 · 2" },
  ]);
});

it("has the code that is read, and not what is drawn of it", async () => {
  const code = (language: string, text: string) =>
    `\`\`\`${language}\n${text}\n\`\`\`\n`;
  const source = `# A\n\n${code("sh", "pnpm dev")}\n${code("mermaid", "B-->C")}\n${code("", "plain")}`;
  expect(await passagesIn(source)).toEqual([
    { id: "a", title: "A", text: "pnpm dev plain" },
  ]);
});

it("leaves no whole mark, however marks are put into each other", async () => {
  const piece = fc.constantFrom("<", ">", "b", "/", "script", "p", " ");
  await fc.assert(
    fc.asyncProperty(fc.array(piece), async (pieces) => {
      for (const { text } of read(pieces.join(""), [], []))
        expect(text).not.toMatch(/<[^>]*>/);
    }),
  );
});
