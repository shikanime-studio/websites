/**
 * A picked folder with files in it, as far as sharing it goes, for tests: Node
 * has none, and nobody there to say yes.
 */
export class FakeFolder {
  readonly kind = "directory";
  readonly name: string;
  readonly #texts: Readonly<Record<string, string>>;
  /** Two handles can be of one folder. */
  readonly #entry: string;
  permission: PermissionState;

  constructor(
    name: string,
    texts: Readonly<Record<string, string>>,
    permission: PermissionState = "granted",
    entry: string = name,
  ) {
    this.name = name;
    this.#texts = texts;
    this.#entry = entry;
    this.permission = permission;
  }

  queryPermission = async () => this.permission;

  isSameEntry = async (other: FakeFolder) => other.#entry === this.#entry;

  readonly #file = (name: string) => ({
    ...{ kind: "file", name },
    getFile: async () =>
      new File([this.#texts[name] ?? ""], name, { lastModified: 1 }),
  });

  getFileHandle = async (name: string) => {
    if (Object.hasOwn(this.#texts, name)) return this.#file(name);
    throw new DOMException(name, "NotFoundError");
  };

  getDirectoryHandle = async (name: string) => {
    throw new DOMException(name, "NotFoundError");
  };

  async *values() {
    for (const name of Object.keys(this.#texts)) yield this.#file(name);
  }
}
