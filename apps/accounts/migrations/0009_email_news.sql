CREATE TABLE `sent_email` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`sent_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `sent_email_account` ON `sent_email` (`account_id`,`sent_at`);--> statement-breakpoint
CREATE INDEX `sent_email_sent` ON `sent_email` (`sent_at`);--> statement-breakpoint
ALTER TABLE `user_settings` ADD `email_news_since` integer;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `email_news_language` text;