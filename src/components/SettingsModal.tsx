import React, { useState, useEffect } from "react";
import { X, CheckCircle2, Trash2 } from "lucide-react";
import { Language } from "../types";
import { getT } from "../i18n/translations";
import { ConnectGoogleAiCard } from "./ConnectGoogleAiCard";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  userApiKey: string;
  setUserApiKey: (val: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  language,
  userApiKey,
  setUserApiKey,
}) => {
  const t = getT(language);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (open) {
      setSavedNotice(false);
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs dark:bg-black/70"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 id="settings-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {t.settings.title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.settings.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.settings.close}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {t.settings.apiKeyTitle}
            </span>
            <span
              className={`font-medium ${
                userApiKey ? "text-emerald-700 dark:text-emerald-400" : "text-sky-700 dark:text-sky-400"
              }`}
            >
              {userApiKey ? t.settings.apiKeyActive : t.settings.apiKeyDefault}
            </span>
          </div>

          <ConnectGoogleAiCard
            language={language}
            initialKey={userApiKey}
            variant="modal"
            onActivate={(key) => {
              setUserApiKey(key);
              setSavedNotice(true);
            }}
          />

          {savedNotice && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{t.settings.apiKeySavedMsg}</span>
            </div>
          )}

          {userApiKey && (
            <div className="flex justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setUserApiKey("");
                  setSavedNotice(false);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.settings.apiKeyClear}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
