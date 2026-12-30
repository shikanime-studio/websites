import { RegistryProvider } from "@effect/atom-react";
import { initial, isInitial, success } from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { useCardResult } from "./useCardResult";

const waiting = make(initial<ReadonlyArray<string>, never>(true));
const answered = make(success<ReadonlyArray<string>, never>(["Silk"]));

function Cards({ atom }: { atom: typeof waiting | typeof answered }) {
  const result = useCardResult<string>(atom);
  return <p>{isInitial(result) ? "Loading" : "Cards"}</p>;
}

const page = (atom: typeof waiting | typeof answered) => (
  <RegistryProvider>
    <Cards atom={atom} />
  </RegistryProvider>
);

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

it("starts from what the server sent, even if the cards came first", async () => {
  const container = document.createElement("div");
  container.innerHTML = renderToString(page(waiting));
  expect(container.textContent).toBe("Loading");

  const onRecoverableError = vi.fn();
  const root = await act(() =>
    hydrateRoot(container, page(answered), { onRecoverableError }),
  );

  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(container.textContent).toBe("Cards");
  act(() => root.unmount());
});
