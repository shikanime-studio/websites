interface Binding {
  value: unknown;
  readonly constant: boolean;
  ready: boolean;
}

/** The names that a piece of code sees: its own, and those around it. */
export class Scope {
  readonly #names = new Map<string, Binding>();
  readonly #around: Scope | undefined;

  constructor(around?: Scope) {
    this.#around = around;
  }

  /** From here the name is this scope's, even before it has a value. */
  declare(name: string, constant: boolean): void {
    this.#names.set(name, { value: undefined, constant, ready: false });
  }

  start(name: string, value: unknown): void {
    const binding = this.#names.get(name);
    this.#names.set(name, {
      value,
      constant: binding?.constant ?? false,
      ready: true,
    });
  }

  has(name: string): boolean {
    return this.#names.has(name) || (this.#around?.has(name) ?? false);
  }

  read(name: string): unknown {
    return this.#find(name).value;
  }

  write(name: string, value: unknown): void {
    const binding = this.#find(name);
    if (binding.constant) throw new TypeError(`${name} is a constant`);
    binding.value = value;
  }

  /** The same names with values of their own, for the next round of a loop. */
  next(): Scope {
    const scope = new Scope(this.#around);
    for (const [name, binding] of this.#names) {
      scope.#names.set(name, { ...binding });
    }
    return scope;
  }

  #find(name: string): Binding {
    const binding = this.#names.get(name);
    if (binding === undefined) {
      if (this.#around !== undefined) return this.#around.#find(name);
      throw new ReferenceError(`${name} is not there for an effect`);
    }
    if (binding.ready) return binding;
    throw new ReferenceError(`${name} is used before it has a value`);
  }
}
