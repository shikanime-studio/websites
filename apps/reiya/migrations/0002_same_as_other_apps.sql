CREATE TABLE `category` (
    `id` text PRIMARY KEY NOT NULL,
    `name` text NOT NULL,
    `icon` text NOT NULL
);
--> statement-breakpoint
INSERT INTO `category` (`id`, `name`, `icon`)
SELECT
    CAST(`id` AS text) AS `id`,
    `name`,
    `icon`
FROM `categories`;
--> statement-breakpoint
CREATE TABLE `maker` (
    `id` text PRIMARY KEY NOT NULL,
    `name` text NOT NULL,
    `description` text,
    `avatar_image_url` text,
    `avatar_image_width` integer DEFAULT 0,
    `avatar_image_height` integer DEFAULT 0,
    `cover_image_url` text,
    `cover_image_width` integer DEFAULT 0,
    `cover_image_height` integer DEFAULT 0,
    `links` text DEFAULT '[]' NOT NULL,
    `created_at` integer NOT NULL,
    `updated_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `maker` (
    `id`,
    `name`,
    `description`,
    `avatar_image_url`,
    `avatar_image_width`,
    `avatar_image_height`,
    `cover_image_url`,
    `cover_image_width`,
    `cover_image_height`,
    `links`,
    `created_at`,
    `updated_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    `name`,
    `description`,
    `avatar_image_url`,
    `avatar_image_width`,
    `avatar_image_height`,
    `cover_image_url`,
    `cover_image_width`,
    `cover_image_height`,
    `links`,
    `created_at`,
    `updated_at`
FROM `makers`;
--> statement-breakpoint
CREATE TABLE `license` (
    `id` text PRIMARY KEY NOT NULL,
    `name` text NOT NULL,
    `description` text NOT NULL,
    `image_url` text NOT NULL,
    `image_width` integer DEFAULT 0 NOT NULL,
    `image_height` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
INSERT INTO `license` (
    `id`, `name`, `description`, `image_url`, `image_width`, `image_height`
)
SELECT
    CAST(`id` AS text) AS `id`,
    `name`,
    `description`,
    `image_url`,
    `image_width`,
    `image_height`
FROM `licenses`;
--> statement-breakpoint
CREATE TABLE `character` (
    `id` text PRIMARY KEY NOT NULL,
    `name` text NOT NULL,
    `description` text NOT NULL,
    `image_url` text NOT NULL,
    `image_width` integer DEFAULT 0 NOT NULL,
    `image_height` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
INSERT INTO `character` (
    `id`, `name`, `description`, `image_url`, `image_width`, `image_height`
)
SELECT
    CAST(`id` AS text) AS `id`,
    `name`,
    `description`,
    `image_url`,
    `image_width`,
    `image_height`
FROM `characters`;
--> statement-breakpoint
CREATE TABLE `event` (
    `id` text PRIMARY KEY NOT NULL,
    `slug` text NOT NULL,
    `name` text NOT NULL,
    `description` text NOT NULL,
    `image_url` text,
    `image_width` integer DEFAULT 0 NOT NULL,
    `image_height` integer DEFAULT 0 NOT NULL,
    `starts_on` text NOT NULL,
    `ends_on` text NOT NULL,
    `location` text,
    `timezone` text,
    `location_lat` real,
    `location_lng` real,
    `event_type` text,
    `website_url` text,
    `created_at` integer NOT NULL,
    `updated_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `event` (
    `id`,
    `slug`,
    `name`,
    `description`,
    `image_url`,
    `image_width`,
    `image_height`,
    `starts_on`,
    `ends_on`,
    `location`,
    `timezone`,
    `location_lat`,
    `location_lng`,
    `event_type`,
    `website_url`,
    `created_at`,
    `updated_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    `slug`,
    `name`,
    `description`,
    NULLIF(`image_url`, '') AS `image_url`,
    `image_width`,
    `image_height`,
    COALESCE(DATE(`starts_at`), `starts_at`) AS `starts_on`,
    COALESCE(DATE(`ends_at`), `ends_at`) AS `ends_on`,
    `location`,
    `timezone`,
    `location_lat`,
    `location_lng`,
    `event_type`,
    `website_url`,
    `created_at`,
    `updated_at`
FROM `events`;
--> statement-breakpoint
CREATE TABLE `item` (
    `id` text PRIMARY KEY NOT NULL,
    `name` text NOT NULL,
    `description` text,
    `image_urls` text DEFAULT '[]' NOT NULL,
    `category` text,
    `price_range` text,
    `availability_status` text DEFAULT 'available',
    `maker_id` text,
    `created_at` integer NOT NULL,
    `updated_at` integer NOT NULL,
    FOREIGN KEY (`maker_id`) REFERENCES `maker` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE SET NULL
);
--> statement-breakpoint
INSERT INTO `item` (
    `id`,
    `name`,
    `description`,
    `image_urls`,
    `category`,
    `price_range`,
    `availability_status`,
    `maker_id`,
    `created_at`,
    `updated_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    `name`,
    `description`,
    `image_urls`,
    `category`,
    `price_range`,
    `availability_status`,
    CAST(`maker_id` AS text) AS `maker_id`,
    `created_at`,
    `updated_at`
FROM `items`;
--> statement-breakpoint
CREATE TABLE `user_maker` (
    `user_id` text NOT NULL,
    `maker_id` text NOT NULL,
    `created_at` integer DEFAULT (UNIXEPOCH()) NOT NULL,
    PRIMARY KEY (`user_id`, `maker_id`),
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`maker_id`) REFERENCES `maker` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `user_maker` (`user_id`, `maker_id`, `created_at`)
SELECT
    `user_id`,
    CAST(`maker_id` AS text) AS `maker_id`,
    COALESCE(UNIXEPOCH(`created_at`), 0) AS `created_at`
FROM `users_to_makers`;
--> statement-breakpoint
CREATE TABLE `user_license` (
    `user_id` text NOT NULL,
    `license_id` text NOT NULL,
    `created_at` integer DEFAULT (UNIXEPOCH()) NOT NULL,
    PRIMARY KEY (`user_id`, `license_id`),
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`license_id`) REFERENCES `license` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `user_license` (`user_id`, `license_id`, `created_at`)
SELECT
    `user_id`,
    CAST(`license_id` AS text) AS `license_id`,
    COALESCE(UNIXEPOCH(`created_at`), 0) AS `created_at`
FROM `users_to_licenses`;
--> statement-breakpoint
CREATE TABLE `user_character` (
    `user_id` text NOT NULL,
    `character_id` text NOT NULL,
    `created_at` integer DEFAULT (UNIXEPOCH()) NOT NULL,
    PRIMARY KEY (`user_id`, `character_id`),
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`character_id`) REFERENCES `character` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `user_character` (`user_id`, `character_id`, `created_at`)
SELECT
    `user_id`,
    CAST(`character_id` AS text) AS `character_id`,
    COALESCE(UNIXEPOCH(`created_at`), 0) AS `created_at`
FROM `users_to_characters`;
--> statement-breakpoint
CREATE TABLE `event_maker` (
    `event_id` text NOT NULL,
    `maker_id` text NOT NULL,
    PRIMARY KEY (`event_id`, `maker_id`),
    FOREIGN KEY (`event_id`) REFERENCES `event` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`maker_id`) REFERENCES `maker` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `event_maker` (`event_id`, `maker_id`)
SELECT
    CAST(`event_id` AS text) AS `event_id`,
    CAST(`maker_id` AS text) AS `maker_id`
FROM `events_to_makers`;
--> statement-breakpoint
CREATE TABLE `item_license` (
    `item_id` text NOT NULL,
    `license_id` text NOT NULL,
    PRIMARY KEY (`item_id`, `license_id`),
    FOREIGN KEY (`item_id`) REFERENCES `item` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`license_id`) REFERENCES `license` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `item_license` (`item_id`, `license_id`)
SELECT
    CAST(`item_id` AS text) AS `item_id`,
    CAST(`license_id` AS text) AS `license_id`
FROM `items_to_licenses`;
--> statement-breakpoint
CREATE TABLE `vote` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `item_id` text NOT NULL,
    `type` text NOT NULL,
    `created_at` integer DEFAULT (UNIXEPOCH()) NOT NULL,
    `updated_at` integer DEFAULT (UNIXEPOCH()) NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`item_id`) REFERENCES `item` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `vote` (
    `id`, `user_id`, `item_id`, `type`, `created_at`, `updated_at`
)
SELECT
    CAST(`id` AS text) AS `id`,
    `user_id`,
    CAST(`item_id` AS text) AS `item_id`,
    `type`,
    COALESCE(UNIXEPOCH(`created_at`), 0) AS `created_at`,
    COALESCE(UNIXEPOCH(`updated_at`), 0) AS `updated_at`
FROM `votes`;
--> statement-breakpoint
CREATE TABLE `notification` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text,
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
FROM `notifications`;
--> statement-breakpoint
CREATE UNIQUE INDEX `category_name_unique` ON `category` (`name`);
--> statement-breakpoint
CREATE UNIQUE INDEX `event_slug_unique` ON `event` (`slug`);
--> statement-breakpoint
DROP TABLE `notifications`;
--> statement-breakpoint
DROP TABLE `votes`;
--> statement-breakpoint
DROP TABLE `items_to_licenses`;
--> statement-breakpoint
DROP TABLE `events_to_makers`;
--> statement-breakpoint
DROP TABLE `users_to_characters`;
--> statement-breakpoint
DROP TABLE `users_to_licenses`;
--> statement-breakpoint
DROP TABLE `users_to_makers`;
--> statement-breakpoint
DROP TABLE `items`;
--> statement-breakpoint
DROP TABLE `events`;
--> statement-breakpoint
DROP TABLE `characters`;
--> statement-breakpoint
DROP TABLE `licenses`;
--> statement-breakpoint
DROP TABLE `makers`;
--> statement-breakpoint
DROP TABLE `categories`;
