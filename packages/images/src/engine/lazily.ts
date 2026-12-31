/** Makes something the first time it is asked for, and then keeps it. */
export function lazily<A extends object>(make: () => A): () => A {
  let made: A | undefined;
  return () => (made ??= make());
}
