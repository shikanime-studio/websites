import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";

const Word = /^[a-z]{4,9}$/;
const Region = /^(?:Feedback|New ticket)$/;
const Ask = /^What do you (?:think of|want to tell us)/;
const Send = /^Send/;
const Address = /^Your email/;

/** Something that nobody else wrote, to find it by. */
export const sentence = (what: string) =>
  generated(
    what,
    fc
      .array(fc.stringMatching(Word), { minLength: 4, maxLength: 6 })
      .map((words) => words.join(" ")),
  );

/** The form, which is the same in every app but for its words. */
export const formOf = (page: Page) => {
  const form = page.getByRole("region", { name: Region });
  return {
    box: form.getByRole("textbox", { name: Ask }),
    email: form.getByRole("textbox", { name: Address }),
    send: form.getByRole("button", { name: Send }),
    arrived: form.getByText("Thank you. It reached us"),
    again: form.getByRole("button", { name: "Write another" }),
    form,
    failed: form.getByRole("alert"),
  };
};

/** Writes once the page is alive: what is typed before that is lost. */
export async function write(page: Page, message: string) {
  const { box, send } = formOf(page);
  await expect(async () => {
    await box.fill("");
    await box.fill(message);
    await expect(send).toBeEnabled({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
}
