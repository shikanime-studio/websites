/** What an address keeps of a title: letters, marks, digits, `_`, `-`, space. */
const dropped = /[^\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\- ]/gu;

/**
 * Gives each title of a page its id, written as GitHub writes it, so that a link
 * to a part of a file leads there on both.
 */
export function headingIds(): (title: string) => string {
  const taken = new Map<string, number>();
  return (title) => {
    const plain = title
      .toLowerCase()
      .replaceAll(dropped, "")
      .replaceAll(" ", "-");
    let id = plain;
    let count = taken.get(plain) ?? 0;
    while (taken.has(id)) {
      count += 1;
      id = `${plain}-${count}`;
    }
    taken.set(plain, count);
    taken.set(id, taken.get(id) ?? 0);
    return id;
  };
}
