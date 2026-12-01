import React, { useState } from "react";
import {
  CheckCircle2,
  ShieldCheck,
  Archive,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  X,
  Plus,
} from "lucide-react";
import {
  ApprovedMemoryFact,
  Language,
  MemoryCandidate,
  UserRole,
} from "../types";
import { getT } from "../i18n/translations";

interface MemoryTabProps {
  language: Language;
  role: UserRole;
  pendingMemories: MemoryCandidate[];
  setPendingMemories: React.Dispatch<React.SetStateAction<MemoryCandidate[]>>;
  approvedMemories: ApprovedMemoryFact[];
  setApprovedMemories: React.Dispatch<React.SetStateAction<ApprovedMemoryFact[]>>;
}

export const MemoryTab: React.FC<MemoryTabProps> = ({
  language,
  role,
  pendingMemories,
  setPendingMemories,
  approvedMemories,
  setApprovedMemories,
}) => {
  const t = getT(language);
  const isViewer = role === "viewer";

  const [factInput, setFactInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const visibleApproved = approvedMemories.filter((m) =>
    showArchived ? m.archived : !m.archived
  );

  const handleDirectApproveAndSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewer || !factInput.trim()) return;
    const now = new Date().toISOString();
    const newFact: ApprovedMemoryFact = {
      id: `mem_${Date.now()}`,
      fact: factInput.trim(),
      category: categoryInput.trim() || (language === "hi" ? "व्यवसाय" : "Business"),
      activeInPrompt: true,
      archived: false,
      approvedAt: now,
      updatedAt: now,
    };
    setApprovedMemories((prev) => [newFact, ...prev]);
    setFactInput("");
    setCategoryInput("");
  };

  const handleQueueDraft = () => {
    if (isViewer || !factInput.trim()) return;
    const candidate: MemoryCandidate = {
      id: `cand_${Date.now()}`,
      fact: factInput.trim(),
      category: categoryInput.trim() || (language === "hi" ? "व्यवसाय" : "Business"),
      source: "manual",
      createdAt: new Date().toISOString(),
    };
    setPendingMemories((prev) => [candidate, ...prev]);
    setFactInput("");
    setCategoryInput("");
  };

  const approvePending = (candidate: MemoryCandidate) => {
    if (isViewer) return;
    const now = new Date().toISOString();
    const approved: ApprovedMemoryFact = {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fact: candidate.fact,
      category: candidate.category,
      activeInPrompt: true,
      archived: false,
      approvedAt: now,
      updatedAt: now,
    };
    setApprovedMemories((prev) => [approved, ...prev]);
    setPendingMemories((prev) => prev.filter((c) => c.id !== candidate.id));
  };

  const dismissPending = (id: string) => {
    if (isViewer) return;
    setPendingMemories((prev) => prev.filter((c) => c.id !== id));
  };

  const togglePromptActive = (id: string) => {
    if (isViewer) return;
    setApprovedMemories((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              activeInPrompt: !m.activeInPrompt,
              updatedAt: new Date().toISOString(),
            }
          : m
      )
    );
  };

  const toggleArchive = (id: string) => {
    if (isViewer) return;
    setApprovedMemories((prev) =>
      prev.map((m) =>
        m.id === id
          ? { ...m, archived: !m.archived, updatedAt: new Date().toISOString() }
          : m
      )
    );
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{t.memory.title}</h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{t.memory.subtitle}</p>
      </div>

      {/* Add Private Fact Form */}
      <form
        onSubmit={handleDirectApproveAndSave}
        className="mt-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5"
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.memory.addFormTitle}</h2>
        <div className="mt-3 grid gap-3">
          <textarea
            rows={2}
            value={factInput}
            onChange={(e) => setFactInput(e.target.value)}
            placeholder={t.memory.factPlaceholder}
            disabled={isViewer}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="text"
              value={categoryInput}
              onChange={(e) => setCategoryInput(e.target.value)}
              placeholder={t.memory.categoryPlaceholder}
              disabled={isViewer}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none sm:max-w-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isViewer || !factInput.trim()}
                onClick={handleQueueDraft}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Plus className="h-4 w-4" />
                <span>{t.memory.queueForApproval}</span>
              </button>

              <button
                type="submit"
                disabled={isViewer || !factInput.trim()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{t.memory.approveAndSave}</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Pending Approval Queue */}
      <section className="mt-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.memory.pendingTitle}{" "}
              <span className="ml-1 font-mono text-sm tabular-nums text-amber-700 dark:text-amber-400">
                ({pendingMemories.length})
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.memory.pendingDesc}</p>
          </div>
        </div>

        <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
          {pendingMemories.length === 0 ? (
            <div className="p-5 text-sm text-slate-500 dark:text-slate-400">{t.memory.pendingEmpty}</div>
          ) : (
            pendingMemories.map((cand) => (
              <div
                key={cand.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-amber-700 dark:text-amber-400">{cand.category}</span>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">
                      {new Date(cand.createdAt).toLocaleString(
                        language === "hi" ? "hi-IN" : "en-IN",
                        { dateStyle: "short", timeStyle: "short" }
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">{cand.fact}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isViewer}
                    onClick={() => approvePending(cand)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{t.memory.approveAndSave}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isViewer}
                    onClick={() => dismissPending(cand.id)}
                    aria-label={t.memory.dismiss}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{t.memory.dismiss}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Approved Active Memory */}
      <section className="mt-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.memory.approvedTitle}{" "}
              <span className="ml-1 font-mono text-sm tabular-nums text-slate-500 dark:text-slate-400">
                ({approvedMemories.filter((m) => !m.archived && m.activeInPrompt).length})
              </span>
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {showArchived ? t.memory.hideArchived : t.memory.showArchived}
          </button>
        </div>

        <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
          {visibleApproved.length === 0 ? (
            <div className="p-6 text-sm text-slate-500 dark:text-slate-400">{t.memory.approvedEmpty}</div>
          ) : (
            visibleApproved.map((mem) => (
              <div
                key={mem.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-200">{mem.category}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        mem.activeInPrompt && !mem.archived
                          ? "font-medium text-emerald-700 dark:text-emerald-400"
                          : "text-slate-500 dark:text-slate-400"
                      }
                    >
                      {mem.activeInPrompt ? t.memory.activeInPrompt : t.memory.pausedInPrompt}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(mem.approvedAt).toLocaleDateString(
                        language === "hi" ? "hi-IN" : "en-IN"
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-900 dark:text-slate-100">{mem.fact}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!mem.archived && (
                    <button
                      type="button"
                      disabled={isViewer}
                      onClick={() => togglePromptActive(mem.id)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {mem.activeInPrompt ? (
                        <>
                          <PauseCircle className="h-3.5 w-3.5" />
                          <span>{t.memory.togglePause}</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{t.memory.toggleResume}</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isViewer}
                    onClick={() => toggleArchive(mem.id)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    {mem.archived ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t.memory.restore}</span>
                      </>
                    ) : (
                      <>
                        <Archive className="h-3.5 w-3.5" />
                        <span>{t.memory.archive}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
