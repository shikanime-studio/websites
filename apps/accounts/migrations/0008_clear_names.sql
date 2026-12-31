ALTER TABLE `news` RENAME COLUMN `app` TO `client_id`;
ALTER TABLE `news` RENAME COLUMN `key` TO `topic`;
DROP INDEX `news_key`;
CREATE UNIQUE INDEX `news_topic` ON `news` (`user_id`, `client_id`, `topic`);
ALTER TABLE `muted_news` RENAME TO `muted_app`;
ALTER TABLE `muted_app` RENAME COLUMN `app` TO `client_id`;
ALTER TABLE `push_device` RENAME COLUMN `endpoint` TO `endpoint_url`;
ALTER TABLE `push_device` RENAME COLUMN `auth` TO `auth_secret`;
DROP INDEX `push_device_endpoint`;
CREATE UNIQUE INDEX `push_device_endpoint_url`
ON `push_device` (`endpoint_url`);
