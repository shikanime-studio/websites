CREATE TABLE `credit_entry` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `position` integer NOT NULL,
    `reason` text NOT NULL,
    `amount_micros` integer NOT NULL,
    `left_micros` integer NOT NULL,
    `unit_count` integer,
    `client_id` text,
    `stripe_payment_id` text,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
CREATE UNIQUE INDEX `credit_entry_latest` ON `credit_entry` (
    `user_id`, `position`
);
CREATE INDEX `credit_entry_payment` ON `credit_entry` (`stripe_payment_id`);
