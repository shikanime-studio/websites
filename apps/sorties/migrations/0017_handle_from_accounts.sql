-- The handle is kept by Accounts now. What stays here is a copy of it, which
-- may be missing.
CREATE TABLE `__new_photographer_profile` (
    `user_id` text PRIMARY KEY NOT NULL,
    `handle` text,
    `headline` text,
    `bio` text,
    `location` text,
    `instagram_handle` text,
    `links` text DEFAULT '[]' NOT NULL,
    `request_policy` text DEFAULT 'open' NOT NULL,
    `updated_at` integer DEFAULT (unixepoch()) NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `__new_photographer_profile` (
    `user_id`,
    `handle`,
    `headline`,
    `bio`,
    `location`,
    `instagram_handle`,
    `links`,
    `request_policy`, `updated_at`
)
SELECT
    user_id,
    `slug` AS `handle`,
    headline,
    bio,
    location,
    instagram_handle,
    links,
    request_policy,
    updated_at
FROM `photographer_profile`;
--> statement-breakpoint
DROP TABLE `photographer_profile`;
--> statement-breakpoint
ALTER TABLE `__new_photographer_profile` RENAME TO `photographer_profile`;
--> statement-breakpoint
CREATE UNIQUE INDEX `photographer_profile_handle`
ON `photographer_profile` (`handle`);
