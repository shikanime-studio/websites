CREATE TABLE `sortie_deliveries` (
    `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    `sortie_id` integer NOT NULL,
    `transfer_id` text NOT NULL,
    `sent_by` text NOT NULL,
    `file_count` integer NOT NULL,
    `size` integer NOT NULL,
    `created_at` integer NOT NULL,
    `expires_at` integer NOT NULL,
    `ready_at` integer,
    FOREIGN KEY (`sortie_id`) REFERENCES `sorties` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`sent_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_deliveries_transfer_idx` ON `sortie_deliveries` (
    `transfer_id`
);
--> statement-breakpoint
CREATE INDEX `sortie_deliveries_sortie_idx` ON `sortie_deliveries` (
    `sortie_id`
);
