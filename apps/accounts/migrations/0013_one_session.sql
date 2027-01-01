-- Accounts tells each app of the studio when a session is over, so that signing
-- out of one app signs out of all. Apps that others registered are not told.
UPDATE `oauth_client` SET
    `backchannel_logout_uri` = 'https://' || `client_id`
    || '.shikanime.studio/api/auth/session-ended',
    `backchannel_logout_session_required` = 1
WHERE `reference_id` = 'studio' AND `client_id` IN (
    'boites', 'fade', 'links', 'reiya', 'sorties', 'transfert'
);
