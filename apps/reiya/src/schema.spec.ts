import { faultsOfSchema } from "@shikanime-studio/config/tables";
import { expect, it } from "vitest";
import * as schema from "./schema";

/**
 * What was live before the apps agreed on one way, see AGENTS.md. Take a line out
 * when it is put right. Nothing new goes in.
 */
const before = [
  "categories is plural: name the table after one row",
  "categories.id numbers its rows: use an id of text",
  "makers is plural: name the table after one row",
  "makers.id numbers its rows: use an id of text",
  "users_to_makers is plural: name the table after one row",
  "users_to_makers.created_at is a time: keep it as a timestamp, in seconds",
  "users_to_makers.user_id does not say what happens when its row goes",
  "users_to_makers.maker_id does not say what happens when its row goes",
  "licenses is plural: name the table after one row",
  "licenses.id numbers its rows: use an id of text",
  "users_to_licenses is plural: name the table after one row",
  "users_to_licenses.created_at is a time: keep it as a timestamp, in seconds",
  "users_to_licenses.user_id does not say what happens when its row goes",
  "users_to_licenses.license_id does not say what happens when its row goes",
  "characters is plural: name the table after one row",
  "characters.id numbers its rows: use an id of text",
  "users_to_characters is plural: name the table after one row",
  "users_to_characters.created_at is a time: keep it as a timestamp, in seconds",
  "users_to_characters.user_id does not say what happens when its row goes",
  "users_to_characters.character_id does not say what happens when its row goes",
  "events is plural: name the table after one row",
  "events.id numbers its rows: use an id of text",
  "events.starts_at is a time: keep it as a timestamp, in seconds",
  "events.ends_at is a time: keep it as a timestamp, in seconds",
  "events_to_makers is plural: name the table after one row",
  "events_to_makers.event_id does not say what happens when its row goes",
  "events_to_makers.maker_id does not say what happens when its row goes",
  "items is plural: name the table after one row",
  "items.id numbers its rows: use an id of text",
  "items.maker_id does not say what happens when its row goes",
  "items_to_licenses is plural: name the table after one row",
  "items_to_licenses.item_id does not say what happens when its row goes",
  "items_to_licenses.license_id does not say what happens when its row goes",
  "votes is plural: name the table after one row",
  "votes.id numbers its rows: use an id of text",
  "votes.created_at is a time: keep it as a timestamp, in seconds",
  "votes.updated_at is a time: keep it as a timestamp, in seconds",
  "votes.user_id does not say what happens when its row goes",
  "votes.item_id does not say what happens when its row goes",
  "notifications is plural: name the table after one row",
  "notifications.id numbers its rows: use an id of text",
  "notifications.is_read says yes or no: say when, or name the states",
  "notifications.user_id does not say what happens when its row goes",
];

it("names and stores things as the other apps do", () => {
  expect(faultsOfSchema(schema)).toEqual(before);
});
