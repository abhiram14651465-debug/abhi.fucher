import React, { useState } from "react";
import {
  Search,
  ExternalLink,
  BookPlus,
  Archive,
  RotateCcw,
  Loader2,
  AlertCircle,
  Globe,
  Check,
  Download,
} from "lucide-react";
import { Language, ResearchEntry, ResearchMode, UserRole } from "../types";
import { getT } from "../i18n/translations";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { ByokStatusPill } from "./ByokStatusPill";
import {
  fetchPublicResearchSources,
  generateFreeResearchSummary,
} from "../utils/publicResearch";
import {
  formatByokError,
  generateGroundedResearchClient,
} from "../utils/geminiClient";

interface ResearchTabProps {
  language: Language;
  role: UserRole;
  hasApiKey: boolean;
  onOpenByokModal: () => void;
  entries: ResearchEntry[];
  setEntries: React.Dispatch<React.SetStateAction<ResearchEntry[]>>;
  onSaveToKnowledge: (title: string, content: string) => void;
  onLog: (
    level: "info" | "warning" | "error",
    source: "research",
    message: string,
    code?: string,
    latencyMs?: number
  ) => void;
}

const RESEARCH_MODES: ResearchMode[] = [
  "deep_analysis",
  "pros_cons",
  "fact_check",
  "simple_summary",
];

