import React, { useState, useEffect, useRef } from "react";
import {
  Database,
  Mail,
  UploadCloud,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Save,
  Trash2,
  X,
  FileJson,
} from "lucide-react";
import Card from "../common/Card";
import Button from "../common/Button";
import Input from "../common/Input";
import { api } from "../../store/authStore";

const DatabaseBackupManager = ({ showToast }) => {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusData, setStatusData] = useState(null);

  const [backupEmail, setBackupEmail] = useState("");
  const [backupFrequencyDays, setBackupFrequencyDays] = useState(15);
  const [savingSettings, setSavingSettings] = useState(false);

  const [sendingEmail, setSendingEmail] = useState(false);

  // Upload & Restore state
  const [dragOver, setDragOver] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState("");
  const [parsedBackup, setParsedBackup] = useState(null);
  const [previewCollections, setPreviewCollections] = useState([]);
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const fileInputRef = useRef(null);

  const fetchStatus = async () => {
    setLoadingStatus(true);
    try {
      const { data } = await api.get("/admin/backup/status");
      if (data?.success) {
        setStatusData(data);
        setBackupEmail(data.backupEmail || data.envBackupEmail || "");
        setBackupFrequencyDays(Number(data.backupFrequencyDays) || 15);
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || "Failed to load backup status.", "error");
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleSaveSettings = async () => {
    const cleanEmail = String(backupEmail || "").trim();
    const freq = Math.max(1, Math.min(365, Math.floor(Number(backupFrequencyDays) || 15)));
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showToast?.("Please enter a valid recipient email address.", "error");
      return;
    }

    setSavingSettings(true);
    try {
      const { data } = await api.put("/admin/backup/settings", {
        backupEmail: cleanEmail,
        backupFrequencyDays: freq,
      });
      setBackupEmail(data?.backupEmail ?? cleanEmail);
      setBackupFrequencyDays(Number(data?.backupFrequencyDays) || freq);
      showToast?.(data?.message || "Backup schedule settings saved.", "success");
      await fetchStatus();
    } catch (err) {
      showToast?.(err.response?.data?.message || "Failed to save backup settings.", "error");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSendBackupEmailNow = async () => {
    const cleanEmail = String(backupEmail || "").trim();
    if (!cleanEmail) {
      showToast?.("Enter a recipient email address first.", "error");
      return;
    }

    setSendingEmail(true);
    try {
      const { data } = await api.post("/admin/backup/send-email", { email: cleanEmail });
      showToast?.(data?.message || `Backup email sent to ${cleanEmail}.`, "success");
      await fetchStatus();
    } catch (err) {
      showToast?.(err.response?.data?.message || "Failed to send backup email.", "error");
    } finally {
      setSendingEmail(false);
    }
  };

  const parseBackupFile = (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".json")) {
      showToast?.("Please select a valid .json backup file.", "error");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const json = JSON.parse(String(e.target?.result || ""));
        if (!json || !json.collections || typeof json.collections !== "object") {
          showToast?.('Invalid backup JSON: missing "collections" object.', "error");
          return;
        }
        const entries = Object.entries(json.collections)
          .filter(([name, docs]) => name && !name.startsWith("system.") && Array.isArray(docs))
          .map(([name, docs]) => ({ name, count: docs.length }))
          .sort((a, b) => a.name.localeCompare(b.name));

        if (entries.length === 0) {
          showToast?.("No restorable collections found in this backup file.", "error");
          return;
        }

        setSelectedFileName(file.name);
        setParsedBackup(json);
        setPreviewCollections(entries);
      } catch {
        showToast?.("Could not parse JSON file. Ensure it is a valid Visavo backup.", "error");
      }
    };
    reader.readAsText(file);
  };

  const clearSelectedBackup = () => {
    setSelectedFileName("");
    setParsedBackup(null);
    setPreviewCollections([]);
    setShowRestoreConfirm(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleConfirmRestore = async () => {
    if (!parsedBackup) return;
    setRestoring(true);
    try {
      const { data } = await api.post("/admin/backup/upload-restore", {
        backupData: parsedBackup,
      });
      showToast?.(data?.message || "Database restored successfully.", "success");
      clearSelectedBackup();
      await fetchStatus();
    } catch (err) {
      showToast?.(err.response?.data?.message || "Failed to restore database.", "error");
    } finally {
      setRestoring(false);
    }
  };

  const formatDateTime = (val) => {
    if (!val) return "Never sent";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return "Never sent";
    return d.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
            <Database size={20} className="text-cyan" />
            Database Backup & 15-Day Email System
          </h2>
          <p className="text-xs text-text-muted mt-1">
            Automated full MongoDB JSON snapshots emailed every {backupFrequencyDays} days (email-only delivery, no server file or download endpoint), plus 1-click restore.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<RefreshCw size={14} className={loadingStatus ? "animate-spin" : ""} />}
            onClick={fetchStatus}
            disabled={loadingStatus}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Live Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-surface-2 p-4">
          <div className="flex items-center gap-2 text-xs text-text-muted mb-1">
            <Mail size={14} className="text-cyan" />
            Active Backup Email
          </div>
          <div className="text-sm font-semibold text-text-primary break-all">
            {loadingStatus
              ? "Loading..."
              : statusData?.effectiveBackupEmail || (
                  <span className="text-amber-400">Not configured</span>
                )}
          </div>
          {!loadingStatus && statusData?.backupEmail && (
            <span className="inline-block mt-1 text-[11px] font-medium text-emerald-400">
              Saved in DB
            </span>
          )}
          {!loadingStatus && !statusData?.backupEmail && statusData?.envBackupEmail && (
            <span className="inline-block mt-1 text-[11px] font-medium text-cyan">
              Using .env fallback
            </span>
          )}
        </div>

        <div className="rounded-xl border border-border bg-surface-2 p-4">
          <div className="flex items-center gap-2 text-xs text-text-muted mb-1">
            <CheckCircle2 size={14} className="text-emerald-400" />
            Last Backup Sent
          </div>
          <div className="text-sm font-semibold text-text-primary">
            {loadingStatus ? "Loading..." : formatDateTime(statusData?.lastBackupSentAt)}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface-2 p-4">
          <div className="flex items-center gap-2 text-xs text-text-muted mb-1">
            <Clock size={14} className="text-cyan" />
            Next Scheduled Backup
          </div>
          <div className="text-sm font-semibold text-text-primary">
            {loadingStatus
              ? "Loading..."
              : statusData?.nextBackupDueAt
              ? `${formatDateTime(statusData.nextBackupDueAt)} (${statusData.daysUntilNextBackup}d left)`
              : "Due on next hourly check"}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface-2 p-4">
          <div className="flex items-center gap-2 text-xs text-text-muted mb-1">
            <Database size={14} className="text-amber-400" />
            Live Database Size
          </div>
          <div className="text-sm font-semibold text-text-primary">
            {loadingStatus
              ? "Loading..."
              : `${statusData?.collectionStats?.length || 0} collections · ${(statusData?.totalDocuments || 0).toLocaleString()} docs`}
          </div>
        </div>
      </div>

      {/* Automated Email Schedule Settings */}
      <div className="rounded-xl border border-border bg-surface-2 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail size={16} className="text-cyan" />
            <h3 className="text-sm font-semibold text-text-primary">
              Automated Email Backup Schedule
            </h3>
          </div>
          {statusData?.effectiveBackupEmail ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-500">
              <CheckCircle2 size={12} />
              Configured: {statusData.effectiveBackupEmail}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-500">
              No backup email saved yet
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-2">
            <Input
              label="Backup Recipient Email"
              type="email"
              placeholder="admin@visavo.in"
              value={backupEmail}
              onChange={(e) => setBackupEmail(e.target.value)}
              helper="Full database JSON snapshot is attached and emailed here automatically."
            />
            {Array.isArray(statusData?.suggestedEmails) && statusData.suggestedEmails.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] text-text-muted">Quick select:</span>
                {statusData.suggestedEmails.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setBackupEmail(em)}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                      backupEmail === em
                        ? "border-cyan bg-cyan/15 text-cyan font-medium"
                        : "border-border bg-surface text-text-secondary hover:border-cyan/50"
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <Input
              label="Frequency (Days)"
              type="number"
              min={1}
              max={365}
              value={backupFrequencyDays}
              onChange={(e) => setBackupFrequencyDays(e.target.value)}
              helper="Default: 15 days"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-border">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Mail size={14} />}
            loading={sendingEmail}
            onClick={handleSendBackupEmailNow}
          >
            Send Backup Email Now
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Save size={14} />}
            loading={savingSettings}
            onClick={handleSaveSettings}
          >
            Save Schedule Settings
          </Button>
        </div>
      </div>

      {/* 1-Click Upload & Restore */}
      <div className="rounded-xl border border-border bg-surface-2 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
              <UploadCloud size={16} className="text-amber-400" />
              Upload & Restore Backup (.json)
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              Upload a Visavo `.json` backup file to preview collections and restore your database.
            </p>
          </div>
          {parsedBackup && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Trash2 size={14} />}
              onClick={clearSelectedBackup}
            >
              Clear File
            </Button>
          )}
        </div>

        {!parsedBackup ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer?.files?.[0];
              if (file) parseBackupFile(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
              dragOver
                ? "border-cyan bg-cyan/10"
                : "border-border hover:border-cyan/50 hover:bg-surface-3/40"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => parseBackupFile(e.target.files?.[0])}
            />
            <FileJson size={28} className="mx-auto text-cyan mb-2" />
            <p className="text-sm font-medium text-text-primary">
              Drop your Visavo backup `.json` file here, or click to browse
            </p>
            <p className="text-xs text-text-muted mt-1">
              Supports `.json` backup files received via Automated Email Backup
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan/30 bg-cyan/5 px-4 py-3">
              <div className="text-xs text-text-primary">
                <span className="font-semibold">{selectedFileName}</span>
                {parsedBackup.timestamp && (
                  <span className="text-text-muted ml-2">
                    Snapshot: {formatDateTime(parsedBackup.timestamp)}
                  </span>
                )}
              </div>
              <span className="text-xs font-medium text-cyan">
                {previewCollections.length} collections ·{" "}
                {previewCollections.reduce((sum, c) => sum + c.count, 0).toLocaleString()} documents
              </span>
            </div>

            <div className="max-h-56 overflow-y-auto rounded-lg border border-border divide-y divide-border">
              {previewCollections.map((col) => (
                <div key={col.name} className="flex items-center justify-between px-4 py-2 text-xs">
                  <span className="font-mono text-text-primary">{col.name}</span>
                  <span className="text-text-muted">{col.count.toLocaleString()} docs</span>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <Button
                variant="danger"
                size="sm"
                leftIcon={<AlertTriangle size={14} />}
                onClick={() => setShowRestoreConfirm(true)}
              >
                Restore Database from Backup
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {showRestoreConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-md space-y-4 border border-red-500/40">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 text-red-400">
                <AlertTriangle size={20} />
                <h4 className="font-semibold text-base">Confirm Database Restore</h4>
              </div>
              <button
                type="button"
                onClick={() => setShowRestoreConfirm(false)}
                className="text-text-muted hover:text-text-primary"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-text-secondary leading-relaxed">
              This will <strong className="text-red-400">replace all existing documents</strong> in{" "}
              <strong>{previewCollections.length}</strong> collection(s) with the data from{" "}
              <span className="font-mono text-xs">{selectedFileName}</span>. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowRestoreConfirm(false)}
                disabled={restoring}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={restoring}
                onClick={handleConfirmRestore}
              >
                Yes, Restore Now
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default DatabaseBackupManager;
