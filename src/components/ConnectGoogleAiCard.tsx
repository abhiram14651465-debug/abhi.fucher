import React, { useState, useRef } from "react";
import {
  Sparkles,
  ExternalLink,
  ClipboardPaste,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
} from "lucide-react";
import { Language } from "../types";
import { getT } from "../i18n/translations";

interface ConnectGoogleAiCardProps {
  language: Language;
  initialKey?: string;
  onActivate: (key: string) => void;
  variant?: "home" | "modal";
}

export const ConnectGoogleAiCard: React.FC<ConnectGoogleAiCardProps> = ({
  language,
  initialKey = "",
  onActivate,
  variant = "home",
}) => {
  const t = getT(language);
  const [showManual, setShowManual] = useState(Boolean(initialKey));
  const [manualValue, setManualValue] = useState(initialKey);
  const [showPass, setShowPass] = useState(false);
  const [clipboardHint, setClipboardHint] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const manualInputRef = useRef<HTMLInputElement | null>(null);

  const openManualWithHint = (hint: string | null) => {
    setShowManual(true);
    setClipboardHint(hint);
    setTimeout(() => {
      manualInputRef.current?.focus();
    }, 30);
  };

  const handlePasteAndActivate = async () => {
    setClipboardHint(null);
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== "function") {
      openManualWithHint(t.connectCard.clipboardDenied);
      return;
    }

    setPasting(true);
    try {
      const raw = await navigator.clipboard.readText();
      const cleaned = raw.trim();
      if (cleaned.length >= 16 && !/\s/.test(cleaned)) {
        onActivate(cleaned);
        return;
      }
      if (cleaned) {
        setManualValue(cleaned);
      }
      openManualWithHint(t.connectCard.clipboardEmpty);
    } catch {
      openManualWithHint(t.connectCard.clipboardDenied);
    } finally {
      setPasting(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualValue.trim();
    if (!cleaned) return;
    onActivate(cleaned);
  };

  const isHome = variant === "home";

  return (
    <section
      className={
        isHome
          ? "rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-xs dark:border-indigo-900/60 dark:bg-slate-900 sm:p-5"
          : "space-y-4"
      }
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-xs">
          <Sparkles className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100 sm:text-base">
            {t.connectCard.title}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t.connectCard.subtitle}
          </p>
        </div>
      </div>

      {/* 2-Tap Primary Actions */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-900/70 sm:text-sm"
        >
          <span className="truncate">{t.connectCard.step1Btn}</span>
          <ExternalLink className="h-4 w-4 shrink-0" />
        </a>

        <button
          type="button"
          onClick={handlePasteAndActivate}
          disabled={pasting}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:from-indigo-700 hover:to-blue-700 disabled:opacity-60 sm:text-sm"
        >
          <ClipboardPaste className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.connectCard.step2Btn}</span>
        </button>
      </div>

      {/* Manual Fallback Input */}
      {!showManual ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{t.connectCard.privacyNote}</span>
          </span>
          <button
            type="button"
            onClick={() => openManualWithHint(null)}
            className="font-medium text-indigo-600 underline-offset-2 hover:underline dark:text-indigo-400 whitespace-nowrap"
          >
            {t.connectCard.manualToggle}
          </button>
        </div>
      ) : (
        <form onSubmit={handleManualSubmit} className="mt-3.5 space-y-2.5 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          {clipboardHint && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
              {clipboardHint}
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <input
                ref={manualInputRef}
                type={showPass ? "text" : "password"}
                value={manualValue}
                onChange={(e) => setManualValue(e.target.value)}
                placeholder={t.connectCard.manualPlaceholder}
                autoComplete="off"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-10 pl-3.5 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowPass((prev) => !prev)}
                aria-label={showPass ? t.settings.hideKey : t.settings.showKey}
                className="absolute top-1/2 right-1.5 flex min-h-[34px] min-w-[34px] -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-700"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <button
              type="submit"
              disabled={!manualValue.trim()}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{t.connectCard.activateBtn}</span>
            </button>
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{t.connectCard.privacyNote}</span>
          </p>
        </form>
      )}
    </section>
  );
};
