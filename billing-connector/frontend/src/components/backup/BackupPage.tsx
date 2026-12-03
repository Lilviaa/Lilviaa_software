
import { Download, FolderOpen, Database } from "lucide-react";
import { Button } from "../ui/Button";
import { useState, useEffect } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { fetchDefaultBackupDir, triggerBackup as apiTriggerBackup } from "../../lib/api";

export function BackupPage() {
  const [backupDir, setBackupDir] = useState<string>("");
  const [defaultDir, setDefaultDir] = useState<string>("");
  const [isBackingUp, setIsBackingUp] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("lilviaa_backup_dir");
    if (saved) {
      setBackupDir(saved);
    }
    fetchDefaultBackupDir().then(setDefaultDir).catch(() => {});
  }, []);

  const selectDirectory = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
      });
      if (selected && typeof selected === "string") {
        setBackupDir(selected);
        localStorage.setItem("lilviaa_backup_dir", selected);
      }
    } catch (e) {
      console.error("Failed to open dialog", e);
    }
  };

  const triggerBackup = async () => {
    setIsBackingUp(true);
    try {
      const data = await apiTriggerBackup(backupDir);
      window.dispatchEvent(new Event("manual-backup-triggered"));
      alert("Backup completed successfully! Saved to: " + data.directory);
    } catch (e: any) {
      alert("Backup failed: " + (e?.message || e));
    } finally {
      setIsBackingUp(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-3xl font-serif font-bold text-cocoa">Backup Data</h1>
        <div className="flex gap-4">
          <Button variant="outline" onClick={selectDirectory}>
            <FolderOpen className="mr-2 h-4 w-4" /> 
            {backupDir ? "Change Backup Folder" : "Select Backup Folder"}
          </Button>
          <Button onClick={triggerBackup} disabled={isBackingUp}>
            <Download className="mr-2 h-4 w-4" /> 
            {isBackingUp ? "Backing up..." : "Manual Save"}
          </Button>
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed border-sand bg-white/50 p-8 text-center">
        <Database className="mb-4 h-12 w-12 text-sage" />
        <h2 className="mb-2 text-xl font-bold text-cocoa">Automated Backups</h2>
        <p className="mb-6 max-w-md text-cocoa/70">
          The system will automatically backup your database every day at midnight and every time you close the application.
        </p>
        
        <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-sm">
          <h3 className="mb-2 text-sm font-semibold text-cocoa/60 uppercase tracking-wider">Current Backup Location</h3>
          <p className="rounded-lg bg-sand/20 p-3 font-mono text-sm break-all text-cocoa">
            {backupDir || (defaultDir ? `${defaultDir} (Default AppData)` : "%APPDATA%\\Lilviaa Billing\\backups (Default)")}
          </p>
        </div>
      </div>
    </div>
  );
}
