CREATE TABLE `boites_keep` (
    `transfer_id` text PRIMARY KEY NOT NULL,
    `keep_id` text NOT NULL,
    `box_id` text NOT NULL,
    FOREIGN KEY (`transfer_id`) REFERENCES `transfer` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE RESTRICT
);
ALTER TABLE `transfer_file` ADD `stored_in` text DEFAULT 'bucket' NOT NULL;
