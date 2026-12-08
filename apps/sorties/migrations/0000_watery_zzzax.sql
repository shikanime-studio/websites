CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text,
	`count` integer,
	`last_request` integer
);
--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE TABLE `sortie_busy` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`participant_id` integer NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`first_seen_at` integer NOT NULL,
	FOREIGN KEY (`participant_id`) REFERENCES `sortie_participants`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sortie_busy_participant_idx` ON `sortie_busy` (`participant_id`);--> statement-breakpoint
CREATE TABLE `sortie_conflicts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sortie_id` integer NOT NULL,
	`participant_id` integer NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`detected_at` integer NOT NULL,
	`acknowledged_at` integer,
	FOREIGN KEY (`sortie_id`) REFERENCES `sorties`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`participant_id`) REFERENCES `sortie_participants`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sortie_conflicts_sortie_idx` ON `sortie_conflicts` (`sortie_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_conflicts_unique_idx` ON `sortie_conflicts` (`participant_id`,`starts_at`,`ends_at`);--> statement-breakpoint
CREATE TABLE `sortie_participants` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sortie_id` integer NOT NULL,
	`user_id` text,
	`role` text DEFAULT 'guest' NOT NULL,
	`display_name` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`synced_at` integer,
	`sync_error` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`sortie_id`) REFERENCES `sorties`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_participants_unique_idx` ON `sortie_participants` (`sortie_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `sortie_participants_sortie_idx` ON `sortie_participants` (`sortie_id`);--> statement-breakpoint
CREATE TABLE `sorties` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`organizer_id` text NOT NULL,
	`status` text DEFAULT 'planning' NOT NULL,
	`place_name` text DEFAULT '' NOT NULL,
	`place_query` text DEFAULT '' NOT NULL,
	`place_lat` real,
	`place_lng` real,
	`timezone` text DEFAULT 'Europe/Paris' NOT NULL,
	`horizon_start` text NOT NULL,
	`horizon_days` integer DEFAULT 14 NOT NULL,
	`share_token` text NOT NULL,
	`proposed_start` integer,
	`duration_minutes` integer DEFAULT 120 NOT NULL,
	`event_id` text,
	`event_link` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`organizer_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sorties_share_token_idx` ON `sorties` (`share_token`);--> statement-breakpoint
CREATE INDEX `sorties_organizer_idx` ON `sorties` (`organizer_id`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
