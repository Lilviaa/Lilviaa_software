import { useState, useEffect } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { check, Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { RefreshCw, Download, Lock, Shield, Info, CheckCircle2, KeyRound } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import {
  BackendConnectionStatus,
  changeAppPassword,
  clearStoredCredentials,
  fetchConnectionStatus,
  getStoredCredentialsStatus,
  saveStoredCredentials,
  updateIdleTimeout,
} from "../../lib/api";

interface SettingsPageProps {
  idleTimeoutMinutes: number;
  onIdleTimeoutChange: (minutes: number) => void;
  onLockNow: () => void;
  startupUpdate?: Update | null;
  onConnectionStatusChange?: (status: BackendConnectionStatus) => void;
}

export function SettingsPage({
  idleTimeoutMinutes,
  onIdleTimeoutChange,
  onLockNow,
  startupUpdate,
  onConnectionStatusChange,
}: SettingsPageProps) {
  const [appVersion, setAppVersion] = useState("1.1.0");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(startupUpdate || null);
  const [updateStatusMsg, setUpdateStatusMsg] = useState("");
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [readyToRestart, setReadyToRestart] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const [timeoutSelection, setTimeoutSelection] = useState<number>(idleTimeoutMinutes);
  const [timeoutSavedMsg, setTimeoutSavedMsg] = useState("");

  const [connStatus, setConnStatus] = useState<BackendConnectionStatus | null>(null);
  const [proxyUrl, setProxyUrl] = useState("");
  const [proxyToken, setProxyToken] = useState("");
  const [hasStoredToken, setHasStoredToken] = useState(false);
  const [connMsg, setConnMsg] = useState("");
  const [savingConn, setSavingConn] = useState(false);
  const [testingConn, setTestingConn] = useState(false);

  const refreshLiveStatus = async () => {
    setTestingConn(true);
    try {
      const st = await fetchConnectionStatus();
      setConnStatus(st);
      onConnectionStatusChange?.(st);
      return st;
    } finally {
      setTestingConn(false);
    }
  };

  useEffect(() => {
    getVersion().then(setAppVersion).catch(() => {});
    refreshLiveStatus();
    getStoredCredentialsStatus()
      .then((s) => {
        setProxyUrl(s.proxy_url || "");
        setHasStoredToken(s.has_proxy_token);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (startupUpdate) {
      setAvailableUpdate(startupUpdate);
    }
  }, [startupUpdate]);

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    setUpdateStatusMsg("");
    setReadyToRestart(false);
    setDownloadProgress(null);
    try {
      const update = await check();
      if (update) {
        setAvailableUpdate(update);
        setUpdateStatusMsg(`Update v${update.version} is available.`);
      } else {
        setAvailableUpdate(null);
        setUpdateStatusMsg("You are on the latest version.");
      }
    } catch (e: any) {
      setUpdateStatusMsg(
        `Could not check for updates (${e?.message || "release feed unreachable or not yet published"}).`
      );
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleDownloadAndInstall = async () => {
    if (!availableUpdate) return;
    setUpdateStatusMsg("Downloading update...");
    setDownloadProgress(0);
    let totalBytes = 0;
    let downloadedBytes = 0;

    try {
      await availableUpdate.downloadAndInstall((event) => {
        if (event.event === "Started") {
          totalBytes = event.data.contentLength || 0;
          setDownloadProgress(0);
        } else if (event.event === "Progress") {
          downloadedBytes += event.data.chunkLength;
          if (totalBytes > 0) {
            setDownloadProgress(Math.min(100, Math.round((downloadedBytes / totalBytes) * 100)));
          }
        } else if (event.event === "Finished") {
          setDownloadProgress(100);
        }
      });
      setReadyToRestart(true);
      setUpdateStatusMsg("Update installed. Restart the app to finish.");
    } catch (e: any) {
      setUpdateStatusMsg(`Update failed: ${e?.message || "Unknown error"}`);
      setDownloadProgress(null);
    }
  };

  const handleRestart = async () => {
    await relaunch();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPassword.length < 6) {
      setPwMsg({ type: "err", text: "New password must be at least 6 characters." });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwMsg({ type: "err", text: "New passwords do not match." });
      return;
    }
    setSavingPw(true);
    try {
      await changeAppPassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPwMsg({ type: "ok", text: "Password updated successfully." });
    } catch (err: any) {
      setPwMsg({ type: "err", text: err.message || "Failed to update password." });
    } finally {
      setSavingPw(false);
    }
  };

  const handleIdleTimeoutChange = async (val: number) => {
    setTimeoutSelection(val);
    try {
      await updateIdleTimeout(val);
      onIdleTimeoutChange(val);
      setTimeoutSavedMsg("Saved");
      setTimeout(() => setTimeoutSavedMsg(""), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConn(true);
    setConnMsg("");
    try {
      await saveStoredCredentials({
        proxyUrl,
        proxyToken: proxyToken || undefined,
      });
      if (proxyToken.trim()) {
        setHasStoredToken(true);
        setProxyToken("");
      }
      const st = await refreshLiveStatus();
      if (st.connected) {
        setConnMsg(`Connected to Supabase (${st.company_name || "OK"}) via /api/proxy and saved in Windows Credential Manager.`);
      } else {
        setConnMsg(`Saved to Credential Manager, but connection check failed: ${st.detail}`);
      }
    } catch (err: any) {
      setConnMsg(`Failed: ${err?.message || err}`);
    } finally {
      setSavingConn(false);
    }
  };

  const handleClearConnection = async () => {
    await clearStoredCredentials();
    setProxyUrl("");
    setProxyToken("");
    setHasStoredToken(false);
    await refreshLiveStatus();
    setConnMsg("Cleared credentials from Windows Credential Manager.");
  };

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto pr-2">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-serif font-bold text-cocoa">Settings & Security</h1>
        <Button variant="outline" onClick={onLockNow}>
          <Lock className="mr-2 h-4 w-4" /> Lock App Now
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Updates Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-5 w-5 text-primary" /> Software Updates
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center justify-between rounded-xl bg-cream p-4 border border-sand">
              <div>
                <p className="text-xs uppercase font-bold text-cocoa/50">Current Version</p>
                <p className="text-lg font-bold text-cocoa">v{appVersion}</p>
              </div>
              <Button onClick={handleCheckUpdates} disabled={checkingUpdate || downloadProgress !== null}>
                <RefreshCw className={`mr-2 h-4 w-4 ${checkingUpdate ? "animate-spin" : ""}`} />
                {checkingUpdate ? "Checking..." : "Check for Updates"}
              </Button>
            </div>

            {updateStatusMsg && (
              <p className="text-sm font-medium text-cocoa/80">{updateStatusMsg}</p>
            )}

            {availableUpdate && (
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-cocoa">New Version: v{availableUpdate.version}</span>
                  <span className="text-xs text-cocoa/60">{availableUpdate.date || ""}</span>
                </div>
                {availableUpdate.body && (
                  <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-lg bg-white p-3 text-xs text-cocoa border border-sand">
                    {availableUpdate.body}
                  </pre>
                )}
                {downloadProgress !== null && (
                  <div className="w-full">
                    <div className="h-2 w-full rounded-full bg-sand overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${downloadProgress}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-cocoa/70 text-right">{downloadProgress}%</p>
                  </div>
                )}
                {readyToRestart ? (
                  <Button onClick={handleRestart} className="w-full">
                    <CheckCircle2 className="mr-2 h-4 w-4" /> Restart & Install
                  </Button>
                ) : (
                  <Button
                    onClick={handleDownloadAndInstall}
                    disabled={downloadProgress !== null}
                    className="w-full"
                  >
                    <Download className="mr-2 h-4 w-4" />
                    {downloadProgress !== null ? "Downloading..." : "Download & Install Update"}
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* App Lock & Security Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" /> App Lock & Password
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="flex items-center justify-between rounded-xl bg-cream p-4 border border-sand">
              <div>
                <p className="text-sm font-semibold text-cocoa">Auto-Lock Idle Timeout</p>
                <p className="text-xs text-cocoa/60">Re-locks automatically when inactive</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={timeoutSelection}
                  onChange={(e) => handleIdleTimeoutChange(Number(e.target.value))}
                  className="rounded-xl border border-sand bg-white px-3 py-2 text-sm font-semibold text-cocoa"
                >
                  <option value={5}>5 minutes</option>
                  <option value={10}>10 minutes (Default)</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                  <option value={0}>Disabled</option>
                </select>
                {timeoutSavedMsg && <span className="text-xs font-bold text-emerald-600">{timeoutSavedMsg}</span>}
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="flex flex-col gap-3 border-t border-sand pt-4">
              <h3 className="text-sm font-bold text-cocoa">Change App Password</h3>
              <Input
                type="password"
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <Input
                type="password"
                placeholder="New password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <Input
                type="password"
                placeholder="Confirm new password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
              />
              {pwMsg && (
                <p className={`text-xs font-semibold ${pwMsg.type === "ok" ? "text-emerald-600" : "text-red-600"}`}>
                  {pwMsg.text}
                </p>
              )}
              <Button type="submit" disabled={savingPw || !currentPassword || !newPassword}>
                {savingPw ? "Updating..." : "Update Password"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Server Proxy Connection (OS Credential Store) */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-primary" /> Server Proxy Connection (Windows Credential Manager)
              </span>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold uppercase ${
                  connStatus?.connected
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : connStatus?.mode === "unconfigured"
                    ? "bg-amber-50 border-amber-200 text-amber-800"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}
              >
                {connStatus?.connected
                  ? `Connected Online • ${connStatus.company_name || "Supabase"}`
                  : connStatus?.status === "no_internet"
                  ? "No Internet Connection"
                  : connStatus?.mode === "unconfigured"
                  ? "Not Configured"
                  : connStatus?.status === "auth_error"
                  ? "Auth Error (401)"
                  : connStatus
                  ? "Connection Offline"
                  : "Checking..."}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveConnection} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-cocoa">Vercel Server Proxy URL</label>
                <Input
                  type="url"
                  placeholder="https://lilviaasoftware-server-proxy.vercel.app/api/proxy"
                  value={proxyUrl}
                  onChange={(e) => setProxyUrl(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-cocoa">
                  Desktop API Token {hasStoredToken && <span className="text-emerald-600">(Saved in Credential Manager)</span>}
                </label>
                <Input
                  type="password"
                  placeholder={hasStoredToken ? "Leave blank to keep existing token" : "Enter DESKTOP_API_TOKEN"}
                  value={proxyToken}
                  onChange={(e) => setProxyToken(e.target.value)}
                />
              </div>
              <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-cocoa/65">
                  {connStatus?.detail || "Credentials are stored securely in Windows Credential Manager, never in plain .env files."}
                </p>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={refreshLiveStatus} disabled={testingConn}>
                    {testingConn ? "Testing..." : "Test Connection"}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleClearConnection}>
                    Clear
                  </Button>
                  <Button type="submit" disabled={savingConn || !proxyUrl}>
                    {savingConn ? "Saving..." : "Save to Credential Store"}
                  </Button>
                </div>
              </div>
              {connMsg && (
                <p className={`md:col-span-2 text-xs font-semibold ${connStatus?.connected ? "text-emerald-700" : "text-red-600"}`}>
                  {connMsg}
                </p>
              )}
            </form>
          </CardContent>
        </Card>

        {/* About Card */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="h-5 w-5 text-primary" /> About Lilviaa Billing
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-cocoa">
            <div>
              <p className="text-xs uppercase font-bold text-cocoa/50">Application</p>
              <p className="font-semibold">Lilviaa Billing v{appVersion}</p>
            </div>
            <div>
              <p className="text-xs uppercase font-bold text-cocoa/50">Publisher</p>
              <p className="font-semibold">Lilviaa / Utsav Clothings</p>
            </div>
            <div>
              <p className="text-xs uppercase font-bold text-cocoa/50">User Data Location</p>
              <p className="font-mono text-xs break-all">%APPDATA%\Lilviaa Billing</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
