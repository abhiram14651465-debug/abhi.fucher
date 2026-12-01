import React, { useState, useMemo, useEffect } from "react";
import {
  ShieldCheck,
  Lock,
  Unlock,
  Eye,
  UserCog,
  Activity,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  HardDrive,
  Mic,
  Ban,
} from "lucide-react";
import {
  BusinessProject,
  BusinessTask,
  Language,
  SystemLogEntry,
  UserRole,
} from "../types";
import { getT } from "../i18n/translations";
import { calculateLocalStorageBytes } from "../hooks/usePersistentState";
import { getStoredUserGeminiKey } from "../utils/apiHeaders";
import { formatByokError, testByokConnectionClient } from "../utils/geminiClient";

interface AdminTabProps {
  language: Language;
  role: UserRole;
  setRole: (role: UserRole) => void;
  tasks: BusinessTask[];
  projects: BusinessProject[];
  logs: SystemLogEntry[];
  setLogs: React.Dispatch<React.SetStateAction<SystemLogEntry[]>>;
  adminPin: string;
  setAdminPin: (val: string) => void;
  adminUnlocked: boolean;
  onUnlockAdmin: () => void;
  onLockAdmin: () => void;
  onPinUpdated: (hasPin: boolean) => void;
  onLog: (
    level: "info" | "warning" | "error",
    source: "health",
    message: string,
    code?: string,
    latencyMs?: number
  ) => void;
}

