CREATE TABLE `ticket_message` (
	`id` text PRIMARY KEY NOT NULL,
	`ticket_id` text NOT NULL,
	`side` text NOT NULL,
	`author_name` text,
	`message` text NOT NULL,
	`sent_at` integer NOT NULL,
	FOREIGN KEY (`ticket_id`) REFERENCES `ticket`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ticket_message_ticket` ON `ticket_message` (`ticket_id`,`sent_at`);--> statement-breakpoint
CREATE TABLE `ticket` (
	`id` text PRIMARY KEY NOT NULL,
	`sent_from` text NOT NULL,
	`writer_account_id` text,
	`writer_name` text,
	`reply_email` text,
	`state` text NOT NULL,
	`helper_account_id` text,
	`helper_name` text,
	`opened_at` integer NOT NULL,
	`changed_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ticket_state` ON `ticket` (`state`,`changed_at`);--> statement-breakpoint
CREATE INDEX `ticket_writer` ON `ticket` (`writer_account_id`,`changed_at`);--> statement-breakpoint
CREATE INDEX `ticket_changed` ON `ticket` (`changed_at`);--> statement-breakpoint
CREATE INDEX `ticket_opened` ON `ticket` (`opened_at`);--> statement-breakpoint
-- What was written before there were tickets becomes one each.
INSERT INTO `ticket` (
	`id`, `sent_from`, `writer_account_id`, `writer_name`, `reply_email`,
	`state`, `helper_account_id`, `helper_name`, `opened_at`, `changed_at`
)
SELECT
	`id` AS `id`,
	`sent_from` AS `sent_from`,
	NULL AS `writer_account_id`,
	NULL AS `writer_name`,
	`reply_email` AS `reply_email`,
	CASE WHEN `done_at` IS NULL THEN 'open' ELSE 'closed' END AS `state`,
	NULL AS `helper_account_id`,
	NULL AS `helper_name`,
	`sent_at` AS `opened_at`,
	coalesce(`done_at`, `sent_at`) AS `changed_at`
FROM `feedback`;
--> statement-breakpoint
INSERT INTO `ticket_message` (
	`id`, `ticket_id`, `side`, `author_name`, `message`, `sent_at`
)
SELECT
	`id` AS `id`,
	`id` AS `ticket_id`,
	'writer' AS `side`,
	NULL AS `author_name`,
	`message` AS `message`,
	`sent_at` AS `sent_at`
FROM `feedback`;
