import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Play,
  Square,
  Download,
  Upload,
  ArrowUp,
  ArrowDown,
  X,
  Video,
  Volume2,
  VolumeX,
  AlertCircle,
  Loader2,
  Check,
} from "lucide-react";
import { Language, StudioMediaItem } from "../../types";
import { getT } from "../../i18n/translations";

interface VideoMakerPanelProps {
  language: Language;
  mediaPool: StudioMediaItem[];
  selectedSlideIds: string[];
  setSelectedSlideIds: React.Dispatch<React.SetStateAction<string[]>>;
  onAddMedia: (item: StudioMediaItem, selectForVideo?: boolean) => void;
  onUpdateCaption: (id: string, caption: string) => void;
  onLog: (
    level: "info" | "warning" | "error",
    source: "creative",
    message: string,
    code?: string
  ) => void;
}

type TransitionStyle = "fade" | "slide" | "zoom";

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  scaleFactor = 1,
  offsetX = 0
) {
  const imgRatio = img.naturalWidth / Math.max(img.naturalHeight, 1);
  const canvasRatio = w / h;
  let drawW = w;
  let drawH = h;
  if (imgRatio > canvasRatio) {
    drawH = h;
    drawW = h * imgRatio;
  } else {
    drawW = w;
    drawH = w / imgRatio;
  }
  drawW *= scaleFactor;
  drawH *= scaleFactor;
  const x = (w - drawW) / 2 + offsetX;
  const y = (h - drawH) / 2;
  ctx.drawImage(img, x, y, drawW, drawH);
}

function drawSlideCaption(
  ctx: CanvasRenderingContext2D,
  text: string,
  w: number,
  h: number
) {
  const cleaned = text.trim();
  if (!cleaned) return;

  ctx.save();
  ctx.font = '600 22px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = "center";

  const words = cleaned.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > w - 72) {
      if (line) lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  const visible = lines.slice(0, 3);
  const lineH = 29;
  const boxH = visible.length * lineH + 26;

  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.fillRect(0, h - boxH, w, boxH);

  ctx.fillStyle = "#FFFFFF";
  visible.forEach((ln, idx) => {
    ctx.fillText(ln, w / 2, h - boxH + 28 + idx * lineH);
  });
  ctx.restore();
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed loading slide image."));
    img.src = src;
  });
}