export const AdminTab: React.FC<AdminTabProps> = ({
  language,
  role,
  setRole,
  tasks,
  projects,
  logs,
  setLogs,
  adminPin,
  setAdminPin,
  adminUnlocked,
  onUnlockAdmin,
  onLockAdmin,
  onPinUpdated,
  onLog,
}) => {
  const t = getT(language);
  const todayISO = new Date().toISOString().slice(0, 10);
  const [reportDate, setReportDate] = useState(todayISO);
  const [healthStatus, setHealthStatus] = useState<"unknown" | "healthy" | "degraded">(
    "unknown"
  );
  const [checkingHealth, setCheckingHealth] = useState(false);

  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);

  const [currentPinInput, setCurrentPinInput] = useState("");
  const [newPinInput, setNewPinInput] = useState("");
  const [pinCfgError, setPinCfgError] = useState<string | null>(null);
  const [pinCfgSuccess, setPinCfgSuccess] = useState<string | null>(null);

  const isLocked = Boolean(adminPin) && !adminUnlocked;

  const storageKB = useMemo(() => {
    const bytes = calculateLocalStorageBytes();
    return (bytes / 1024).toFixed(1);
  }, [tasks, projects, logs]);

  const speechAvailable = useMemo(() => {
    if (typeof window === "undefined") return false;
    const win = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    return Boolean(
      (win.SpeechRecognition || win.webkitSpeechRecognition) && "speechSynthesis" in window
    );
  }, []);

  const checkHealth = async () => {
    setCheckingHealth(true);
    try {
      const result = await testByokConnectionClient(language);
      setHealthStatus("healthy");
      onLog(
        "info",
        "health",
        `Client BYOK check passed (${result.model} · localStorage key)`,
        "OK",
        result.latencyMs
      );
    } catch (err) {
      const formatted = formatByokError(err, language);
      setHealthStatus("degraded");
      onLog("error", "health", formatted.message, formatted.code);
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    if (!isLocked) {
      const key = getStoredUserGeminiKey();
      setHealthStatus(key ? "healthy" : "degraded");
    }
  }, [isLocked]);

  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    projects.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [projects]);

  const reportStats = useMemo(() => {
    const total = tasks.length;
    const pending = tasks.filter((x) => x.status === "pending").length;
    const completed = tasks.filter((x) => x.status === "completed").length;
    const failed = tasks.filter((x) => x.status === "failed").length;
    const archived = tasks.filter((x) => x.status === "archived").length;

    const activityForDate = tasks.filter((tk) => {
      const createdDay = tk.createdAt.slice(0, 10);
      const updatedDay = tk.updatedAt.slice(0, 10);
      const dueDay = tk.dueDate;
      return createdDay === reportDate || updatedDay === reportDate || dueDay === reportDate;
    });

    const dueOnDate = tasks.filter((tk) => tk.dueDate === reportDate).length;

    return { total, pending, completed, failed, archived, dueOnDate, activityForDate };
  }, [tasks, reportDate]);

  const clearNonErrorLogs = () => {
    setLogs((prev) => prev.filter((l) => l.level === "error"));
  };

  const handlePinUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === adminPin) {
      setPinError(false);
      setPinInput("");
      onUnlockAdmin();
    } else {
      setPinError(true);
    }
  };

  const handleSavePinConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setPinCfgError(null);
    setPinCfgSuccess(null);

    if (adminPin && currentPinInput.trim() !== adminPin) {
      setPinCfgError(t.admin.pinCurrentErr);
      return;
    }

    const cleaned = newPinInput.trim();
    if (!/^\d{4}$/.test(cleaned)) {
      setPinCfgError(t.admin.pinValidationErr);
      return;
    }

    setAdminPin(cleaned);
    setCurrentPinInput("");
    setNewPinInput("");
    setPinCfgSuccess(t.admin.pinSavedMsg);
    onPinUpdated(true);
  };

  const handleRemovePinConfig = () => {
    setPinCfgError(null);
    setPinCfgSuccess(null);
    if (adminPin && currentPinInput.trim() !== adminPin) {
      setPinCfgError(t.admin.pinCurrentErr);
      return;
    }
    setAdminPin("");
    setCurrentPinInput("");
    setNewPinInput("");
    setPinCfgSuccess(t.admin.pinRemovedMsg);
    onPinUpdated(false);
  };

  if (isLocked) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">{t.admin.pinTitle}</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {t.admin.pinSubtitle}
          </p>

          <form onSubmit={handlePinUnlock} className="mt-5 space-y-3">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, ""));
                setPinError(false);
              }}
              placeholder={t.admin.pinPlaceholder}
              autoFocus
              className="min-h-[46px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2 text-center font-mono text-lg tracking-[0.5em] text-slate-900 dark:text-slate-100 placeholder:tracking-normal placeholder:text-xs dark:placeholder:text-slate-500 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />

            {pinError && (
              <p className="text-xs font-medium text-red-700 dark:text-red-400">{t.admin.pinIncorrect}</p>
            )}

            <button
              type="submit"
              disabled={pinInput.length !== 4}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Unlock className="h-4 w-4" />
              <span>{t.admin.pinUnlock}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{t.admin.title}</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{t.admin.subtitle}</p>
        </div>

        {adminPin && (
          <button
            type="button"
            onClick={onLockAdmin}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{t.admin.lockAdmin}</span>
          </button>
        )}
      </div>

      {/* Row 1: Role Switch + Strict Privacy Status Badge */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Role-Based Access Switch */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.admin.roleCardTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t.admin.roleCardDesc}
              </p>
            </div>
            <UserCog className="h-5 w-5 shrink-0 text-slate-400 dark:text-slate-500" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setRole("admin")}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                role === "admin"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>{t.roleAdmin}</span>
            </button>

            <button
              type="button"
              onClick={() => setRole("viewer")}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                role === "viewer"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Eye className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>{t.roleViewer}</span>
            </button>
          </div>
        </section>

        {/* Strict Privacy Status Badge & Zero-Access Verification */}
        <section className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/25 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.admin.privacyTitle}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>{t.admin.privacyBadge}</span>
            </span>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {t.admin.privacyDesc}
          </p>

          <ul className="mt-3 divide-y divide-emerald-100 dark:divide-emerald-900/50 rounded-lg border border-emerald-200/80 dark:border-emerald-900/60 bg-white dark:bg-slate-900">
            {t.admin.privacyChecks.map((item, idx) => (
              <li
                key={idx}
                className="flex items-center justify-between px-3 py-2 text-xs"
              >
                <span className="font-medium text-slate-800 dark:text-slate-200">{item.label}</span>
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                  <Ban className="h-3.5 w-3.5" />
                  <span>{item.status}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Row 2: Daily In-App Report (Assistant Tasks Only) */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.admin.dailyReportTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.admin.dailyReportNote}</p>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="report-date"
              className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
            >
              {t.admin.reportDate}:
            </label>
            <input
              id="report-date"
              type="date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: t.admin.metrics.total, value: reportStats.total, tone: "text-slate-900 dark:text-slate-100" },
            { label: t.admin.metrics.pending, value: reportStats.pending, tone: "text-amber-700 dark:text-amber-400" },
            {
              label: t.admin.metrics.completed,
              value: reportStats.completed,
              tone: "text-emerald-700 dark:text-emerald-400",
            },
            { label: t.admin.metrics.failed, value: reportStats.failed, tone: "text-red-700 dark:text-red-400" },
            { label: t.admin.metrics.archived, value: reportStats.archived, tone: "text-slate-500 dark:text-slate-400" },
            { label: t.admin.metrics.dueSelected, value: reportStats.dueOnDate, tone: "text-blue-700 dark:text-blue-400" },
          ].map((metric, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/60 px-3 py-2.5"
            >
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{metric.label}</div>
              <div className={`mt-1 font-mono text-xl font-semibold tabular-nums ${metric.tone}`}>
                {metric.value}
              </div>
            </div>
          ))}
        </div>

        {/* Tasks Activity Table for Selected Date */}
        <div className="mt-4 overflow-x-auto">
          {reportStats.activityForDate.length === 0 ? (
            <p className="py-4 text-xs text-slate-500 dark:text-slate-400">{t.tasks.emptyTitle}</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">{t.tasks.taskTitle}</th>
                  <th className="py-2 pr-3 font-medium">{t.projects.statusLabel}</th>
                  <th className="py-2 pr-3 font-medium">{t.tasks.projectLink}</th>
                  <th className="py-2 font-medium text-right">{t.tasks.dueDate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {reportStats.activityForDate.map((tk) => (
                  <tr key={tk.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">{tk.title}</td>
                    <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">
                      {t.tasks.statuses[tk.status]}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500 dark:text-slate-400">
                      {tk.projectId ? projectMap.get(tk.projectId) || "—" : "—"}
                    </td>
                    <td className="py-2.5 font-mono tabular-nums text-right text-slate-600 dark:text-slate-400">
                      {tk.dueDate || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Row 3: System Health & Error Alert Logs */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-slate-600 dark:text-slate-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t.admin.healthTitle}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={checkHealth}
              disabled={checkingHealth}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? "animate-spin" : ""}`} />
              <span>{checkingHealth ? t.admin.testing : t.admin.testConnection}</span>
            </button>

            {logs.length > 0 && (
              <button
                type="button"
                onClick={clearNonErrorLogs}
                className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                {t.admin.clearLogs}
              </button>
            )}
          </div>
        </div>

        {/* Diagnostic Summary Strip */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs">
            <span className="text-slate-600 dark:text-slate-400">{t.admin.apiStatus}</span>
            <span
              className={`font-semibold ${
                healthStatus === "healthy"
                  ? "text-emerald-700 dark:text-emerald-400"
                  : healthStatus === "degraded"
                  ? "text-red-700 dark:text-red-400"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {healthStatus === "healthy"
                ? t.admin.healthy
                : healthStatus === "degraded"
                ? t.admin.degraded
                : "—"}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <HardDrive className="h-3.5 w-3.5" />
              <span>{t.admin.storageUsed}</span>
            </span>
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {storageKB} KB
            </span>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <Mic className="h-3.5 w-3.5" />
              <span>{t.admin.speechStatus}</span>
            </span>
            <span
              className={`font-semibold ${
                speechAvailable ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"
              }`}
            >
              {speechAvailable ? t.admin.available : t.admin.unavailable}
            </span>
          </div>
        </div>

        {/* Real Event & Error Alert Log Stream */}
        <div className="mt-4 max-h-72 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {logs.length === 0 ? (
            <div className="p-4 text-xs text-slate-500 dark:text-slate-400">{t.admin.noLogs}</div>
          ) : (
            logs.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col gap-1 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2 min-w-0">
                  {entry.level === "error" ? (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
                  ) : entry.level === "warning" ? (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                      [{entry.source}]
                    </span>{" "}
                    <span
                      className={
                        entry.level === "error"
                          ? "font-medium text-red-800 dark:text-red-300"
                          : "text-slate-800 dark:text-slate-200"
                      }
                    >
                      {entry.message}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500 shrink-0 pl-5 sm:pl-0">
                  {entry.code && <span>{entry.code}</span>}
                  {entry.latencyMs !== undefined && <span>{entry.latencyMs}ms</span>}
                  <span>
                    {new Date(entry.timestamp).toLocaleTimeString(
                      language === "hi" ? "hi-IN" : "en-IN",
                      { hour: "2-digit", minute: "2-digit", second: "2-digit" }
                    )}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Row 4: Admin PIN Lock Configuration (Strictly inside AdminTab) */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <form onSubmit={handleSavePinConfig} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-slate-700 dark:text-slate-300" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.admin.pinSectionTitle}
              </h2>
            </div>
            <span
              className={`text-xs font-medium ${
                adminPin
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {adminPin ? t.admin.pinStatusSet : t.admin.pinStatusUnset}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {t.admin.pinSectionDesc}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {adminPin && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.admin.currentPinLabel}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={currentPinInput}
                  onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, ""))}
                  placeholder="••••"
                  className="min-h-[42px] w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-sm tracking-widest text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
              </div>
            )}

            <div className={adminPin ? "" : "sm:col-span-2"}>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.admin.newPinLabel}
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPinInput}
                onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ""))}
                placeholder="1234"
                className="min-h-[42px] w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-sm tracking-widest text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {pinCfgError && (
            <p className="text-xs font-medium text-red-700 dark:text-red-400">{pinCfgError}</p>
          )}
          {pinCfgSuccess && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{pinCfgSuccess}</span>
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {adminPin && (
              <button
                type="button"
                onClick={handleRemovePinConfig}
                className="min-h-[38px] rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/40 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60"
              >
                {t.admin.removePin}
              </button>
            )}
            <button
              type="submit"
              className="min-h-[38px] rounded-lg bg-slate-900 dark:bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-700"
            >
              {t.admin.savePin}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
