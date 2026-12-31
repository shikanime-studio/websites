const line = (from: string, to: string, words = "") =>
  JSON.stringify([from, to, words]);

const ending = /^(?:root)?_(?:start|end)\d*$|^\[\*\]$/;

/** A box as it is called in the text. Beginnings and ends have no name. */
const named = (id: string) => id.replace(ending, "");

const quoted = /^"(.*)"$/;
const unquoted = (text: string) => text.trim().replace(quoted, "$1");

/** What a diagram says: its lines, and all words in it. */
export interface Said {
  readonly lines: readonly string[];
  readonly words: readonly string[];
}

class Reading implements Said {
  readonly #lines: string[] = [];
  readonly #labels = new Map<string, string>();
  readonly #texts: string[] = [];

  get lines() {
    return this.#lines.toSorted();
  }

  get words() {
    return [...this.#labels.values(), ...this.#texts].filter(Boolean);
  }

  /** A box goes by its name until a label is written for it. */
  box(id: string, label?: string) {
    if (label !== undefined || !this.#labels.has(id))
      this.#labels.set(id, label ?? named(id));
  }

  line(from: string, to: string, words?: string) {
    this.#lines.push(line(named(from), named(to), words));
  }

  text(words: string) {
    this.#texts.push(words);
  }
}

/** Reads one line of a diagram, or says that it does not know it. */
type Reader = (written: string, reading: Reading) => boolean;

const box =
  /^\s*([\w-]*\w)(?:\[\((.+?)\)\]|\(\((.+?)\)\)|\[(.+?)\]|\((.+?)\)|\{(.+?)\})?\s*/;
const arrows = ["<-->", "-->", "---", "-.->", "==>"];
const beside = /^\|([^|]+)\|/;
const between = /^-- (.+?) -->/;

/** An arrow and the words on it, up to the next box. */
function arrowOf(written: string) {
  const [around, inside] = between.exec(written) ?? [];
  if (around !== undefined && inside !== undefined)
    return { words: inside, rest: written.slice(around.length) };
  const arrow = arrows.find((some) => written.startsWith(some));
  if (arrow === undefined) return undefined;
  const rest = written.slice(arrow.length);
  const [label = "", words = ""] = beside.exec(rest) ?? [];
  return { words, rest: rest.slice(label.length) };
}

/** `A & B[Label]`, up to the next arrow. */
function boxesOf(written: string, reading: Reading) {
  const ids: string[] = [];
  let rest = written;
  for (;;) {
    const [read, id, ...labels] = box.exec(rest) ?? [];
    if (read === undefined || id === undefined) return undefined;
    const label = labels.find((some) => some !== undefined);
    reading.box(id, label === undefined ? undefined : unquoted(label));
    ids.push(id);
    rest = rest.slice(read.length);
    if (!rest.startsWith("&")) return { ids, rest };
    rest = rest.slice(1);
  }
}

const around = /^(?:end|direction (?:LR|RL|TB|TD|BT))$/;
const subgraph = /^subgraph ([\w-]+)(?:\s*\[(.+)\])?$/;

const flowchart: Reader = (written, reading) => {
  if (around.test(written)) return true;
  const [, group, title] = subgraph.exec(written) ?? [];
  if (group !== undefined) {
    reading.box(group, unquoted(title ?? group));
    return true;
  }
  let from = boxesOf(written, reading);
  while (from !== undefined && from.rest !== "") {
    const arrow = arrowOf(from.rest);
    if (arrow === undefined) return false;
    const to = boxesOf(arrow.rest, reading);
    if (to === undefined) return false;
    const words = unquoted(arrow.words);
    for (const start of from.ids)
      for (const end of to.ids) reading.line(start, end, words);
    from = to;
  }
  return from !== undefined;
};

const message = /^(\w+)--?(?:>>|[>x)])(\w+): (.+)$/;
const titled =
  /^(?:(?:participant|actor) \w+ as|loop|alt|else|opt|par|and|Note (?:over|left of|right of) [\w, ]+:) (.+)$/i;
const untitled = /^(?:end|else|autonumber|(?:participant|actor) \w+)$/;

const sequence: Reader = (written, reading) => {
  const [, from, to, said] = message.exec(written) ?? [];
  if (from !== undefined && to !== undefined && said !== undefined) {
    reading.line(from, to, said);
    reading.text(said);
    return true;
  }
  const [, words] = titled.exec(written) ?? [];
  if (words !== undefined) reading.text(words);
  return words !== undefined || untitled.test(written);
};

const change = /^(\[\*\]|\w+) --> (\[\*\]|\w+)(?:: (.+))?$/;

const state: Reader = (written, reading) => {
  if (around.test(written)) return true;
  const [, from, to, words] = change.exec(written) ?? [];
  if (from === undefined || to === undefined) return false;
  reading.box(from);
  reading.box(to);
  reading.line(from, to, words);
  return true;
};

const relation = /^(\w+) [|}][|o](?:--|\.\.)[|o][|{] (\w+) : (.+)$/;
const opening = /^(\w+) \{$/;
const columns = /^(\w+) (\w+)(?: [PFU]K)?(?: ".*")?$/;

const tables: Reader = (written, reading) => {
  const [, from, to, words] = relation.exec(written) ?? [];
  if (from !== undefined && to !== undefined && words !== undefined) {
    reading.box(from);
    reading.box(to);
    reading.line(from, to, unquoted(words));
    return true;
  }
  const [, table] = opening.exec(written) ?? [];
  if (table !== undefined) {
    reading.box(table);
    return true;
  }
  const [, type, column] = columns.exec(written) ?? [];
  if (type !== undefined && column !== undefined) {
    reading.text(type);
    reading.text(column);
    return true;
  }
  return written === "}";
};

const kinds = new Map<string, Reader>([
  ["flowchart", flowchart],
  ["sequenceDiagram", sequence],
  ["stateDiagram-v2", state],
  ["erDiagram", tables],
]);

/**
 * What the text of a diagram says, as far as our documents write it. It
 * refuses a line it does not know, so that nothing goes unseen: teach it the
 * line then, and look whether the drawing shows it.
 */
export function saidIn(source: string): Said {
  const [kind = "", ...written] = source
    .split("\n")
    .map((text) => text.trim())
    .filter((text) => text !== "" && !text.startsWith("%%"));
  const read = kinds.get(kind.split(" ")[0] ?? "");
  if (read === undefined) throw new Error(`No reader for "${kind}"`);
  const reading = new Reading();
  for (const text of written)
    if (!read(text, reading)) throw new Error(`Cannot read "${text}"`);
  return reading;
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
