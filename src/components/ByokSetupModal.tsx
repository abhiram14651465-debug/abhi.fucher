import React from "react";
import { X, Trash2 } from "lucide-react";
import { Language } from "../types";
import { getT } from "../i18n/translations";
import { ConnectGoogleAiCard } from "./ConnectGoogleAiCard";

interface ByokSetupModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  currentApiKey: string;
  onSaveKey: (apiKey: string) => void;
}

export const ByokSetupModal: React.FC<ByokSetupModalProps> = ({
  open,
  onClose,
  language,
  currentApiKey,
  onSaveKey,
}) => {
  const t = getT(language);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs dark:bg-black/70"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="byok-modal-title"
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <span
            id="byok-modal-title"
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400"
          >
            {currentApiKey ? t.byok.pillActive : t.byok.pillNeeded}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.settings.close}
            className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 transition-colors dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ConnectGoogleAiCard
          language={language}
          initialKey={currentApiKey}
          variant="modal"
          onActivate={(key) => {
            onSaveKey(key);
            onClose();
          }}
        />

        {currentApiKey && (
          <div className="mt-4 flex justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onSaveKey("");
                onClose();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.byok.removeKey}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
