import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from "@shikanime-studio/transfert-sdk/details";
// @vitest-environment node
import { hashPassword } from "better-auth/crypto";
import { Redacted } from "effect";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { mayOpen, passFor } from "./link-pass";

// Hashing a password is slow on purpose.
vi.setConfig({ testTimeout: 60_000 });
const few = { numRuns: 12 };

const id = fc.stringMatching(/^[0-9a-z]{20}$/);
const secret = fc.string({ minLength: 1 });
const password = fc.string({
  minLength: MIN_PASSWORD_LENGTH,
  maxLength: MAX_PASSWORD_LENGTH,
  unit: "grapheme",
});
const nobody = () => Promise.resolve(null);
const withCookie = (name: string, value: string) =>
  new Headers({ cookie: `other=1; ${name}=${value}` });

const linkOf = async (id: string, password: string | null) => ({
  id,
  userId: "sender",
  isReceived: false,
  passwordHash: password === null ? null : await hashPassword(password),
});

describe("a link with a password", () => {
  it("opens with the pass that its password gives, and with no other", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[id, id, secret, password, password],
        async (id, otherId, secret, right, other) => {
          fc.pre(right !== other && id !== otherId);
          const link = await linkOf(id, right);
          expect(await passFor(Redacted.make(secret), link, other)).toBeNull();
          const pass = await passFor(Redacted.make(secret), link, right);
          const headers = withCookie(pass!.name, pass!.value);
          expect(
            await mayOpen(Redacted.make(secret), link, headers, nobody),
          ).toBe(true);

          // Neither for another server, nor another link, nor a new password.
          expect(
            await mayOpen(Redacted.make(`${secret}x`), link, headers, nobody),
          ).toBe(false);
          const next = { ...link, id: otherId };
          const moved = withCookie(`link-pass-${otherId}`, pass!.value);
          expect(
            await mayOpen(Redacted.make(secret), next, moved, nobody),
          ).toBe(false);
          const changed = await linkOf(id, right);
          expect(
            await mayOpen(Redacted.make(secret), changed, headers, nobody),
          ).toBe(false);
        },
      ),
      few,
    );
  });

  it("stays shut for what is no pass, and for everyone but its sender", async () => {
    const link = await linkOf("a".repeat(20), "a password");
    const name = `link-pass-${link.id}`;
    const value = fc.oneof(
      fc.stringMatching(/^[0-9a-f]{0,70}$/),
      fc.stringMatching(/^[\w%.-]{0,70}$/),
    );
    await fc.assert(
      fc.asyncProperty(value, fc.string(), async (value, viewer) => {
        const viewerOf = () => Promise.resolve({ id: viewer });
        expect(
          await mayOpen(
            Redacted.make("secret"),
            link,
            withCookie(name, value),
            viewerOf,
          ),
        ).toBe(viewer === link.userId);
      }),
    );
    expect(
      await mayOpen(Redacted.make("secret"), link, new Headers(), () =>
        Promise.resolve({ id: link.userId }),
      ),
    ).toBe(true);
  });
});

it("a link without a password opens for anyone, and has no pass", async () => {
  await fc.assert(
    fc.asyncProperty(id, secret, password, async (id, secret, tried) => {
      const link = await linkOf(id, null);
      expect(
        await mayOpen(Redacted.make(secret), link, new Headers(), nobody),
      ).toBe(true);
      expect(await passFor(Redacted.make(secret), link, tried)).toBeNull();
    }),
  );
});

it("what came by a request opens for who asked, and for nobody else", async () => {
  await fc.assert(
    fc.asyncProperty(
      ...[id, secret, fc.option(password), fc.string()],
      async (id, secret, password, viewer) => {
        const link = { ...(await linkOf(id, password)), isReceived: true };
        const pass =
          password && (await passFor(Redacted.make(secret), link, password));
        const headers = pass
          ? withCookie(pass.name, pass.value)
          : new Headers();
        const as = (id: string) => () => Promise.resolve({ id });
        expect(
          await mayOpen(Redacted.make(secret), link, headers, nobody),
        ).toBe(false);
        expect(
          await mayOpen(Redacted.make(secret), link, headers, as(viewer)),
        ).toBe(viewer === link.userId);
        expect(
          await mayOpen(Redacted.make(secret), link, headers, as(link.userId)),
        ).toBe(true);
      },
    ),
    few,
  );
});
