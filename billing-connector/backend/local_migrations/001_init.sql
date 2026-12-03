CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS local_order_trash (
    order_id TEXT PRIMARY KEY,
    display_id TEXT,
    order_source TEXT,
    order_status TEXT,
    snapshot_json TEXT,
    deleted_at TEXT NOT NULL,
    purged_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_local_order_trash_purged
    ON local_order_trash(purged_at, deleted_at);

CREATE TABLE IF NOT EXISTS deletion_audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL,
    display_id TEXT,
    order_source TEXT,
    order_status TEXT,
    action TEXT NOT NULL,
    details TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_deletion_audit_created
    ON deletion_audit_log(created_at DESC);

CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
