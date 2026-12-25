-- Supports the periodic purge of expired sessions / old password resets and the per-account reset throttle.
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at);
CREATE INDEX IF NOT EXISTS password_resets_user_created_idx ON password_resets (user_id, created_at);
CREATE INDEX IF NOT EXISTS password_resets_created_idx ON password_resets (created_at);
