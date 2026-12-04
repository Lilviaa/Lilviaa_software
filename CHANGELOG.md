# Changelog

All notable changes to **Lilviaa Billing** are documented in this file.

## [1.1.4] - 2026-12-04

### Improved
- **Fast Shutdown Backup:** Runs table backups concurrently across 6 worker threads (including `orders` and `order_items`) and caps the shutdown backup wait at 6 seconds so closing the app never hangs on `"Saving Backup..."`.

## [1.1.3] - 2026-12-04

### Fixed
- **Client PC Startup Hang Fix:** Cleans up any stale `app-backend.exe` before spawning on port `8001`, increases sidecar boot wait from 8s to 45s for slower PCs / first-launch antivirus scans, writes sidecar logs to `%APPDATA%\Lilviaa Billing\logs\sidecar.log`, and replaces an infinite spinner with a clear diagnostic error + **Retry Startup** button if the sidecar exits or times out.

## [1.1.2] - 2026-12-04

### Fixed
- **Friendly Offline / No Internet UI:** Added clear **"No Internet Connection"** banner, sidebar status pill (`Connected Online` / `No Internet Connection` / `Setup Server Connection` / `Token / Auth Error`), and human-readable network error messages instead of raw DNS/HTTP errors. Auto-reloads products and orders when internet reconnects.
- **Clean Sidecar Shutdown:** Terminates the `app-backend.exe` process tree cleanly on app close so installers and auto-updates never hit a locked file error.

## [1.1.1] - 2026-12-03

### Fixed
- **Post-Unlock Data Loading:** Fixed `AppShell` / `BillingPage` mounting behind the Lock Screen before unlocking (which caused initial product and settings fetches to receive `423 Locked` and show empty results after unlock).
- **Live Supabase / Proxy Status Indicator:** Added a live connection status badge in the Sidebar (`Supabase Online (Proxy)` / `Setup Proxy Connection` / `Supabase Offline`), a **Test Connection** button and live status badge in **Settings → Server Proxy Connection**, and clear connection warning banners on **Billing** and **Orders** if the proxy is unconfigured or unreachable.

## [1.1.0] - 2026-12-03

### Added
- **Courier & Tracking Support:** Replaced the legacy Shiprocket default on invoices with a selector for **ST Courier** and **DTDC**, plus an optional tracking/consignment number field on billing, order preview, and print preview. Backward-compatible with historical orders that stored Shiprocket or other courier names.
- **Order Soft Delete & Trash:** Added per-row and bulk soft-delete for `Cancelled` and unprinted `Pending` orders, with confirmation listing Order IDs, bulk-delete password verification, a **Trash** tab to restore or permanently delete, and a local deletion audit log (`%APPDATA%\Lilviaa Billing\logs\deletion_audit.log`). Website orders are only hidden locally by default unless remote Supabase deletion is explicitly confirmed.
- **Windows Installer & Branding:** Configured NSIS per-machine installer (`C:\Program Files\Lilviaa Billing`), Start Menu & Desktop shortcuts, uninstaller, publisher metadata, and multi-size `.ico` generated from the Lilviaa logo.
- **AppData Storage:** Moved local SQLite database, pre-migration backups, audit logs, and default CSV backups to `%APPDATA%\Lilviaa Billing` so updates never overwrite user data.
- **Auto-Update via GitHub Releases:** Added Tauri updater integration pointing to the public releases-only repository, silent startup checks, and a **Settings -> Software Updates** panel with release notes, download progress, and restart-to-install.
- **App Lock & Session-Authenticated Sidecar:** Added first-launch password creation (`scrypt` salted hash), one-time recovery code flow, branded lock screen, configurable idle auto-lock (default 10 minutes), persistent lockout rate-limiting after 5 failed attempts, and per-session random `X-Session-Token` authentication between Tauri and the `127.0.0.1:8001` sidecar.
- **Security & Server Proxy Scaffolding:** Removed `.env` bundling from the PyInstaller spec, added Windows Credential Manager storage via Tauri (`keyring`), scaffolded a Vercel serverless proxy for Class (c) secrets (`SUPABASE_SERVICE_ROLE_KEY`), added Supabase RLS lockdown SQL, and documented controls in `SECURITY.md`.
