type Answer = Array<{ exit?: { _tag?: string; value?: unknown } }>;

/** Asks for what a page needs before it opens, on the server or in the browser. */
export async function pageData<T>(
  tag: "getCategories" | "getSessionUser",
): Promise<T> {
  if (import.meta.env.SSR) {
    const { getCategoriesRows, getSessionUserFor } = await import("./handlers");
    const value =
      tag === "getCategories"
        ? await getCategoriesRows()
        : await getSessionUserFor(new Headers());
    return value as T;
  }
  const res = await fetch("/rpc", {
    method: "POST",
    headers: { "content-type": "application/json" },
    // The server refuses a call that leaves out its headers, or that it has
    // nothing to pass.
    body: JSON.stringify([
      { _tag: "Request", id: "1", tag, payload: null, headers: [] },
    ]),
  });
  const [answer] = (await res.json()) as Answer;
  if (answer?.exit?._tag !== "Success") throw new Error(`${tag} failed`);
  return answer.exit.value as T;
}
