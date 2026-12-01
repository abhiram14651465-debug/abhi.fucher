import React, { useState, useEffect } from "react";
import {
  Image as ImageIcon,
  Download,
  Pencil,
  Film,
  Loader2,
  AlertCircle,
  RefreshCw,
  Check,
  Wand2,
} from "lucide-react";
import { GeneratedStory, Language, StudioMediaItem } from "../../types";
import { getT } from "../../i18n/translations";

interface ImageGeneratorPanelProps {
  language: Language;
  initialPrompt?: string;
  initialCaption?: string;
  stories: GeneratedStory[];
  mediaPool: StudioMediaItem[];
  onAddMedia: (item: StudioMediaItem, selectForVideo?: boolean) => void;
  onEditInStudio: (item: StudioMediaItem) => void;
  onLog: (
    level: "info" | "warning" | "error",
    source: "creative",
    message: string,
    code?: string
  ) => void;
}

type ImageStyle = "storybook" | "realistic" | "watercolor" | "digital";

const STYLE_SUFFIX: Record<ImageStyle, string> = {
  storybook: "warm colorful children storybook illustration, crisp clean art",
  realistic: "natural lighting photorealistic photography, crisp detail",
  watercolor: "soft hand-painted watercolor illustration on textured paper",
  digital: "vibrant modern digital illustration, balanced composition",
};

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed reading image data."));
    reader.readAsDataURL(blob);
  });
}

function createLocalIllustratedCard(titleText: string, subtitleText: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const grad = ctx.createLinearGradient(0, 0, 768, 512);
  grad.addColorStop(0, "#1E293B");
  grad.addColorStop(1, "#0F172A");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 512);

  // Subtle decorative framing lines
  ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, 712, 456);

  ctx.fillStyle = "#F8FAFC";
  ctx.font = '600 28px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = "center";

  const words = (titleText || "Story Scene").split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > 620) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const visibleLines = lines.slice(0, 5);
  const startY = 230 - ((visibleLines.length - 1) * 38) / 2;
  visibleLines.forEach((ln, idx) => {
    ctx.fillText(ln, 384, startY + idx * 38);
  });

  if (subtitleText) {
    ctx.fillStyle = "#94A3B8";
    ctx.font = '400 18px "DM Sans", "Noto Sans Devanagari", sans-serif';
    ctx.fillText(subtitleText.slice(0, 70), 384, 435);
  }

  return canvas.toDataURL("image/png");
}

