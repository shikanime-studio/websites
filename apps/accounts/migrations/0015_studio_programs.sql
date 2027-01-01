-- The studio's programs on someone's computer, which sign in without a secret:
-- nothing that is on everyone's computer is one.
INSERT INTO `oauth_client` (
    `id`,
    `client_id`,
    `name`,
    `scopes`,
    `redirect_uris`,
    `token_endpoint_auth_method`,
    `application_type`,
    `grant_types`,
    `response_types`,
    `require_pkce`,
    `created_at`,
    `updated_at`
) VALUES
    (
        'studio-programs',
        'studio-programs',
        'Studio on your computer',
        '["accounts.local","offline_access"]',
        '["http://127.0.0.1/callback"]',
        'none',
        'native',
        '["authorization_code","refresh_token"]',
        '["code"]',
        1,
        1798761600,
        1798761600
    );
-- What their tokens are for: every app takes these, as it takes its own.
INSERT INTO `oauth_resource` (
    `id`,
    `identifier`,
    `name`,
    `access_token_ttl`,
    `allowed_scopes`,
    `created_at`,
    `updated_at`
) VALUES
    (
        'https://accounts.shikanime.studio/programs',
        'https://accounts.shikanime.studio/programs',
        'studio-programs',
        600,
        '["offline_access","accounts.local"]',
        1798761600,
        1798761600
    );
