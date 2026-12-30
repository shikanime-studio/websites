ALTER TABLE `user` ADD `used_bytes` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
UPDATE
    `user` SET `used_bytes`
= (
    SELECT coalesce(sum(`content`.`size_bytes`), 0) FROM `content`
    INNER JOIN `box` ON `content`.`box_id` = `box`.`id`
    WHERE `box`.`user_id` = `user`.`id`
)
+ (
    SELECT coalesce(sum(`upload`.`size_bytes`), 0) FROM `upload`
    INNER JOIN `box` ON `upload`.`box_id` = `box`.`id`
    WHERE `box`.`user_id` = `user`.`id` AND `upload`.`finished_at` IS NULL
);