export const ResearchTab: React.FC<ResearchTabProps> = ({
  language,
  role,
  hasApiKey,
  onOpenByokModal,
  entries,
  setEntries,
  onSaveToKnowledge,
  onLog,
}) => {
  const t = getT(language);
  const isViewer = role === "viewer";

  const [query, setQuery] = useState("");
  const [selectedMode, setSelectedMode] = useState<ResearchMode>("deep_analysis");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const visibleEntries = entries.filter((e) => (showArchived ? e.archived : !e.archived));

  const runResearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q || loading) return;

    setLoading(true);
    setErrorMsg(null);
    const startedAt = Date.now();

    try {
      const preFetchedSources = await fetchPublicResearchSources(q);

      if (!hasApiKey) {
        const answer = generateFreeResearchSummary(
          q,
          selectedMode,
          language,
          preFetchedSources
        );
        const newEntry: ResearchEntry = {
          id: `res_${Date.now()}`,
          query: q,
          mode: selectedMode,
          answer,
          sources: preFetchedSources,
          searchQueries: [q],
          createdAt: new Date().toISOString(),
          latencyMs: Date.now() - startedAt,
          archived: false,
        };

        setEntries((prev) => [newEntry, ...prev]);
        if (!overrideQuery) setQuery("");
        onLog(
          "info",
          "research",
          `Free Research (${newEntry.mode}) fetched ${newEntry.sources.length} Wikipedia/OpenAlex sources`,
          "OK",
          newEntry.latencyMs
        );
        return;
      }

      const data = await generateGroundedResearchClient({
        query: q,
        mode: selectedMode,
        language,
        preFetchedSources,
      });

      const newEntry: ResearchEntry = {
        id: `res_${Date.now()}`,
        query: q,
        mode: data.mode,
        answer: data.answer || "",
        sources: data.sources,
        searchQueries: data.searchQueries,
        createdAt: new Date().toISOString(),
        latencyMs: data.latencyMs,
        archived: false,
      };

      setEntries((prev) => [newEntry, ...prev]);
      if (!overrideQuery) setQuery("");
      onLog(
        "info",
        "research",
        `Research (${newEntry.mode}) completed with ${newEntry.sources.length} citations`,
        "OK",
        data.latencyMs
      );
    } catch (err) {
      const formatted = formatByokError(err, language);
      setErrorMsg(formatted.message);
      onLog("error", "research", formatted.message, formatted.code);
    } finally {
      setLoading(false);
    }
  };

  const toggleArchive = (id: string) => {
    if (isViewer) return;
    setEntries((prev) =>
      prev.map((entry) =>
        entry.id === id ? { ...entry, archived: !entry.archived } : entry
      )
    );
  };

  const handleSaveKnowledge = (entry: ResearchEntry) => {
    if (isViewer) return;
    const modeTitle = entry.mode ? ` [${t.research.modes[entry.mode]}]` : "";
    const sourcesBlock =
      entry.sources.length > 0
        ? `\n\n## ${t.research.sourcesTitle}\n` +
          entry.sources
            .map(
              (s, idx) =>
                `${idx + 1}. [${s.title}](${s.uri})${
                  s.provider ? ` (${t.research.providerLabels[s.provider]})` : ""
                }`
            )
            .join("\n")
        : "";
    onSaveToKnowledge(`${entry.query}${modeTitle}`, `${entry.answer}${sourcesBlock}`);
    setSavedIds((prev) => ({ ...prev, [entry.id]: true }));
  };

  const handleDownloadTxt = (entry: ResearchEntry) => {
    const modeName = entry.mode ? t.research.modes[entry.mode] : t.research.modes.deep_analysis;
    const sourcesLines =
      entry.sources.length > 0
        ? entry.sources
            .map(
              (s, idx) =>
                `[${idx + 1}] ${s.title} (${
                  s.provider
                    ? t.research.providerLabels[s.provider]
                    : t.research.providerLabels.web
                })\n    ${s.uri}`
            )
            .join("\n")
        : t.research.noSources;

    const reportText = [
      t.research.reportHeader,
      "=".repeat(44),
      `${t.research.reportQueryLabel}: ${entry.query}`,
      `${t.research.reportModeLabel}: ${modeName}`,
      `${t.research.reportDateLabel}: ${new Date(entry.createdAt).toLocaleString(
        language === "hi" ? "hi-IN" : "en-IN"
      )}`,
      "",
      t.research.reportFindingsHeader,
      "-".repeat(44),
      entry.answer,
      "",
      t.research.reportSourcesHeader,
      "-".repeat(44),
      sourcesLines,
      "",
    ].join("\n");

    const blob = new Blob([reportText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const safeSlug = entry.query
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097f]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
    const link = document.createElement("a");
    link.href = url;
    link.download = `abhi-fucher-${safeSlug || "research"}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{t.research.title}</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{t.research.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ByokStatusPill
            language={language}
            hasApiKey={hasApiKey}
            onClick={onOpenByokModal}
          />
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className="min-h-[36px] rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {showArchived ? t.research.hideArchived : t.research.showArchived}
          </button>
        </div>
      </div>

      {!hasApiKey && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-2.5 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
          <span>{t.research.freeModeBanner}</span>
          <button
            type="button"
            onClick={onOpenByokModal}
            className="font-semibold text-indigo-700 underline-offset-2 hover:underline dark:text-indigo-300 whitespace-nowrap"
          >
            {t.research.connectForSynthesis}
          </button>
        </div>
      )}

      {/* Quick Research Mode Selector */}
      <div className="mt-4">
        <div className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
          {t.research.modeLabel}
        </div>
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 p-1.5 w-fit dark:border-slate-800 dark:bg-slate-900"
          role="group"
          aria-label={t.research.modeLabel}
        >
          {RESEARCH_MODES.map((modeKey) => {
            const active = selectedMode === modeKey;
            return (
              <button
                key={modeKey}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedMode(modeKey)}
                className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-transparent text-slate-700 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                {t.research.modes[modeKey]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Research Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runResearch();
        }}
        className="mt-4 flex flex-col gap-2 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.research.placeholder}
            className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>
        <button
          type="submit"
          disabled={!query.trim() || loading}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:from-emerald-700 hover:to-teal-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t.research.searching}</span>
            </>
          ) : (
            <>
              <Globe className="h-4 w-4" />
              <span>{t.research.runResearch}</span>
            </>
          )}
        </button>
      </form>

      {errorMsg && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Results / Empty State */}
      <div className="mt-6 space-y-5">
        {visibleEntries.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t.research.emptyTitle}</h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{t.research.emptyDesc}</p>
            <div className="mt-4 grid gap-2">
              {t.research.sampleQueries.map((sample, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => runResearch(sample)}
                  className="flex min-h-[44px] items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-left text-sm text-slate-800 hover:border-blue-300 hover:bg-blue-50/40 transition-colors dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:border-blue-700 dark:hover:bg-slate-800"
                >
                  <span>{sample}</span>
                  <Search className="ml-3 h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          visibleEntries.map((entry) => (
            <article
              key={entry.id}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 sm:text-lg">
                    {entry.query}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    {entry.mode && (
                      <>
                        <span className="font-semibold text-blue-700 dark:text-blue-400">
                          {t.research.modes[entry.mode]}
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-mono tabular-nums">
                      {new Date(entry.createdAt).toLocaleString(
                        language === "hi" ? "hi-IN" : "en-IN",
                        { dateStyle: "medium", timeStyle: "short" }
                      )}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {entry.sources.length} {t.research.sourcesTitle}
                    </span>
                    {entry.latencyMs !== undefined && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{entry.latencyMs}ms</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadTxt(entry)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t.research.downloadReport}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isViewer || savedIds[entry.id]}
                    onClick={() => handleSaveKnowledge(entry)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {savedIds[entry.id] ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{t.research.savedToKnowledge}</span>
                      </>
                    ) : (
                      <>
                        <BookPlus className="h-3.5 w-3.5" />
                        <span>{t.research.saveToKnowledge}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isViewer}
                    onClick={() => toggleArchive(entry.id)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    {entry.archived ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t.tasks.restoreTask}</span>
                      </>
                    ) : (
                      <>
                        <Archive className="h-3.5 w-3.5" />
                        <span>{t.research.archiveResearch}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <MarkdownRenderer content={entry.answer} />
              </div>

              {/* Clickable Verified Citations (Wikipedia, OpenAlex, Web) */}
              <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.research.sourcesTitle}
                </h3>
                {entry.sources.length === 0 ? (
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{t.research.noSources}</p>
                ) : (
                  <ul className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                    {entry.sources.map((src, idx) => {
                      let hostname = src.uri;
                      try {
                        hostname = new URL(src.uri).hostname.replace(/^www\./, "");
                      } catch {
                        // fallback to full URI
                      }
                      const providerLabel = src.provider
                        ? t.research.providerLabels[src.provider]
                        : "Web";

                      return (
                        <li key={`${entry.id}_src_${idx}`}>
                          <a
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-h-[52px] flex-col justify-between gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs hover:border-blue-400 hover:bg-blue-50/50 transition-colors dark:border-slate-800 dark:bg-slate-800/60 dark:hover:border-blue-600 dark:hover:bg-slate-800"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                                    [{idx + 1}]
                                  </span>{" "}
                                  <span className="font-semibold text-blue-700 dark:text-blue-400">
                                    {providerLabel}
                                  </span>
                                  <span className="mx-1" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-mono">{hostname}</span>
                                </div>
                                <div className="mt-0.5 line-clamp-2 font-medium text-slate-900 dark:text-slate-100">
                                  {src.title}
                                </div>
                              </div>
                              <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                            </div>
                            {src.snippet && (
                              <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                                {src.snippet}
                              </p>
                            )}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
};