export const VideoMakerPanel: React.FC<VideoMakerPanelProps> = ({
  language,
  mediaPool,
  selectedSlideIds,
  setSelectedSlideIds,
  onAddMedia,
  onUpdateCaption,
  onLog,
}) => {
  const t = getT(language);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const animCancelRef = useRef<boolean>(false);
  const rafIdRef = useRef<number | null>(null);

  const [transition, setTransition] = useState<TransitionStyle>("fade");
  const [slideSeconds, setSlideSeconds] = useState<number>(4);
  const [ttsNarration, setTtsNarration] = useState<boolean>(true);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [progressText, setProgressText] = useState<string>("");
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedSlides = selectedSlideIds
    .map((id) => mediaPool.find((m) => m.id === id))
    .filter((x): x is StudioMediaItem => Boolean(x));

  const canBuild = selectedSlides.length >= 2 && selectedSlides.length <= 5;

  const stopPlayback = useCallback(() => {
    animCancelRef.current = true;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPreviewing(false);
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback]);

  // Draw static first selected slide on canvas when idle
  useEffect(() => {
    if (isPreviewing || isRecording) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#0F172A";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (selectedSlides.length > 0) {
      loadHtmlImage(selectedSlides[0].dataUrl)
        .then((img) => {
          if (isPreviewing || isRecording) return;
          ctx.fillStyle = "#0F172A";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          drawCoverImage(ctx, img, canvas.width, canvas.height);
          drawSlideCaption(ctx, selectedSlides[0].caption, canvas.width, canvas.height);
        })
        .catch(() => {
          // ignore initial preview error
        });
    }
  }, [selectedSlides, isPreviewing, isRecording]);

  const speakSlide = (text: string) => {
    if (!ttsNarration || !text.trim()) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.lang = language === "hi" ? "hi-IN" : "en-IN";
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) =>
      language === "hi"
        ? v.lang.toLowerCase().startsWith("hi")
        : v.lang.toLowerCase().startsWith("en")
    );
    if (matched) utterance.voice = matched;
    window.speechSynthesis.speak(utterance);
  };

  const runSlideshowSequence = async (recordVideo: boolean) => {
    if (!canBuild || !canvasRef.current) return;
    stopPlayback();
    setErrorMsg(null);
    if (recordVideo && recordedVideoUrl) {
      URL.revokeObjectURL(recordedVideoUrl);
      setRecordedVideoUrl(null);
    }

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let loadedImages: HTMLImageElement[] = [];
    try {
      loadedImages = await Promise.all(selectedSlides.map((s) => loadHtmlImage(s.dataUrl)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed loading images.");
      return;
    }

    let recorder: MediaRecorder | null = null;
    const chunks: BlobPart[] = [];

    if (recordVideo) {
      if (
        typeof MediaRecorder === "undefined" ||
        typeof canvas.captureStream !== "function"
      ) {
        setErrorMsg(t.creative.video.unsupportedRecorder);
        onLog("warning", "creative", "MediaRecorder or captureStream unsupported", "UNSUPPORTED");
        return;
      }

      const stream = canvas.captureStream(30);
      const mimeCandidates = [
        "video/webm;codecs=vp9",
        "video/webm;codecs=vp8",
        "video/webm",
      ];
      const chosenMime =
        mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";

      try {
        recorder = chosenMime
          ? new MediaRecorder(stream, { mimeType: chosenMime })
          : new MediaRecorder(stream);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : t.creative.video.unsupportedRecorder
        );
        return;
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.start(200);
      setIsRecording(true);
    } else {
      setIsPreviewing(true);
    }

    animCancelRef.current = false;
    const slideMs = slideSeconds * 1000;
    const transMs = 600;
    const totalMs = loadedImages.length * slideMs;
    const startTime = performance.now();
    let lastSpokenIndex = -1;

    await new Promise<void>((resolve) => {
      const renderFrame = (now: number) => {
        if (animCancelRef.current) {
          resolve();
          return;
        }
        const elapsed = now - startTime;
        if (elapsed >= totalMs) {
          resolve();
          return;
        }

        const slideIdx = Math.min(
          Math.floor(elapsed / slideMs),
          loadedImages.length - 1
        );
        const slideElapsed = elapsed - slideIdx * slideMs;
        const progress = Math.min(slideElapsed / slideMs, 1);

        if (!recordVideo && slideIdx !== lastSpokenIndex) {
          lastSpokenIndex = slideIdx;
          speakSlide(selectedSlides[slideIdx]?.caption || "");
        }

        setProgressText(`${slideIdx + 1} / ${loadedImages.length}`);

        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = "#0F172A";
        ctx.fillRect(0, 0, w, h);

        const currImg = loadedImages[slideIdx];
        const prevImg = slideIdx > 0 ? loadedImages[slideIdx - 1] : null;
        const inTransition = slideIdx > 0 && slideElapsed < transMs;
        const tRatio = inTransition ? slideElapsed / transMs : 1;

        if (transition === "zoom") {
          const zoomScale = 1 + progress * 0.08;
          if (inTransition && prevImg) {
            ctx.save();
            ctx.globalAlpha = 1 - tRatio;
            drawCoverImage(ctx, prevImg, w, h, 1.08);
            ctx.restore();
          }
          ctx.save();
          ctx.globalAlpha = inTransition ? tRatio : 1;
          drawCoverImage(ctx, currImg, w, h, zoomScale);
          ctx.restore();
        } else if (transition === "slide") {
          if (inTransition && prevImg) {
            drawCoverImage(ctx, prevImg, w, h, 1, -w * tRatio);
            drawCoverImage(ctx, currImg, w, h, 1, w * (1 - tRatio));
          } else {
            drawCoverImage(ctx, currImg, w, h, 1, 0);
          }
        } else {
          // fade
          if (inTransition && prevImg) {
            ctx.save();
            ctx.globalAlpha = 1 - tRatio;
            drawCoverImage(ctx, prevImg, w, h);
            ctx.restore();
          }
          ctx.save();
          ctx.globalAlpha = inTransition ? tRatio : 1;
          drawCoverImage(ctx, currImg, w, h);
          ctx.restore();
        }

        drawSlideCaption(ctx, selectedSlides[slideIdx]?.caption || "", w, h);
        rafIdRef.current = requestAnimationFrame(renderFrame);
      };

      rafIdRef.current = requestAnimationFrame(renderFrame);
    });

    if (recorder && recorder.state !== "inactive") {
      await new Promise<void>((resolve) => {
        recorder!.onstop = () => {
          const blob = new Blob(chunks, {
            type: recorder?.mimeType || "video/webm",
          });
          const url = URL.createObjectURL(blob);
          setRecordedVideoUrl(url);
          onLog(
            "info",
            "creative",
            `Exported .webm slideshow (${loadedImages.length} slides, ${(blob.size / 1024).toFixed(0)} KB)`,
            "OK"
          );
          resolve();
        };
        recorder!.stop();
      });
    }

    setIsPreviewing(false);
    setIsRecording(false);
    setProgressText("");
  };

  const toggleSelectPhoto = (id: string) => {
    setSelectedSlideIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 5) return prev;
      return [...prev, id];
    });
  };

  const moveSlide = (index: number, dir: -1 | 1) => {
    setSelectedSlideIds((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const handleMultiUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 5);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        if (!dataUrl) return;
        onAddMedia(
          {
            id: `vidup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            label: file.name,
            dataUrl,
            caption: "",
            sourceType: "uploaded",
            createdAt: new Date().toISOString(),
          },
          true
        );
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  return (
    <div className="space-y-6">
      {/* Pool Picker */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.creative.video.poolTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.creative.video.subtitle}</p>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleMultiUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t.creative.video.uploadMore}</span>
            </button>
          </div>
        </div>

        {mediaPool.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">{t.creative.video.needMore}</p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
            {mediaPool.map((item) => {
              const selectedIdx = selectedSlideIds.indexOf(item.id);
              const isSelected = selectedIdx !== -1;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleSelectPhoto(item.id)}
                  className={`group relative overflow-hidden rounded-lg border-2 text-left transition-all ${
                    isSelected
                      ? "border-blue-600 dark:border-blue-500 ring-2 ring-blue-100 dark:ring-blue-900/50"
                      : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                  }`}
                >
                  <img
                    src={item.dataUrl}
                    alt={item.label}
                    referrerPolicy="no-referrer"
                    className="aspect-3/2 w-full object-cover"
                  />
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 font-mono text-xs font-semibold text-white">
                      {selectedIdx + 1}
                    </span>
                  )}
                  <div className="truncate bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    {item.label}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Slides Editor + Canvas Preview */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Selected Slides List */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.creative.video.selectedTitle}{" "}
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                ({selectedSlides.length}/5)
              </span>
            </h3>
          </div>

          {!canBuild && (
            <p className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              {t.creative.video.needMore}
            </p>
          )}

          <div className="space-y-3">
            {selectedSlides.map((slide, idx) => (
              <div
                key={slide.id}
                className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-3"
              >
                <img
                  src={slide.dataUrl}
                  alt={slide.label}
                  referrerPolicy="no-referrer"
                  className="h-14 w-20 shrink-0 rounded object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      {t.creative.video.slideLabel} 0{idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSlide(idx, -1)}
                        aria-label={t.creative.video.moveUp}
                        className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === selectedSlides.length - 1}
                        onClick={() => moveSlide(idx, 1)}
                        aria-label={t.creative.video.moveDown}
                        className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSelectPhoto(slide.id)}
                        aria-label={t.creative.video.removeSlide}
                        className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={slide.caption}
                    onChange={(e) => onUpdateCaption(slide.id, e.target.value)}
                    placeholder={t.creative.video.slideCaptionPlaceholder}
                    className="mt-1.5 min-h-[36px] w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Video Settings */}
          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-800 pt-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.creative.video.transitionLabel}
              </label>
              <select
                value={transition}
                onChange={(e) => setTransition(e.target.value as TransitionStyle)}
                className="min-h-[40px] w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="fade">{t.creative.video.transitions.fade}</option>
                <option value="slide">{t.creative.video.transitions.slide}</option>
                <option value="zoom">{t.creative.video.transitions.zoom}</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.creative.video.durationLabel}
              </label>
              <select
                value={slideSeconds}
                onChange={(e) => setSlideSeconds(Number(e.target.value))}
                className="min-h-[40px] w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100"
              >
                <option value={3}>3 {t.creative.video.secondsSuffix}</option>
                <option value={4}>4 {t.creative.video.secondsSuffix}</option>
                <option value={5}>5 {t.creative.video.secondsSuffix}</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTtsNarration((prev) => !prev)}
            className={`inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              ttsNarration
                ? "border-blue-600 dark:border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300"
                : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300"
            }`}
          >
            {ttsNarration ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            <span>{t.creative.video.ttsNarrationToggle}</span>
          </button>
        </div>

        {/* Canvas Stage + Export */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950">
            <canvas
              ref={canvasRef}
              width={720}
              height={480}
              className="block aspect-3/2 w-full"
            />
            {progressText && (
              <div className="absolute top-3 right-3 rounded-md bg-slate-900/80 px-2.5 py-1 font-mono text-xs text-white tabular-nums">
                {progressText}
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-800 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canBuild || isRecording}
              onClick={() =>
                isPreviewing ? stopPlayback() : runSlideshowSequence(false)
              }
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPreviewing ? (
                <>
                  <Square className="h-4 w-4 text-red-600 dark:text-red-400" />
                  <span>{t.creative.video.previewStop}</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>{t.creative.video.previewPlay}</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!canBuild || isRecording || isPreviewing}
              onClick={() => runSlideshowSequence(true)}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRecording ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.creative.video.recording}</span>
                </>
              ) : (
                <>
                  <Video className="h-4 w-4" />
                  <span>{t.creative.video.recordExport}</span>
                </>
              )}
            </button>
          </div>

          {recordedVideoUrl && (
            <div className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <Check className="h-4 w-4" />
                <span>.webm</span>
              </div>
              <video
                src={recordedVideoUrl}
                controls
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-black"
              />
              <a
                href={recordedVideoUrl}
                download={`abhi-fucher-story-${Date.now()}.webm`}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                <span>{t.creative.video.downloadWebm}</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
