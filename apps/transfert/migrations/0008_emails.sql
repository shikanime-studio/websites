CREATE TABLE `sent_email` (
    `id` text PRIMARY KEY NOT NULL,
    `account_id` text NOT NULL,
    `sent_at` integer NOT NULL
);
CREATE INDEX `sent_email_account` ON `sent_email` (`account_id`, `sent_at`);
CREATE INDEX `sent_email_sent` ON `sent_email` (`sent_at`);
CREATE TABLE `transfer_recipient` (
    `transfer_id` text NOT NULL,
    `email` text NOT NULL,
    `outcome` text DEFAULT 'waiting' NOT NULL,
    PRIMARY KEY (`transfer_id`, `email`),
    FOREIGN KEY (`transfer_id`) REFERENCES `transfer` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
