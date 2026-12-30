import { NobodyFound } from "@shikanime-studio/app/access/people";
import { Cause } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catalogs } from "../i18n/messages";
import {
  AccountsAway,
  AlreadyAnswered,
  Field,
  HandleTaken,
  InviteOver,
  NoPhotographer,
  NotAllowed,
  NotConnected,
  NotOffered,
  NotTakingRequests,
  ReiyaAway,
  SortieNotFound,
  TransfertAway,
  TransfertFull,
  Unfit,
} from "../rpc/contract";
import { FileNotSent } from "./delivery/send";
import { failureOf, isRefused } from "./failures";

const status = fc.option(fc.integer({ min: 400, max: 599 }));
const failures = fc.oneof(
  fc.constantFrom(
    new AccountsAway({ cause: "down" }),
    new AlreadyAnswered(),
    new HandleTaken(),
    new InviteOver(),
    new NobodyFound(),
    new NotAllowed(),
    new NotConnected(),
    new NotOffered(),
    new NotTakingRequests(),
    new ReiyaAway(),
    new SortieNotFound(),
    new TransfertAway({ cause: "down" }),
    new TransfertFull(),
  ),
  status.map((status) => new FileNotSent({ status })),
  fc
    .constantFrom("email" as const, "handle" as const)
    .map((asked) => new NoPhotographer({ asked })),
  fc.constantFrom(...Field.literals).map((field) => new Unfit({ field })),
);

describe("what went wrong", () => {
  it("has words in every language", async () => {
    await fc.assert(
      fc.property(failures, (failure) => {
        for (const words of Object.values(catalogs)) {
          expect(words[failureOf(failure)]).toMatch(/\S/);
        }
      }),
    );
  });

  it("asks for permission again only where it was refused", async () => {
    await fc.assert(
      fc.property(failures, (failure) => {
        const isMissing =
          failure._tag === "NotConnected" ||
          (failure._tag === "FileNotSent" && failure.status === 403);
        expect(isRefused(Cause.fail(failure))).toBe(isMissing);
      }),
    );
    expect(isRefused(Cause.die(new NotConnected()))).toBe(false);
  });
});
