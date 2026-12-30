ALTER TABLE `event` RENAME COLUMN `location` TO `location_name`;
--> statement-breakpoint
ALTER TABLE `event` RENAME COLUMN `event_type` TO `kind`;
--> statement-breakpoint
ALTER TABLE `item` RENAME COLUMN `image_urls` TO `images`;
--> statement-breakpoint
ALTER TABLE `item` RENAME COLUMN `price_range` TO `price`;
--> statement-breakpoint
ALTER TABLE `item` ADD COLUMN `category_id` text REFERENCES `category` (
    `id`
) ON DELETE SET NULL;
--> statement-breakpoint
INSERT INTO `category` (`id`, `name`, `icon`)
SELECT
    lower(hex(randomblob(16))) AS `id`,
    `item`.`category` AS `name`,
    '🏷️' AS `icon`
FROM `item`
WHERE
    `item`.`category` <> ''
    AND `item`.`category` NOT IN (
        SELECT `known`.`name` FROM `category` AS `known`
    )
GROUP BY `item`.`category`;
--> statement-breakpoint
UPDATE `item` SET `category_id` = (
    SELECT `category`.`id` FROM `category`
    WHERE `category`.`name` = `item`.`category`
);
--> statement-breakpoint
ALTER TABLE `item` DROP COLUMN `category`;
--> statement-breakpoint
ALTER TABLE `item`
ADD COLUMN `availability` text DEFAULT 'available' NOT NULL;
--> statement-breakpoint
UPDATE `item` SET `availability` = 'unavailable'
WHERE lower(coalesce(`availability_status`, '')) <> 'available';
--> statement-breakpoint
ALTER TABLE `item` DROP COLUMN `availability_status`;
--> statement-breakpoint
ALTER TABLE `vote` RENAME COLUMN `type` TO `direction`;
--> statement-breakpoint
UPDATE `vote` SET `direction` = replace(`direction`, 'vote', '');
--> statement-breakpoint
DROP TABLE `notification`;
--> statement-breakpoint
ALTER TABLE `license` RENAME TO `series`;
--> statement-breakpoint
ALTER TABLE `user_license` RENAME TO `user_series`;
--> statement-breakpoint
ALTER TABLE `user_series` RENAME COLUMN `license_id` TO `series_id`;
--> statement-breakpoint
ALTER TABLE `item_license` RENAME TO `item_series`;
--> statement-breakpoint
ALTER TABLE `item_series` RENAME COLUMN `license_id` TO `series_id`;
