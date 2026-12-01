import React from "react";
import { Globe, ShieldCheck } from "lucide-react";
import { Language } from "../types";
import { getT } from "../i18n/translations";

interface ByokStatusPillProps {
  language: Language;
  hasApiKey: boolean;
  onClick: () => void;
}

export const ByokStatusPill: React.FC<ByokStatusPillProps> = ({
  language,
  hasApiKey,
  onClick,
}) => {
  const t = getT(language);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
        hasApiKey
          ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/80 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
          : "border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100/80 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200 dark:hover:bg-sky-900/60"
      }`}
    >
      {hasApiKey ? (
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
      ) : (
        <Globe className="h-3.5 w-3.5 shrink-0 text-sky-700 dark:text-sky-400" />
      )}
      <span>{hasApiKey ? t.byok.pillActive : t.byok.pillNeeded}</span>
    </button>
  );
};
