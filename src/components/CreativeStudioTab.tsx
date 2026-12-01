import React, { useState } from "react";
import { BookOpen, Image as ImageIcon, Pencil, Film } from "lucide-react";
import {
  GeneratedStory,
  Language,
  StudioMediaItem,
  UserRole,
} from "../types";
import { getT } from "../i18n/translations";
import { StoryGeneratorPanel } from "./creative/StoryGeneratorPanel";
import { ImageGeneratorPanel } from "./creative/ImageGeneratorPanel";
import { PhotoEditorPanel } from "./creative/PhotoEditorPanel";
import { VideoMakerPanel } from "./creative/VideoMakerPanel";
import { ByokStatusPill } from "./ByokStatusPill";

interface CreativeStudioTabProps {
  language: Language;
  role: UserRole;
  hasApiKey: boolean;
  onOpenByokModal: () => void;
  stories: GeneratedStory[];
  setStories: React.Dispatch<React.SetStateAction<GeneratedStory[]>>;
  onSaveToKnowledge: (title: string, content: string) => void;
  onLog: (
    level: "info" | "warning" | "error",
    source: "creative" | "speech",
    message: string,
    code?: string,
    latencyMs?: number
  ) => void;
}

type StudioSubTab = "story" | "image" | "editor" | "video";

function buildQuickSceneCard(title: string, narration: string, index: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const palettes = [
    ["#1E293B", "#0F172A"],
    ["#1E3A8A", "#172554"],
    ["#064E3B", "#022C22"],
    ["#312E81", "#1E1B4B"],
  ];
  const [c1, c2] = palettes[index % palettes.length];
  const grad = ctx.createLinearGradient(0, 0, 768, 512);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 512);

  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 720, 464);

  ctx.fillStyle = "#93C5FD";
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.textAlign = "center";
  ctx.fillText(`SCENE 0${index + 1}`, 384, 100);

  ctx.fillStyle = "#F8FAFC";
  ctx.font = '700 30px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(title.slice(0, 48), 384, 155);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = '400 20px "DM Sans", "Noto Sans Devanagari", sans-serif';
  const words = narration.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 620) {
      if (line) lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, 5).forEach((ln, idx) => {
    ctx.fillText(ln, 384, 225 + idx * 32);
  });

  return canvas.toDataURL("image/png");
}

export const CreativeStudioTab: React.FC<CreativeStudioTabProps> = ({
  language,
  role,
  hasApiKey,
  onOpenByokModal,
  stories,
  setStories,
  onSaveToKnowledge,
  onLog,
}) => {
  const t = getT(language);

  const [subTab, setSubTab] = useState<StudioSubTab>("story");
  const [imagePromptSeed, setImagePromptSeed] = useState("");
  const [imageCaptionSeed, setImageCaptionSeed] = useState("");
  const [editorTarget, setEditorTarget] = useState<StudioMediaItem | null>(null);
  const [mediaPool, setMediaPool] = useState<StudioMediaItem[]>([]);
  const [selectedSlideIds, setSelectedSlideIds] = useState<string[]>([]);

  const handleAddMedia = (item: StudioMediaItem, selectForVideo = false) => {
    setMediaPool((prev) => {
      if (prev.some((m) => m.id === item.id)) return prev;
      return [item, ...prev];
    });
    if (selectForVideo) {
      setSelectedSlideIds((prev) => {
        if (prev.includes(item.id) || prev.length >= 5) return prev;
        return [...prev, item.id];
      });
    }
  };

  const handleUpdateCaption = (id: string, caption: string) => {
    setMediaPool((prev) =>
      prev.map((m) => (m.id === id ? { ...m, caption } : m))
    );
  };

  const handleGenerateSceneImage = (imagePrompt: string, narration: string) => {
    setImagePromptSeed(imagePrompt);
    setImageCaptionSeed(narration);
    setSubTab("image");
  };

  const handleEditInStudio = (item: StudioMediaItem) => {
    setEditorTarget(item);
    setSubTab("editor");
  };

  const handleLoadStoryIntoVideo = (story: GeneratedStory) => {
    const existingCount = selectedSlideIds.length;
    if (existingCount >= 2) {
      // Apply story scene narrations onto existing selected slides
      setMediaPool((prev) =>
        prev.map((m) => {
          const idx = selectedSlideIds.indexOf(m.id);
          if (idx !== -1 && story.scenes[idx]) {
            return { ...m, caption: story.scenes[idx].narration };
          }
          return m;
        })
      );
      setSubTab("video");
      return;
    }

    // Generate quick local scene cards so user can immediately preview & export
    const newCards: StudioMediaItem[] = story.scenes.slice(0, 5).map((sc, idx) => ({
      id: `storycard_${story.id}_${sc.sceneNumber}`,
      label: sc.title,
      dataUrl: buildQuickSceneCard(sc.title, sc.narration, idx),
      caption: sc.narration,
      sourceType: "card",
      createdAt: new Date().toISOString(),
    }));

    setMediaPool((prev) => {
      const filtered = prev.filter((p) => !newCards.some((nc) => nc.id === p.id));
      return [...newCards, ...filtered];
    });
    setSelectedSlideIds(newCards.map((c) => c.id));
    setSubTab("video");
  };

  const subTabs: Array<{
    id: StudioSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "story", label: t.creative.tabs.story, icon: BookOpen },
    { id: "image", label: t.creative.tabs.image, icon: ImageIcon },
    { id: "editor", label: t.creative.tabs.editor, icon: Pencil },
    { id: "video", label: t.creative.tabs.video, icon: Film },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{t.creative.title}</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{t.creative.subtitle}</p>
        </div>

        <ByokStatusPill
          language={language}
          hasApiKey={hasApiKey}
          onClick={onOpenByokModal}
        />
      </div>

      {/* 4-Tool Segmented Navigation */}
      <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-800/70 p-1.5">
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-5">
        {subTab === "story" && (
          <StoryGeneratorPanel
            language={language}
            role={role}
            hasApiKey={hasApiKey}
            onOpenByokModal={onOpenByokModal}
            stories={stories}
            setStories={setStories}
            onSaveToKnowledge={onSaveToKnowledge}
            onGenerateSceneImage={handleGenerateSceneImage}
            onLoadStoryIntoVideo={handleLoadStoryIntoVideo}
            onLog={onLog}
          />
        )}

        {subTab === "image" && (
          <ImageGeneratorPanel
            language={language}
            initialPrompt={imagePromptSeed}
            initialCaption={imageCaptionSeed}
            stories={stories}
            mediaPool={mediaPool}
            onAddMedia={handleAddMedia}
            onEditInStudio={handleEditInStudio}
            onLog={onLog}
          />
        )}

        {subTab === "editor" && (
          <PhotoEditorPanel
            language={language}
            initialMedia={editorTarget}
            onAddMedia={handleAddMedia}
          />
        )}

        {subTab === "video" && (
          <VideoMakerPanel
            language={language}
            mediaPool={mediaPool}
            selectedSlideIds={selectedSlideIds}
            setSelectedSlideIds={setSelectedSlideIds}
            onAddMedia={handleAddMedia}
            onUpdateCaption={handleUpdateCaption}
            onLog={onLog}
          />
        )}
      </div>
    </div>
  );
};