export const ImageGeneratorPanel: React.FC<ImageGeneratorPanelProps> = ({
  language,
  initialPrompt = "",
  initialCaption = "",
  stories,
  mediaPool,
  onAddMedia,
  onEditInStudio,
  onLog,
}) => {
  const t = getT(language);
  const [prompt, setPrompt] = useState(initialPrompt);
  const [captionForImage, setCaptionForImage] = useState(initialCaption);
  const [style, setStyle] = useState<ImageStyle>("storybook");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialPrompt) setPrompt(initialPrompt);
    if (initialCaption) setCaptionForImage(initialCaption);
  }, [initialPrompt, initialCaption]);

  const generatedImages = mediaPool.filter(
    (m) => m.sourceType === "generated" || m.sourceType === "card"
  );

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const basePrompt = prompt.trim();
    if (!basePrompt || loading) return;

    setLoading(true);
    setErrorMsg(null);

    try {
      const fullPrompt = `${basePrompt}, ${STYLE_SUFFIX[style]}`;
      const seed = Math.floor(Math.random() * 999999);
      const url = `/api/creative/image?prompt=${encodeURIComponent(
        fullPrompt
      )}&width=768&height=512&seed=${seed}`;

      const res = await fetch(url);
      if (!res.ok) {
        let errText = `HTTP ${res.status}`;
        let code = `HTTP_${res.status}`;
        try {
          const errJson = (await res.json()) as { code?: string; message?: string };
          errText = errJson.message || errText;
          code = errJson.code || code;
        } catch {
          // ignore
        }
        setErrorMsg(`${code}: ${errText}`);
        onLog("error", "creative", errText, code);
        return;
      }

      const blob = await res.blob();
      const dataUrl = await blobToDataUrl(blob);
      const item: StudioMediaItem = {
        id: `img_${Date.now()}`,
        label: basePrompt.slice(0, 60),
        dataUrl,
        caption: captionForImage || basePrompt.slice(0, 90),
        sourceType: "generated",
        createdAt: new Date().toISOString(),
      };
      onAddMedia(item, false);
      onLog("info", "creative", `Generated image for "${basePrompt.slice(0, 40)}"`, "OK");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed generating image";
      setErrorMsg(msg);
      onLog("error", "creative", msg, "IMAGE_ERROR");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateLocalCard = () => {
    const text = captionForImage.trim() || prompt.trim();
    if (!text) return;
    const dataUrl = createLocalIllustratedCard(text, "abhi.fucher Creative Studio");
    if (!dataUrl) return;
    const item: StudioMediaItem = {
      id: `card_${Date.now()}`,
      label: text.slice(0, 60),
      dataUrl,
      caption: text.slice(0, 120),
      sourceType: "card",
      createdAt: new Date().toISOString(),
    };
    onAddMedia(item, true);
    setErrorMsg(null);
  };

  const downloadImage = (item: StudioMediaItem) => {
    const link = document.createElement("a");
    link.href = item.dataUrl;
    link.download = `abhi-fucher-${item.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const latestScenes = stories.slice(0, 1).flatMap((s) => s.scenes);

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleGenerate}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            {t.creative.image.styleLabel}
          </label>
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800 p-1.5 w-fit">
            {(["storybook", "realistic", "watercolor", "digital"] as const).map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={style === st}
                onClick={() => setStyle(st)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  style === st
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {t.creative.image.styles[st]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            {t.creative.image.promptLabel}
          </label>
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={t.creative.image.promptPlaceholder}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
          />
        </div>

        {/* Auto-fill from latest generated story scenes */}
        {latestScenes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {latestScenes.map((sc) => (
              <button
                key={sc.sceneNumber}
                type="button"
                onClick={() => {
                  setPrompt(sc.imagePrompt);
                  setCaptionForImage(sc.narration);
                }}
                className="min-h-[32px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50/50 dark:hover:bg-blue-950/40"
              >
                0{sc.sceneNumber}. {sc.title}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={!prompt.trim() && !captionForImage.trim()}
            onClick={handleCreateLocalCard}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Wand2 className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            <span>{t.creative.image.createLocalCard}</span>
          </button>

          <button
            type="submit"
            disabled={!prompt.trim() || loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t.creative.image.generating}</span>
              </>
            ) : (
              <>
                <ImageIcon className="h-4 w-4" />
                <span>{t.creative.image.generate}</span>
              </>
            )}
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-800 dark:text-red-300">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <span>{errorMsg}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleGenerate()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-medium text-red-800 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t.creative.image.retry}</span>
            </button>
            <button
              type="button"
              onClick={handleCreateLocalCard}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
            >
              <span>{t.creative.image.createLocalCard}</span>
            </button>
          </div>
        </div>
      )}

      {/* Gallery */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
          {t.creative.image.galleryTitle}{" "}
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            ({generatedImages.length})
          </span>
        </h2>

        {generatedImages.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
            <ImageIcon className="mx-auto h-7 w-7 text-slate-400 dark:text-slate-500" />
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t.creative.image.emptyDesc}</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {generatedImages.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                <img
                  src={item.dataUrl}
                  alt={item.label}
                  referrerPolicy="no-referrer"
                  className="aspect-3/2 w-full object-cover bg-slate-100 dark:bg-slate-800"
                />
                <div className="p-4">
                  <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{item.label}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadImage(item)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t.creative.image.download}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditInStudio(item)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>{t.creative.image.editInStudio}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onAddMedia(item, true);
                        setAddedIds((prev) => ({ ...prev, [item.id]: true }));
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/70"
                    >
                      {addedIds[item.id] ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>{t.creative.image.addedToVideo}</span>
                        </>
                      ) : (
                        <>
                          <Film className="h-3.5 w-3.5" />
                          <span>{t.creative.image.addToVideo}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
