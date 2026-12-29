ALTER TABLE `series` RENAME TO `series_before`;
--> statement-breakpoint
ALTER TABLE `sortie_cast` RENAME TO `sortie_cast_before`;
--> statement-breakpoint
ALTER TABLE `sortie_busy` RENAME TO `sortie_busy_before`;
--> statement-breakpoint
CREATE TABLE `sortie` (
    `id` text PRIMARY KEY NOT NULL,
    `title` text NOT NULL,
    `description` text,
    `status` text DEFAULT 'requested' NOT NULL,
    `photographer_id` text NOT NULL,
    `client_id` text NOT NULL,
    `character_name` text,
    `shooting_date` text,
    `timezone` text DEFAULT 'Europe/Paris' NOT NULL,
    `location_name` text,
    `location_query` text,
    `location_lat` real,
    `location_lng` real,
    `share_token` text NOT NULL,
    `invitees` text DEFAULT '[]' NOT NULL,
    `kind` text DEFAULT 'shoot' NOT NULL,
    `window_start` text,
    `window_days` integer DEFAULT 14 NOT NULL,
    `duration_minutes` integer DEFAULT 120 NOT NULL,
    `date_chosen_at` integer,
    `event_id` text,
    `event_link` text,
    `convention_slug` text,
    `delivery_ready_at` integer,
    `created_at` integer NOT NULL,
    `updated_at` integer NOT NULL,
    FOREIGN KEY (`photographer_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION,
    FOREIGN KEY (`client_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `sortie` (
    `id`,
    `title`,
    `description`,
    `status`,
    `photographer_id`,
    `client_id`,
    `character_name`,
    `shooting_date`,
    `timezone`,
    `location_name`,
    `location_query`,
    `location_lat`,
    `location_lng`,
    `share_token`,
    `invitees`,
    `kind`,
    `window_start`,
    `window_days`,
    `duration_minutes`,
    `date_chosen_at`,
    `event_id`,
    `event_link`,
    `convention_slug`,
    `delivery_ready_at`,
    `created_at`,
    `updated_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    `title`,
    NULLIF(`description`, '') AS `description`,
    `status`,
    `photographer_id`,
    `client_id`,
    NULLIF(`character_name`, '') AS `character_name`,
    `shooting_date`,
    `timezone`,
    NULLIF(`location_name`, '') AS `location_name`,
    NULLIF(`location_query`, '') AS `location_query`,
    `location_lat`,
    `location_lng`,
    COALESCE(`share_token`, LOWER(HEX(RANDOMBLOB(12)))) AS `share_token`,
    `invitees`,
    `kind`,
    `window_start`,
    `window_days`,
    `duration_minutes`,
    `date_chosen_at`,
    `event_id`,
    `event_link`,
    `convention_slug`,
    `delivery_ready_at`,
    `created_at`,
    `updated_at`
FROM `sorties`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `series` (
    `id` text PRIMARY KEY NOT NULL,
    `name` text NOT NULL,
    `created_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `series` (`id`, `name`, `created_at`)
SELECT
    CAST(`id` AS text) AS `id`,
    `name`,
    `created_at`
FROM `series_before`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `character` (
    `id` text PRIMARY KEY NOT NULL,
    `name` text NOT NULL,
    `series_id` text,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`series_id`) REFERENCES `series` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `character` (`id`, `name`, `series_id`, `created_at`)
SELECT
    CAST(`id` AS text) AS `id`,
    `name`,
    CAST(`series_id` AS text) AS `series_id`,
    `created_at`
FROM `characters`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `sortie_character` (
    `sortie_id` text NOT NULL,
    `character_id` text NOT NULL,
    `position` integer DEFAULT 0 NOT NULL,
    PRIMARY KEY (`sortie_id`, `character_id`),
    FOREIGN KEY (`sortie_id`) REFERENCES `sortie` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`character_id`) REFERENCES `character` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `sortie_character` (`sortie_id`, `character_id`, `position`)
SELECT
    CAST(`sortie_id` AS text) AS `sortie_id`,
    CAST(`character_id` AS text) AS `character_id`,
    `position`
FROM `sortie_characters`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `sortie_attendee` (
    `sortie_id` text NOT NULL,
    `user_id` text NOT NULL,
    `created_at` integer DEFAULT (UNIXEPOCH()) NOT NULL,
    PRIMARY KEY (`sortie_id`, `user_id`),
    FOREIGN KEY (`sortie_id`) REFERENCES `sortie` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `sortie_attendee` (`sortie_id`, `user_id`, `created_at`)
SELECT
    CAST(`sortie_id` AS text) AS `sortie_id`,
    `user_id`,
    CASE
        WHEN TYPEOF(`created_at`) = 'text' THEN UNIXEPOCH(`created_at`) ELSE
            `created_at`
    END AS `created_at`
FROM `sortie_attendees`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `sortie_location` (
    `id` text PRIMARY KEY NOT NULL,
    `sortie_id` text NOT NULL,
    `user_id` text NOT NULL,
    `lat` real NOT NULL,
    `lng` real NOT NULL,
    `accuracy` real,
    `created_at` integer DEFAULT (UNIXEPOCH()) NOT NULL,
    FOREIGN KEY (`sortie_id`) REFERENCES `sortie` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `sortie_location` (
    `id`, `sortie_id`, `user_id`, `lat`, `lng`, `accuracy`, `created_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    CAST(`sortie_id` AS text) AS `sortie_id`,
    `user_id`,
    `lat`,
    `lng`,
    `accuracy`,
    CASE
        WHEN TYPEOF(`created_at`) = 'text' THEN UNIXEPOCH(`created_at`) ELSE
            `created_at`
    END AS `created_at`
FROM `sortie_locations`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `sortie_cast` (
    `id` text PRIMARY KEY NOT NULL,
    `sortie_id` text NOT NULL,
    `role` text NOT NULL,
    `user_id` text,
    `display_name` text,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`sortie_id`) REFERENCES `sortie` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE SET NULL
);
--> statement-breakpoint
INSERT INTO `sortie_cast` (
    `id`, `sortie_id`, `role`, `user_id`, `display_name`, `created_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    CAST(`sortie_id` AS text) AS `sortie_id`,
    `role`,
    `user_id`,
    NULLIF(`display_name`, '') AS `display_name`,
    `created_at`
FROM `sortie_cast_before`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `sortie_invite` (
    `id` text PRIMARY KEY NOT NULL,
    `sortie_id` text NOT NULL,
    `token` text NOT NULL,
    `role` text NOT NULL,
    `label` text,
    `expires_at` integer,
    `revoked_at` integer,
    `created_by` text NOT NULL,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`sortie_id`) REFERENCES `sortie` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`created_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `sortie_invite` (
    `id`,
    `sortie_id`,
    `token`,
    `role`,
    `label`,
    `expires_at`,
    `revoked_at`,
    `created_by`,
    `created_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    CAST(`sortie_id` AS text) AS `sortie_id`,
    `token`,
    `role`,
    NULLIF(`label`, '') AS `label`,
    `expires_at`,
    `revoked_at`,
    `created_by`,
    `created_at`
FROM `sortie_invites`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `sortie_photo` (
    `id` text PRIMARY KEY NOT NULL,
    `sortie_id` text NOT NULL,
    `object_key` text NOT NULL,
    `content_type` text NOT NULL,
    `size` integer NOT NULL,
    `uploaded_by` text NOT NULL,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`sortie_id`) REFERENCES `sortie` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`uploaded_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `sortie_photo` (
    `id`,
    `sortie_id`,
    `object_key`,
    `content_type`,
    `size`,
    `uploaded_by`,
    `created_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    CAST(`sortie_id` AS text) AS `sortie_id`,
    `object_key`,
    `content_type`,
    `size`,
    `uploaded_by`,
    `created_at`
FROM `sortie_photos`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `sortie_calendar` (
    `id` text PRIMARY KEY NOT NULL,
    `sortie_id` text NOT NULL,
    `user_id` text NOT NULL,
    `read_at` integer,
    `failed_at` integer,
    FOREIGN KEY (`sortie_id`) REFERENCES `sortie` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `sortie_calendar` (
    `id`, `sortie_id`, `user_id`, `read_at`, `failed_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    CAST(`sortie_id` AS text) AS `sortie_id`,
    `user_id`,
    `read_at`,
    CASE WHEN `failed` THEN UNIXEPOCH() END AS `failed_at`
FROM `sortie_calendars`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `sortie_busy` (
    `id` text PRIMARY KEY NOT NULL,
    `calendar_id` text NOT NULL,
    `starts_at` integer NOT NULL,
    `ends_at` integer NOT NULL,
    `first_seen_at` integer NOT NULL,
    FOREIGN KEY (`calendar_id`) REFERENCES `sortie_calendar` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `sortie_busy` (
    `id`, `calendar_id`, `starts_at`, `ends_at`, `first_seen_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    CAST(`calendar_id` AS text) AS `calendar_id`,
    `starts_at` / 1000 AS `starts_at`,
    `ends_at` / 1000 AS `ends_at`,
    `first_seen_at`
FROM `sortie_busy_before`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `sortie_delivery` (
    `id` text PRIMARY KEY NOT NULL,
    `sortie_id` text NOT NULL,
    `transfer_id` text NOT NULL,
    `sent_by` text NOT NULL,
    `file_count` integer NOT NULL,
    `size` integer NOT NULL,
    `created_at` integer NOT NULL,
    `expires_at` integer NOT NULL,
    `ready_at` integer,
    FOREIGN KEY (`sortie_id`) REFERENCES `sortie` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`sent_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `sortie_delivery` (
    `id`,
    `sortie_id`,
    `transfer_id`,
    `sent_by`,
    `file_count`,
    `size`,
    `created_at`,
    `expires_at`,
    `ready_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    CAST(`sortie_id` AS text) AS `sortie_id`,
    `transfer_id`,
    `sent_by`,
    `file_count`,
    `size`,
    `created_at`,
    `expires_at`,
    `ready_at`
FROM `sortie_deliveries`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `sortie_folder` (
    `sortie_id` text PRIMARY KEY NOT NULL,
    `project_id` text NOT NULL,
    `made_by` text NOT NULL,
    `seats` text DEFAULT '[]' NOT NULL,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`sortie_id`) REFERENCES `sortie` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`made_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `sortie_folder` (
    `sortie_id`, `project_id`, `made_by`, `seats`, `created_at`
)
SELECT
    CAST(`sortie_id` AS text) AS `sortie_id`,
    `project_id`,
    `made_by`,
    `seats`,
    `created_at`
FROM `sortie_folders`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `notification` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `type` text NOT NULL,
    `title` text NOT NULL,
    `message` text NOT NULL,
    `related_id` text,
    `related_type` text,
    `read_at` integer,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `notification` (
    `id`,
    `user_id`,
    `type`,
    `title`,
    `message`,
    `related_id`,
    `related_type`,
    `read_at`,
    `created_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    `user_id`,
    `type`,
    `title`,
    `message`,
    CAST(`related_id` AS text) AS `related_id`,
    `related_type`,
    CASE WHEN `is_read` THEN `created_at` END AS `read_at`,
    `created_at`
FROM `notifications`
ORDER BY rowid;
--> statement-breakpoint
CREATE TABLE `photographer_profile` (
    `user_id` text PRIMARY KEY NOT NULL,
    `slug` text NOT NULL,
    `headline` text,
    `bio` text,
    `location` text,
    `instagram` text,
    `links` text DEFAULT '[]' NOT NULL,
    `requests` text DEFAULT 'open' NOT NULL,
    `updated_at` integer DEFAULT (UNIXEPOCH()) NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `photographer_profile` (
    `user_id`,
    `slug`,
    `headline`,
    `bio`,
    `location`,
    `instagram`,
    `links`,
    `requests`,
    `updated_at`
)
SELECT
    `user_id`,
    `slug`,
    NULLIF(`headline`, '') AS `headline`,
    NULLIF(`bio`, '') AS `bio`,
    NULLIF(`location`, '') AS `location`,
    NULLIF(`instagram`, '') AS `instagram`,
    `links`,
    CASE WHEN `accept_requests` THEN 'open' ELSE 'closed' END AS `requests`,
    CASE
        WHEN TYPEOF(`updated_at`) = 'text' THEN UNIXEPOCH(`updated_at`) ELSE
            `updated_at`
    END AS `updated_at`
FROM `photographer_profiles`
ORDER BY rowid;
--> statement-breakpoint
DROP TABLE `photographer_profiles`;
--> statement-breakpoint
DROP TABLE `notifications`;
--> statement-breakpoint
DROP TABLE `sortie_folders`;
--> statement-breakpoint
DROP TABLE `sortie_deliveries`;
--> statement-breakpoint
DROP TABLE `sortie_busy_before`;
--> statement-breakpoint
DROP TABLE `sortie_calendars`;
--> statement-breakpoint
DROP TABLE `sortie_photos`;
--> statement-breakpoint
DROP TABLE `sortie_invites`;
--> statement-breakpoint
DROP TABLE `sortie_cast_before`;
--> statement-breakpoint
DROP TABLE `sortie_locations`;
--> statement-breakpoint
DROP TABLE `sortie_attendees`;
--> statement-breakpoint
DROP TABLE `sortie_characters`;
--> statement-breakpoint
DROP TABLE `characters`;
--> statement-breakpoint
DROP TABLE `series_before`;
--> statement-breakpoint
DROP TABLE `sorties`;
--> statement-breakpoint
CREATE UNIQUE INDEX `character_name` ON `character` (`name`, `series_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `character_name_alone` ON `character` (`name`)
WHERE series_id IS null;
--> statement-breakpoint
CREATE INDEX `character_series` ON `character` (`series_id`);
--> statement-breakpoint
CREATE INDEX `notification_user` ON `notification` (`user_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `photographer_profile_slug` ON `photographer_profile` (
    `slug`
);
--> statement-breakpoint
CREATE UNIQUE INDEX `series_name` ON `series` (`name`);
--> statement-breakpoint
CREATE INDEX `sortie_busy_calendar` ON `sortie_busy` (`calendar_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_calendar_user` ON `sortie_calendar` (
    `sortie_id`, `user_id`
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_cast_user` ON `sortie_cast` (
    `sortie_id`, `role`, `user_id`
);
--> statement-breakpoint
CREATE INDEX `sortie_cast_sortie` ON `sortie_cast` (`sortie_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_delivery_transfer` ON `sortie_delivery` (
    `transfer_id`
);
--> statement-breakpoint
CREATE INDEX `sortie_delivery_sortie` ON `sortie_delivery` (`sortie_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_invite_token` ON `sortie_invite` (`token`);
--> statement-breakpoint
CREATE INDEX `sortie_invite_sortie` ON `sortie_invite` (`sortie_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_location_user` ON `sortie_location` (
    `sortie_id`, `user_id`
);
--> statement-breakpoint
CREATE INDEX `sortie_photo_sortie` ON `sortie_photo` (`sortie_id`);
--> statement-breakpoint
CREATE INDEX `sortie_photographer` ON `sortie` (`photographer_id`);
--> statement-breakpoint
CREATE INDEX `sortie_client` ON `sortie` (`client_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_share_token` ON `sortie` (`share_token`);
