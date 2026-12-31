import type { Model, Reply, Turn } from "../model";
import { Effect } from "effect";

/** A model that says what it was told to say, and keeps what it was asked. */
export function scripted(replies: ReadonlyArray<Model["reply"] | Reply>): {
  readonly model: Model;
  readonly turns: ReadonlyArray<Turn>;
} {
  const turns: Array<Turn> = [];
  const reply: Model["reply"] = (turn) =>
    Effect.suspend(() => {
      const next = replies[turns.length];
      turns.push(turn);
      if (next === undefined) return Effect.succeed({ text: "", calls: [] });
      return typeof next === "function" ? next(turn) : Effect.succeed(next);
    });
  return { model: { id: "scripted", reply }, turns };
}
