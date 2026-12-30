ALTER TABLE `news` RENAME COLUMN `app` TO `client_id`;
--> statement-breakpoint
ALTER TABLE `news` RENAME COLUMN `key` TO `topic`;
--> statement-breakpoint
DROP INDEX `news_key`;
--> statement-breakpoint
CREATE UNIQUE INDEX `news_topic` ON `news` (`user_id`, `client_id`, `topic`);
--> statement-breakpoint
ALTER TABLE `muted_news` RENAME TO `muted_app`;
--> statement-breakpoint
ALTER TABLE `muted_app` RENAME COLUMN `app` TO `client_id`;
--> statement-breakpoint
ALTER TABLE `push_device` RENAME COLUMN `endpoint` TO `endpoint_url`;
--> statement-breakpoint
ALTER TABLE `push_device` RENAME COLUMN `auth` TO `auth_secret`;
--> statement-breakpoint
DROP INDEX `push_device_endpoint`;
--> statement-breakpoint
CREATE UNIQUE INDEX `push_device_endpoint_url`
ON `push_device` (`endpoint_url`);
