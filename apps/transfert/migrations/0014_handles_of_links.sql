CREATE TABLE `transfer_handle` (
    `transfer_id` text NOT NULL,
    `handle` text NOT NULL,
    `outcome` text DEFAULT 'waiting' NOT NULL,
    PRIMARY KEY (`transfer_id`, `handle`),
    FOREIGN KEY (`transfer_id`) REFERENCES `transfer` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
