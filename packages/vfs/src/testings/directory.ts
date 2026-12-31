/**
 * The File System API as the browser has it, over memory: Node has none. Like
 * the real one, it writes to a copy, which takes the file's place on `close`.
 */

type Child = FakeFile | FakeDirectory;

const refuse = (name: string) => new DOMException(name, name);

class FakeFile {
  readonly kind = "file";
  #file: File;
  #clock: () => number;

  constructor(
    readonly name: string,
    clock: () => number,
  ) {
    this.#clock = clock;
    this.#file = new File([], name, { lastModified: clock() });
  }

  getFile = async () => this.#file;

  createWritable = async (options?: FileSystemCreateWritableOptions) => {
    let copy = new Blob(options?.keepExistingData ? [this.#file] : []);
    let at = 0;
    return {
      write: async (given: Uint8Array<ArrayBuffer> | WriteParams) => {
        const isPlaced = "type" in given;
        const data = new Blob([(isPlaced ? given.data : given) ?? ""]);
        if (isPlaced) at = given.position ?? at;
        const end = at + data.size;
        copy = new Blob([copy.slice(0, at), data, copy.slice(end)]);
        at = end;
      },
      truncate: async (size: number) => {
        copy = copy.slice(0, size);
      },
      close: async () => {
        const lastModified = this.#clock();
        this.#file = new File([copy], this.name, { lastModified });
      },
      abort: async () => {},
    };
  };
}

class FakeDirectory {
  readonly kind = "directory";
  #children = new Map<string, Child>();

  constructor(
    readonly name: string,
    readonly clock: () => number,
  ) {}

  #get<K extends Child["kind"]>(kind: K, name: string, make: () => Child) {
    if (name === "") throw new TypeError("Name is not allowed.");
    const child = this.#children.get(name) ?? make();
    if (child.kind !== kind) throw refuse("TypeMismatchError");
    this.#children.set(name, child);
    return child as Extract<Child, { kind: K }>;
  }

  getFileHandle = async (name: string, options?: { create: boolean }) =>
    this.#get("file", name, () => {
      if (!options?.create) throw refuse("NotFoundError");
      return new FakeFile(name, this.clock);
    });

  getDirectoryHandle = async (name: string, options?: { create: boolean }) =>
    this.#get("directory", name, () => {
      if (!options?.create) throw refuse("NotFoundError");
      return new FakeDirectory(name, this.clock);
    });

  removeEntry = async (name: string) => {
    if (!this.#children.delete(name)) throw refuse("NotFoundError");
  };

  async *keys() {
    yield* this.#children.keys();
  }

  async *values() {
    yield* this.#children.values();
  }
}

/** An empty folder, whose clock moves with every write. */
export function fakeDirectory(): FileSystemDirectoryHandle {
  let time = 0;
  const directory = new FakeDirectory("", () => ++time);
  return directory as unknown as FileSystemDirectoryHandle;
}
