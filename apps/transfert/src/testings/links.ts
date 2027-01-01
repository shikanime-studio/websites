import type { Details } from "@shikanime-studio/transfert-sdk/details";
import type { LinkSender } from "../lib/emails/link-email";
import type { Platform } from "./platform";
import { findTransfer, reserveTransfer } from "../lib/transfer-store";
import { newPerson, storesOf } from "./platform";

/** Someone new, who sends links. */
export async function newSender(platform: Platform): Promise<LinkSender> {
  const { id, name, email } = await newPerson(platform, "Mika");
  return { person: id, name, email };
}

/** A new link of theirs, with one file, and the database that it is in. */
export async function newLink(
  platform: Platform,
  sender: LinkSender,
  said?: Details,
) {
  const store = storesOf(platform);
  const { db } = store;
  const files = [{ filename: "a.jpg", size: 1 }];
  const made = await reserveTransfer(store, sender.person, files, {
    ...{ most: 1000, mostOfAll: 1000 ** 4 },
    details: said,
  });
  const link =
    typeof made === "string" ? null : await findTransfer(db, made.id);
  if (!link) throw new Error("There is no link");
  return { db, link };
}
