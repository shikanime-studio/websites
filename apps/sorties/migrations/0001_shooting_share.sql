ALTER TABLE `commissions` ADD `timezone` text DEFAULT 'Europe/Paris' NOT NULL;
ALTER TABLE `commissions` ADD `share_token` text;
ALTER TABLE `commissions` ADD `invitees` text DEFAULT '[]' NOT NULL;
UPDATE `commissions` SET `share_token` = lower(hex(randomblob(16)))
WHERE `share_token` IS NULL;
CREATE UNIQUE INDEX `commissions_share_token_idx` ON `commissions` (
    `share_token`
);
