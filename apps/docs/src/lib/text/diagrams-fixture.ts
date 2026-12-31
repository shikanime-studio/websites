import { Schema } from "effect";
import mermaid from "mermaid";

/** What Mermaid itself reads in a diagram, as far as it matters here. */
const Read = {
  graph: Schema.decodeUnknownSync(
    Schema.Struct({
      nodes: Schema.Array(
        Schema.Struct({
          id: Schema.String,
          label: Schema.optional(Schema.Unknown),
        }),
      ),
      edges: Schema.Array(
        Schema.Struct({
          start: Schema.String,
          end: Schema.String,
          label: Schema.optional(Schema.String),
        }),
      ),
    }),
  ),
  sequence: Schema.decodeUnknownSync(
    Schema.Array(
      Schema.Struct({
        type: Schema.optional(Schema.Number),
        from: Schema.optional(Schema.NullOr(Schema.String)),
        to: Schema.optional(Schema.NullOr(Schema.String)),
        message: Schema.optional(Schema.Unknown),
      }),
    ),
  ),
};

/** The kind of "message" that is a note. */
const note = 2;

const line = (from: string, to: string, words = "") =>
  JSON.stringify([from, to, words]);

const table = /^entity-(.+)-\d+$/;
const ending = /^(?:root)?_(?:start|end)\d*$/;

/** A box as it is called in the text. Beginnings and ends have no name. */
const named = (id: string) => id.replace(table, "$1").replace(ending, "");

/** What a diagram says: its lines, and all words in it. */
export interface Said {
  readonly lines: readonly string[];
  readonly words: readonly string[];
}

const words = (texts: readonly unknown[]) =>
  texts.filter((text) => typeof text === "string" && text !== "").map(String);

/** What Mermaid itself, which GitHub shows it with, reads in a diagram. */
export async function saidIn(source: string): Promise<Said> {
  await mermaid.parse(source);
  const { db } = await mermaid.mermaidAPI.getDiagramFromText(source);
  if ("getMessages" in db && typeof db.getMessages === "function") {
    const messages = Read.sequence(db.getMessages());
    return {
      lines: messages
        .filter(({ type }) => type !== note)
        .flatMap(({ from, to, message }) =>
          from && to ? [line(from, to, String(message))] : [],
        )
        .toSorted(),
      words: words(messages.map(({ message }) => message)),
    };
  }
  const { nodes, edges } = Read.graph(
    "getData" in db && typeof db.getData === "function" ? db.getData() : db,
  );
  return {
    lines: edges
      .map(({ start, end, label }) => line(named(start), named(end), label))
      .toSorted(),
    // A beginning and an end have a name of Mermaid's own.
    words: words(nodes.map(({ id, label }) => (named(id) === "" ? "" : label))),
  };
}

/** What the drawing of a diagram shows. */
export function shownIn(html: string): { lines: string[]; text: string } {
  const { body } = new DOMParser().parseFromString(html, "text/html");
  const lines = Array.from(
    body.querySelectorAll("polyline.edge, .er-relationship, .message"),
    (drawn) => {
      const read = (...names: string[]) =>
        names.map((name) => drawn.getAttribute(name)).find(Boolean) ?? "";
      return line(
        named(read("data-from", "data-entity1")),
        named(read("data-to", "data-entity2")),
        read("data-label"),
      );
    },
  );
  return { lines: lines.toSorted(), text: body.textContent };
}
