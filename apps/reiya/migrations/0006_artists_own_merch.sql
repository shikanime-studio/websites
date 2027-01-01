CREATE TABLE `item_picture` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `item_id` text,
    `content` text NOT NULL,
    `size_bytes` integer NOT NULL,
    `width` integer NOT NULL,
    `height` integer NOT NULL,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`item_id`) REFERENCES `item` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);

CREATE INDEX `item_picture_item` ON `item_picture` (`item_id`, `created_at`);
CREATE INDEX `item_picture_user` ON `item_picture` (`user_id`);
CREATE INDEX `item_picture_size` ON `item_picture` (`size_bytes`);
CREATE TABLE `item_report` (
    `item_id` text NOT NULL,
    `sent_by` text NOT NULL,
    `reason` text NOT NULL,
    `sent_at` integer NOT NULL,
    PRIMARY KEY (`item_id`, `sent_by`),
    FOREIGN KEY (`item_id`) REFERENCES `item` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`sent_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);

ALTER TABLE `item` ADD `shop_url` text;
ALTER TABLE `item` ADD `hidden_since` integer;
ALTER TABLE `maker` ADD `user_id` text REFERENCES `user` (
    `id`
) ON DELETE CASCADE;
CREATE UNIQUE INDEX `maker_user_id_unique` ON `maker` (`user_id`);

-- The kinds that the pages have a word for, so that artists can choose one.
INSERT OR IGNORE INTO `category` (`id`, `name`, `icon`) VALUES
    ('stickers', 'Stickers', '🏷️'),
    ('prints', 'Prints', '🎨'),
    ('mugs', 'Mugs', '☕'),
    ('keychains', 'Keychains', '🔑'),
    ('apparel', 'Apparel', '👕'),
    ('plushies', 'Plushies', '🧸'),
    ('pins', 'Pins', '📍'),
    ('doujinshi', 'Doujinshi', '📚');
