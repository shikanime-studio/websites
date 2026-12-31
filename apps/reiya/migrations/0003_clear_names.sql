ALTER TABLE `event` RENAME COLUMN `location` TO `location_name`;
ALTER TABLE `event` RENAME COLUMN `event_type` TO `kind`;
ALTER TABLE `item` RENAME COLUMN `image_urls` TO `images`;
ALTER TABLE `item` RENAME COLUMN `price_range` TO `price`;
ALTER TABLE `item` ADD COLUMN `category_id` text REFERENCES `category` (
    `id`
) ON DELETE SET NULL;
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
UPDATE `item` SET `category_id` = (
    SELECT `category`.`id` FROM `category`
    WHERE `category`.`name` = `item`.`category`
);
ALTER TABLE `item` DROP COLUMN `category`;
ALTER TABLE `item`
ADD COLUMN `availability` text DEFAULT 'available' NOT NULL;
UPDATE `item` SET `availability` = 'unavailable'
WHERE lower(coalesce(`availability_status`, '')) <> 'available';
ALTER TABLE `item` DROP COLUMN `availability_status`;
ALTER TABLE `vote` RENAME COLUMN `type` TO `direction`;
UPDATE `vote` SET `direction` = replace(`direction`, 'vote', '');
DROP TABLE `notification`;
ALTER TABLE `license` RENAME TO `series`;
ALTER TABLE `user_license` RENAME TO `user_series`;
ALTER TABLE `user_series` RENAME COLUMN `license_id` TO `series_id`;
ALTER TABLE `item_license` RENAME TO `item_series`;
ALTER TABLE `item_series` RENAME COLUMN `license_id` TO `series_id`;
