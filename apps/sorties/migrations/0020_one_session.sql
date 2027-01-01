ALTER TABLE `session` ADD `accounts_session_id` text;
-- Nobody knows which session of Accounts the old ones came from, so they could
-- not end with it. People sign in once more, and keep everything else.
DELETE FROM `session`;
