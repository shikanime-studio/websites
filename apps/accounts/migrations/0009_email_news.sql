CREATE TABLE `sent_email` (
    `id` text PRIMARY KEY NOT NULL,
    `account_id` text NOT NULL,
    `sent_at` integer NOT NULL
);
CREATE INDEX `sent_email_account` ON `sent_email` (`account_id`, `sent_at`);
CREATE INDEX `sent_email_sent` ON `sent_email` (`sent_at`);
ALTER TABLE `user_settings` ADD `email_news_since` integer;
ALTER TABLE `user_settings` ADD `email_news_language` text;
