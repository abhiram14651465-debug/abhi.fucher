import React, { useState, useRef, useEffect } from "react";
import { Upload, Download, Film, Check, ImagePlus, ShieldCheck } from "lucide-react";
import { Language, StudioMediaItem } from "../../types";
import { getT } from "../../i18n/translations";

interface PhotoEditorPanelProps {
  language: Language;
  initialMedia: StudioMediaItem | null;
  onAddMedia: (item: StudioMediaItem, selectForVideo?: boolean) => void;
}

type FilterPreset = "normal" | "warm" | "vintage" | "bw";
type TextSize = "sm" | "md" | "lg";

export const PhotoEditorPanel: React.FC<PhotoEditorPanelProps> = ({
  language,
  initialMedia,
  onAddMedia,
}) => {
  const t = getT(language);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sourceImageUrl, setSourceImageUrl] = useState<string>(
    initialMedia?.dataUrl || ""
  );
  const [sourceLabel, setSourceLabel] = useState<string>(
    initialMedia?.label || t.creative.editor.defaultLabel
  );
  const [topCaption, setTopCaption] = useState("");
  const [bottomCaption, setBottomCaption] = useState(initialMedia?.caption || "");
  const [textColor, setTextColor] = useState<"#FFFFFF" | "#FDE047" | "#0F172A">("#FFFFFF");
  const [textSize, setTextSize] = useState<TextSize>("md");
  const [filterPreset, setFilterPreset] = useState<FilterPreset>("normal");
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [addedToVideo, setAddedToVideo] = useState(false);

  useEffect(() => {
    if (initialMedia) {
      setSourceImageUrl(initialMedia.dataUrl);
      setSourceLabel(initialMedia.label);
      setBottomCaption(initialMedia.caption || "");
      setAddedToVideo(false);
    }
  }, [initialMedia]);

  useEffect(() => {
    if (!sourceImageUrl || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const targetW = 900;
      const aspect = img.naturalHeight / Math.max(img.naturalWidth, 1);
      const targetH = Math.min(Math.max(Math.round(targetW * aspect), 420), 900);
      canvas.width = targetW;
      canvas.height = targetH;

      const presetFilter =
        filterPreset === "warm"
          ? "sepia(22%) saturate(125%)"
          : filterPreset === "vintage"
          ? "sepia(48%) saturate(85%)"
          : filterPreset === "bw"
          ? "grayscale(100%)"
          : "";

      ctx.save();
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) ${presetFilter}`.trim();
      ctx.drawImage(img, 0, 0, targetW, targetH);
      ctx.restore();

      const fontPx = textSize === "sm" ? 28 : textSize === "lg" ? 46 : 36;
      ctx.font = `700 ${fontPx}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
      ctx.textAlign = "center";

      const drawCaptionBand = (rawText: string, position: "top" | "bottom") => {
        const text = rawText.trim();
        if (!text) return;

        const words = text.split(/\s+/);
        const lines: string[] = [];
        let line = "";
        for (const w of words) {
          const candidate = line ? `${line} ${w}` : w;
          if (ctx.measureText(candidate).width > targetW - 80) {
            if (line) lines.push(line);
            line = w;
          } else {
            line = candidate;
          }
        }
        if (line) lines.push(line);
        const clipped = lines.slice(0, 3);
        const lineHeight = fontPx * 1.28;
        const bandHeight = clipped.length * lineHeight + 34;

        ctx.fillStyle =
          textColor === "#0F172A" ? "rgba(255, 255, 255, 0.72)" : "rgba(15, 23, 42, 0.62)";
        if (position === "top") {
          ctx.fillRect(0, 0, targetW, bandHeight);
        } else {
          ctx.fillRect(0, targetH - bandHeight, targetW, bandHeight);
        }

        ctx.fillStyle = textColor;
        ctx.strokeStyle =
          textColor === "#0F172A" ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.75)";
        ctx.lineWidth = 4;

        clipped.forEach((ln, idx) => {
          const y =
            position === "top"
              ? 24 + fontPx + idx * lineHeight
              : targetH - bandHeight + 20 + fontPx + idx * lineHeight;
          ctx.strokeText(ln, targetW / 2, y);
          ctx.fillText(ln, targetW / 2, y);
        });
      };

      drawCaptionBand(topCaption, "top");
      drawCaptionBand(bottomCaption, "bottom");
    };
    img.src = sourceImageUrl;
  }, [
    sourceImageUrl,
    topCaption,
    bottomCaption,
    textColor,
    textSize,
    filterPreset,
    brightness,
    contrast,
  ]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (!dataUrl) return;
      setSourceImageUrl(dataUrl);
      setSourceLabel(file.name.replace(/\.[^.]+$/, ""));
      setAddedToVideo(false);
      onAddMedia(
        {
          id: `up_${Date.now()}`,
          label: file.name,
          dataUrl,
          caption: "",
          sourceType: "uploaded",
          createdAt: new Date().toISOString(),
        },
        false
      );
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `abhi-fucher-edited-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSendToVideo = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL("image/png");
    const caption = bottomCaption.trim() || topCaption.trim() || sourceLabel;
    onAddMedia(
      {
        id: `edit_${Date.now()}`,
        label: sourceLabel,
        dataUrl,
        caption,
        sourceType: "edited",
        createdAt: new Date().toISOString(),
      },
      true
    );
    setAddedToVideo(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/25 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <span>{t.creative.editor.localNotice}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Controls Column */}
        <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 lg:col-span-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 px-4 py-2.5 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
          >
            <Upload className="h-4 w-4" />
            <span>{t.creative.editor.uploadBtn}</span>
          </button>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.creative.editor.topCaption}
            </label>
            <input
              type="text"
              value={topCaption}
              onChange={(e) => {
                setTopCaption(e.target.value);
                setAddedToVideo(false);
              }}
              placeholder={t.creative.editor.captionPlaceholder}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.creative.editor.bottomCaption}
            </label>
            <input
              type="text"
              value={bottomCaption}
              onChange={(e) => {
                setBottomCaption(e.target.value);
                setAddedToVideo(false);
              }}
              placeholder={t.creative.editor.captionPlaceholder}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.creative.editor.textColor}
              </label>
              <div className="flex items-center gap-2">
                {(
                  [
                    { val: "#FFFFFF", label: t.creative.editor.colors.white, cls: "bg-white border-slate-300 dark:border-slate-500" },
                    { val: "#FDE047", label: t.creative.editor.colors.yellow, cls: "bg-yellow-300 border-yellow-400" },
                    { val: "#0F172A", label: t.creative.editor.colors.dark, cls: "bg-slate-900 border-slate-900 dark:border-slate-600" },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.val}
                    type="button"
                    aria-label={c.label}
                    onClick={() => setTextColor(c.val)}
                    className={`h-9 w-9 rounded-lg border-2 ${c.cls} ${
                      textColor === c.val ? "ring-2 ring-blue-600 ring-offset-1 dark:ring-offset-slate-900" : ""
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.creative.editor.textSize}
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {(["sm", "md", "lg"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setTextSize(sz)}
                    className={`min-h-[32px] rounded-md text-xs font-medium ${
                      textSize === sz
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {t.creative.editor.sizes[sz]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.creative.editor.filterPreset}
            </label>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {(["normal", "warm", "vintage", "bw"] as const).map((fl) => (
                <button
                  key={fl}
                  type="button"
                  onClick={() => {
                    setFilterPreset(fl);
                    setAddedToVideo(false);
                  }}
                  className={`min-h-[36px] rounded-lg border px-2 py-1 text-xs font-medium ${
                    filterPreset === fl
                      ? "border-blue-600 dark:border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300"
                      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                  }`}
                >
                  {t.creative.editor.filters[fl]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-3">
            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-700 dark:text-slate-300">
                <span>{t.creative.editor.brightness}</span>
                <span className="font-mono tabular-nums">{brightness}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={150}
                value={brightness}
                onChange={(e) => {
                  setBrightness(Number(e.target.value));
                  setAddedToVideo(false);
                }}
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-700 dark:text-slate-300">
                <span>{t.creative.editor.contrast}</span>
                <span className="font-mono tabular-nums">{contrast}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={150}
                value={contrast}
                onChange={(e) => {
                  setContrast(Number(e.target.value));
                  setAddedToVideo(false);
                }}
                className="w-full accent-blue-600"
              />
            </div>
          </div>
        </div>

        {/* Live Canvas Preview Column */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 lg:col-span-3">
          {!sourceImageUrl ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <ImagePlus className="h-8 w-8 text-slate-400 dark:text-slate-500" />
              <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                {t.creative.editor.emptyTitle}
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                {t.creative.editor.emptyDesc}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                <canvas
                  ref={canvasRef}
                  className="mx-auto block max-h-[460px] w-auto max-w-full"
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleSendToVideo}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-4 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/70"
                >
                  {addedToVideo ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>{t.creative.editor.addedToVideo}</span>
                    </>
                  ) : (
                    <>
                      <Film className="h-4 w-4" />
                      <span>{t.creative.editor.addToVideo}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  <Download className="h-4 w-4" />
                  <span>{t.creative.editor.download}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
