import { faultsOfSchema } from "@shikanime-studio/config/tables";
import { expect, it } from "vitest";
import * as schema from "./schema";

/**
 * What was live before the apps agreed on one way, see AGENTS.md. Take a line out
 * when it is put right. Nothing new goes in.
 */
const before = [
  "transfer.object_key is empty when missing: make it null",
  "transfer.title is empty when missing: make it null",
  "transfer.user_id does not say what happens when its row goes",
  "drive_entry.revision is empty when missing: make it null",
  "drive_entry.modified_at is a time: keep it as a timestamp, in seconds",
  "drive_entry.deleted_at is a time: keep it as a timestamp, in seconds",
  "drive_entry.project is empty when missing: make it null",
  "drive_entry.added_by is empty when missing: make it null",
  "drive_entry.added_by is a person: point it at the table of users",
  "drive_entry.user_id does not say what happens when its row goes",
  "drive_upload.created_at is a time: keep it as a timestamp, in seconds",
  "drive_upload.project is empty when missing: make it null",
  "drive_upload.added_by is empty when missing: make it null",
  "drive_upload.added_by is a person: point it at the table of users",
  "drive_upload.user_id does not say what happens when its row goes",
];

it("names and stores things as the other apps do", () => {
  expect(faultsOfSchema(schema)).toEqual(before);
});
