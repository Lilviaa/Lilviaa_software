# Security Architecture & Secret Protection (`Lilviaa Billing`)

## 1. Secret & Environment Variable Classification

| Variable / Secret | Class | Purpose | Storage / Handling |
| :--- | :--- | :--- | :--- |
| `SUPABASE_URL` | **(a) Public-safe** | Supabase project endpoint | Non-secret config |
| `SUPABASE_ANON_KEY` | **(a) Public-safe** | Public client key (safe only with RLS enabled) | Non-secret config |
| `LILVIAA_PROXY_URL` | **(a) Public-safe** | Vercel server-side proxy URL | Non-secret config / Windows Credential Manager |
| `TAURI_DEV_HOST` | **(a) Public-safe** | Vite dev server HMR host | Dev-only env var |
| `updater.key.pub` | **(a) Public-safe** | Verifies signed update artifacts | Embedded in `tauri.conf.json` |
| `LILVIAA_SESSION_TOKEN` | **(b) Sensitive (ephemeral)** | Random 32-byte per-launch token gating local sidecar HTTP calls | Generated in Rust memory on launch, passed via process env to sidecar and via Tauri IPC to WebView |
| `LILVIAA_PROXY_TOKEN` | **(b) Sensitive** | Authenticates desktop app to `server-proxy` | Stored in **Windows Credential Manager** (`keyring`), never in `.env` or plain text files |
| `app_password_hash` / `recovery_code_hash` | **(b) Sensitive** | Salted `scrypt` hashes for App Lock & recovery code | Stored in `%APPDATA%\Lilviaa Billing\data\lilviaa_local.db` |
| `SUPABASE_SERVICE_ROLE_KEY` | **(c) Server-only** | Full admin bypass of Supabase RLS | **Never on client machine.** Lives exclusively in `server-proxy` (Vercel env vars) |
| `TAURI_SIGNING_PRIVATE_KEY` (`updater.key`) | **(c) CI-only** | Signs release binaries for auto-update | **Never on client machine or in git.** Lives exclusively in GitHub Actions Secrets |
| `RELEASES_REPO_TOKEN` | **(c) CI-only** | Publishes releases to the public releases-only repo | **Never in app or git.** Lives exclusively in GitHub Actions Secrets |

## 2. What Is Protected
- **No `.env` in installer or binary:** `app-backend.spec` no longer bundles `.env`, and `.env` is ignored via `.gitignore`.
- **OS Credential Store:** Desktop server-proxy credentials (`LILVIAA_PROXY_URL`, `LILVIAA_PROXY_TOKEN`) are stored in **Windows Credential Manager** via the Rust `keyring` crate, not in plain text files or `localStorage`.
- **App Lock & Sidecar Hardening:**
  - Mandatory first-launch password setup (`scrypt`), one-time recovery code, persistent lockout rate-limiting after 5 wrong tries, and configurable idle auto-lock (default 10 min).
  - Sidecar binds strictly to `127.0.0.1:8001`, requires `X-Session-Token` on all `/api/*` and `/backup/*` endpoints, and returns `423 Locked` for business routes until unlocked.
- **Database Access Lockdown:** `billing-connector/backend/migrations/027_rls_lockdown.sql` enables RLS on all tables so `anon` cannot read/write orders or customer PII.
- **Auto-Update Without Embedded GitHub Tokens:** Updates fetch from a separate public releases-only repository containing only signed binaries and `latest.json`.

## 3. What Is Not Protected / Remaining Risks
1. **Local SQLite (`lilviaa_local.db`) is not encrypted at rest:** Standard Python `sqlite3` on Windows does not include SQLCipher. A local administrator with disk access to `%APPDATA%\Lilviaa Billing` could read `local_order_trash` snapshots, `deletion_audit_log`, or CSV backups.
   - *Encryption options for future hardening:*
     1. Replace `sqlite3` with `sqlcipher3` / `sqlcipher` using a key derived from the app password (with auth metadata/lockout counters kept in a separate tiny unencrypted store or Windows DPAPI).
     2. Encrypt sensitive snapshots/backups at rest using a Windows DPAPI-wrapped master key (`CryptProtectData` / `cryptography.fernet`) stored via Windows Credential Manager.
2. **Shared Proxy Token Model:** Every installed desktop terminal authenticating via `LILVIAA_PROXY_TOKEN` uses a shared bearer token stored in Windows Credential Manager (unless upgraded to per-cashier Supabase Auth JWTs verified inside `server-proxy`).
3. **Previously Committed Secrets Must Be Rotated:** Earlier commits on `main` (`ea83071`, `bf20c14`) exposed `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, and `updater.key` in git history. Rotating both keys is mandatory (see release notes / final report).
