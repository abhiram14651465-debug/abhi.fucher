import React, { useState } from "react";
import { Download, Smartphone, WifiOff, X } from "lucide-react";
import { Language } from "../types";
import { getT } from "../i18n/translations";
import { useOnlineStatus, usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  language: Language;
  variant?: "sidebar" | "mobile";
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  language,
  variant = "sidebar",
}) => {
  const t = getT(language);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === "mobile"
            ? "flex min-h-[48px] w-full items-center justify-between rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:from-indigo-700 hover:to-purple-700 transition-colors"
            : "flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:from-indigo-700 hover:to-purple-700 transition-colors whitespace-nowrap"
        }
      >
        <span className="flex items-center gap-2">
          <Download className={variant === "mobile" ? "h-5 w-5" : "h-3.5 w-3.5"} />
          <span>{t.pwa.installApp}</span>
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === "mobile"
              ? "flex min-h-[48px] w-full items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-sm font-semibold text-indigo-800 hover:bg-indigo-100/80 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
              : "flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 transition-colors whitespace-nowrap dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
          }
        >
          <span className="flex items-center gap-2">
            <Smartphone className={variant === "mobile" ? "h-5 w-5" : "h-3.5 w-3.5"} />
            <span>{t.pwa.addToHome}</span>
          </span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs dark:bg-black/70"
            onClick={() => setShowIOSGuide(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3
                  id="ios-install-title"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  {t.pwa.iosTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t.settings.close}
                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                <li>1. {t.pwa.iosStep1}</li>
                <li>2. {t.pwa.iosStep2}</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[42px] w-full rounded-xl bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
              >
                {t.settings.close}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ language: Language }> = ({ language }) => {
  const isOnline = useOnlineStatus();
  const t = getT(language);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white shadow-lg md:bottom-4"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>{t.pwa.offlineNotice}</span>
    </div>
  );
};
