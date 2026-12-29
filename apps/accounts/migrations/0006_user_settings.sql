CREATE TABLE `user_settings` (
    `user_id` text PRIMARY KEY NOT NULL,
    `findable_since` integer,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
