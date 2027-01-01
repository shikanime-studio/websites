import type { Duration } from "effect";
import type { Email } from "./email";
import { Context, Effect, Layer, Predicate, Ref, Schema } from "effect";
import { oneLine } from "./internal/one-line";
import { usualPatience } from "./usual";

/** This address takes no email from us. To try again changes nothing. */
export class Refused extends Schema.TaggedError<Refused>()("Refused", {
  /** What the service calls it. */
  code: Schema.String,
}) {}

/** The service did not take the email. Later it may. */
export class Unavailable extends Schema.TaggedError<Unavailable>()(
  "Unavailable",
  { code: Schema.String },
) {}

/** Sends emails. That one was taken does not say that it arrived. */
export class Mailer extends Context.Service<
  Mailer,
  {
    readonly send: (email: Email) => Effect.Effect<void, Refused | Unavailable>;
  }
>()("@shikanime-studio/email/Mailer") {}

/** The part of Cloudflare's binding `send_email` that is used. */
export interface Binding {
  readonly send: (email: {
    to: string;
    from: { name: string; email: string };
    replyTo?: string;
    subject: string;
    text: string;
    html: string;
    headers: Record<string, string>;
  }) => Promise<unknown>;
}

/** What Cloudflare says of an address, and not of itself or of us. */
const ofTheAddress = new Set([
  "E_RECIPIENT_NOT_ALLOWED",
  "E_RECIPIENT_PLAN_RESTRICTED",
  "E_RECIPIENT_SUPPRESSED",
]);

const codeOf = (error: unknown): string =>
  Predicate.hasProperty(error, "code") && typeof error.code === "string"
    ? error.code
    : "UNKNOWN";

/** Sends with Cloudflare Email Service. */
export const layerCloudflare = (
  binding: Binding,
  { patience = usualPatience }: { readonly patience?: Duration.Input } = {},
): Layer.Layer<Mailer> =>
  Layer.succeed(Mailer, {
    send: Effect.fn("Mailer.send")(function* ({
      to,
      from,
      replyTo,
      subject,
      text,
      html,
      unsubscribe,
    }: Email) {
      yield* Effect.tryPromise({
        try: () =>
          binding.send({
            to,
            from: { name: oneLine(from.name), email: from.email },
            ...(replyTo === undefined ? {} : { replyTo }),
            subject: oneLine(subject),
            text,
            html,
            headers: {
              // Keeps the answers of an absent person away.
              "Auto-Submitted": "auto-generated",
              ...(unsubscribe === undefined
                ? {}
                : {
                    "List-Unsubscribe": `<${unsubscribe}>`,
                    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                  }),
            },
          }),
        catch: (error) => {
          const code = codeOf(error);
          return ofTheAddress.has(code)
            ? new Refused({ code })
            : new Unavailable({ code });
        },
      }).pipe(
        Effect.timeoutOrElse({
          duration: patience,
          orElse: () => Effect.fail(new Unavailable({ code: "TIMEOUT" })),
        }),
      );
    }),
  });

/** Keeps what it is given in `sent`, for tests. */
export const layerMemory = (
  sent: Ref.Ref<ReadonlyArray<Email>>,
): Layer.Layer<Mailer> =>
  Layer.succeed(Mailer, {
    send: (email) => Ref.update(sent, (before) => [...before, email]),
  });
