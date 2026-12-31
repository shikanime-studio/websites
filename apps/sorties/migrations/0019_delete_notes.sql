-- Deletes the notes that people wrote on a sortie. No page shows them any
-- more. The column goes later, once no live code reads it.
UPDATE `sortie` SET `description` = NULL
WHERE `description` IS NOT NULL;
