-- Settings an admin can change from the panel, one row per setting.
-- registration_auto_approve: new self-registrations are approved straight away when true.

CREATE TABLE IF NOT EXISTS app_settings (
    key         VARCHAR(60) PRIMARY KEY,
    value       JSONB NOT NULL,
    updated_by  BIGINT REFERENCES users(id) ON DELETE SET NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_settings (key, value) VALUES ('registration_auto_approve', 'false')
ON CONFLICT (key) DO NOTHING;
