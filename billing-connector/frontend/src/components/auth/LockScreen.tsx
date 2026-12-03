import { useState, useEffect } from "react";
import { Lock, KeyRound, ShieldCheck, Copy, Check } from "lucide-react";
import logoUrl from "../../assets/Picsart_26-07-04_12-25-47-887.png";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { setupAppPassword, unlockApp, recoverAppPassword } from "../../lib/api";

interface LockScreenProps {
  passwordConfigured: boolean;
  initialRetryAfter?: number;
  onUnlocked: () => void;
}

export function LockScreen({ passwordConfigured, initialRetryAfter = 0, onUnlocked }: LockScreenProps) {
  const [mode, setMode] = useState<"setup" | "unlock" | "recover">(
    passwordConfigured ? "unlock" : "setup"
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [shownRecoveryCode, setShownRecoveryCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(initialRetryAfter);

  useEffect(() => {
    setMode(passwordConfigured ? "unlock" : "setup");
  }, [passwordConfigured]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockoutSeconds(prev => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await setupAppPassword(password);
      setShownRecoveryCode(res.recovery_code);
      setSavedConfirmed(false);
      setPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setError(err.message || "Failed to set password.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0) return;
    setError("");
    setSubmitting(true);
    try {
      await unlockApp(password);
      setPassword("");
      onUnlocked();
    } catch (err: any) {
      if (err.retryAfter > 0) {
        setLockoutSeconds(err.retryAfter);
      }
      setError(err.message || "Incorrect password.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0) return;
    setError("");
    if (password.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await recoverAppPassword(recoveryInput, password);
      setShownRecoveryCode(res.recovery_code);
      setSavedConfirmed(false);
      setPassword("");
      setConfirmPassword("");
      setRecoveryInput("");
    } catch (err: any) {
      if (err.retryAfter > 0) {
        setLockoutSeconds(err.retryAfter);
      }
      setError(err.message || "Invalid recovery code.");
    } finally {
      setSubmitting(false);
    }
  };

  const copyCode = async () => {
    if (!shownRecoveryCode) return;
    await navigator.clipboard.writeText(shownRecoveryCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-cream p-6">
      <div className="w-full max-w-md rounded-3xl border border-sand bg-white p-8 shadow-xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src={logoUrl} alt="Lilviaa Billing" className="mb-4 h-16 w-auto object-contain" />
          <h1 className="text-2xl font-serif font-bold text-cocoa">Lilviaa Billing</h1>
          <p className="mt-1 text-xs font-medium text-cocoa/60">
            {shownRecoveryCode
              ? "Save Your One-Time Recovery Code"
              : mode === "setup"
              ? "First-Launch Security Setup"
              : mode === "recover"
              ? "Reset Password with Recovery Code"
              : "Enter your password to unlock"}
          </p>
        </div>

        {shownRecoveryCode ? (
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                <ShieldCheck className="h-4 w-4 text-amber-700" />
                Shown Once Only
              </div>
              Write down or store this recovery code securely. If you forget your app password, this code is the only way to reset it—and using it generates a brand new code.
            </div>

            <div className="flex items-center justify-between rounded-xl border border-sand bg-cream px-4 py-3 font-mono text-lg font-bold tracking-wider text-cocoa">
              <span>{shownRecoveryCode}</span>
              <button
                type="button"
                onClick={copyCode}
                className="rounded-lg p-1.5 text-cocoa/70 hover:bg-white hover:text-cocoa"
                title="Copy recovery code"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-cocoa cursor-pointer">
              <input
                type="checkbox"
                checked={savedConfirmed}
                onChange={(e) => setSavedConfirmed(e.target.checked)}
              />
              I have saved this recovery code in a safe place.
            </label>

            <Button
              disabled={!savedConfirmed}
              onClick={() => {
                setShownRecoveryCode(null);
                onUnlocked();
              }}
              className="w-full"
            >
              Continue to Lilviaa Billing
            </Button>
          </div>
        ) : mode === "setup" ? (
          <form onSubmit={handleSetup} className="flex flex-col gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-cocoa">Create App Password (min 6 chars)</label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
                autoFocus
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-cocoa">Confirm Password</label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
              />
            </div>
            {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
            <Button type="submit" disabled={submitting} className="w-full">
              <Lock className="mr-2 h-4 w-4" />
              {submitting ? "Securing..." : "Set Password & Continue"}
            </Button>
          </form>
        ) : mode === "recover" ? (
          <form onSubmit={handleRecover} className="flex flex-col gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-cocoa">One-Time Recovery Code</label>
              <Input
                type="text"
                value={recoveryInput}
                onChange={(e) => setRecoveryInput(e.target.value)}
                placeholder="LV-XXXX-XXXX-XXXX"
                autoFocus
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-cocoa">New Password (min 6 chars)</label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-cocoa">Confirm New Password</label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
              />
            </div>
            {lockoutSeconds > 0 && (
              <p className="text-xs font-semibold text-amber-700">
                Locked due to failed attempts. Try again in {lockoutSeconds}s.
              </p>
            )}
            {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
            <Button type="submit" disabled={submitting || lockoutSeconds > 0} className="w-full">
              <KeyRound className="mr-2 h-4 w-4" />
              {submitting ? "Verifying..." : "Reset Password"}
            </Button>
            <button
              type="button"
              onClick={() => {
                setMode("unlock");
                setError("");
              }}
              className="text-xs font-semibold text-cocoa/70 hover:text-cocoa"
            >
              Back to password unlock
            </button>
          </form>
        ) : (
          <form onSubmit={handleUnlock} className="flex flex-col gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-cocoa">App Password</label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password..."
                disabled={lockoutSeconds > 0}
                autoFocus
              />
            </div>
            {lockoutSeconds > 0 && (
              <p className="text-xs font-semibold text-amber-700">
                Too many wrong attempts. Please wait {lockoutSeconds}s before trying again.
              </p>
            )}
            {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
            <Button type="submit" disabled={submitting || lockoutSeconds > 0 || !password} className="w-full">
              <Lock className="mr-2 h-4 w-4" />
              {lockoutSeconds > 0 ? `Locked (${lockoutSeconds}s)` : submitting ? "Unlocking..." : "Unlock"}
            </Button>
            <button
              type="button"
              onClick={() => {
                setMode("recover");
                setError("");
              }}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Forgot password? Use recovery code
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
