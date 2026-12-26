ALTER TABLE `commissions` ADD `kind` text DEFAULT 'shoot' NOT NULL;
--> statement-breakpoint
ALTER TABLE `commissions` ADD `window_start` text;
--> statement-breakpoint
ALTER TABLE `commissions` ADD `window_days` integer DEFAULT 14 NOT NULL;
--> statement-breakpoint
ALTER TABLE `commissions` ADD `duration_minutes` integer DEFAULT 120 NOT NULL;
--> statement-breakpoint
ALTER TABLE `commissions` ADD `date_chosen_at` integer;
--> statement-breakpoint
ALTER TABLE `commissions` ADD `event_id` text;
--> statement-breakpoint
ALTER TABLE `commissions` ADD `event_link` text;
--> statement-breakpoint
CREATE TABLE `sortie_calendars` (
    `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    `commission_id` integer NOT NULL,
    `user_id` text NOT NULL,
    `read_at` integer,
    `failed` integer DEFAULT false NOT NULL,
    FOREIGN KEY (`commission_id`) REFERENCES `commissions` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_calendars_unique_idx` ON `sortie_calendars` (
    `commission_id`, `user_id`
);
--> statement-breakpoint
CREATE TABLE `sortie_busy` (
    `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    `calendar_id` integer NOT NULL,
    `starts_at` integer NOT NULL,
    `ends_at` integer NOT NULL,
    `first_seen_at` integer NOT NULL,
    FOREIGN KEY (`calendar_id`) REFERENCES `sortie_calendars` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `sortie_busy_calendar_idx` ON `sortie_busy` (`calendar_id`);
