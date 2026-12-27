import type { Effect, Scope } from "effect";
import { Context } from "effect";

/** A service, as `Context.Service` declares it. */
export type AnyService = Context.Key<any, any>;

type IdentifierOf<Services extends ReadonlyArray<AnyService>> =
  Services[number] extends infer Service
    ? Service extends Context.Key<infer Identifier, any>
      ? Identifier
      : never
    : never;

/** Which plugin is starting. What it adds is kept under this id. */
export class CurrentPlugin extends Context.Service<
  CurrentPlugin,
  { readonly id: string }
>()("@shikanime-studio/plugins/CurrentPlugin") {}

/**
 * A part of an app that can be switched on and off while the app runs. It is
 * made by `definePlugin`, which checks what this type no longer knows.
 */
export interface Plugin {
  readonly id: string;
  readonly needs: ReadonlyArray<AnyService>;
  readonly provides: ReadonlyArray<AnyService>;
  readonly start: Effect.Effect<unknown, unknown, any>;
}

export interface PluginOptions<
  Needs extends ReadonlyArray<AnyService>,
  Provides extends ReadonlyArray<AnyService>,
> {
  /** The same in every version: it is what people's settings remember. */
  readonly id: string;
  /** It is not started before all of these are there, and stops before they go. */
  readonly needs?: Needs;
  /** What it offers to others. `start` returns them, in a `Context`. */
  readonly provides?: Provides;
  /**
   * What is acquired here, with `Effect.acquireRelease` or by adding to an
   * `OpenList`, is released when the plugin stops. So are its scoped fibers.
   */
  readonly start: Effect.Effect<
    Provides extends readonly []
      ? unknown
      : Context.Context<IdentifierOf<Provides>>,
    unknown,
    CurrentPlugin | IdentifierOf<Needs> | Scope.Scope
  >;
}

/** The compiler refuses a `start` that uses a service that is not in `needs`. */
export function definePlugin<
  const Needs extends ReadonlyArray<AnyService> = [],
  const Provides extends ReadonlyArray<AnyService> = [],
>(options: PluginOptions<Needs, Provides>): Plugin {
  return {
    id: options.id,
    needs: options.needs ?? [],
    provides: options.provides ?? [],
    start: options.start,
  };
}
