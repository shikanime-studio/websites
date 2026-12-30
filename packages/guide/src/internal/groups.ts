export interface Grouped {
  readonly path: string;
  readonly group?: string | undefined;
}

/** Pages that follow each other and are about the same. */
export interface Group<P> {
  /** Nothing for pages that stand for themselves. */
  readonly name: string | undefined;
  readonly pages: readonly P[];
}

/** The pages under what they are about, in the order they are read. */
export function inGroups<P extends Grouped>(pages: readonly P[]): Group<P>[] {
  return pages.reduce<Group<P>[]>((groups, page) => {
    const last = groups.at(-1);
    return last && last.name === page.group
      ? [
          ...groups.slice(0, -1),
          { name: last.name, pages: [...last.pages, page] },
        ]
      : [...groups, { name: page.group, pages: [page] }];
  }, []);
}
