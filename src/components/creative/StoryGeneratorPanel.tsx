import React, { useState, useEffect } from "react";
import {
  BookOpen,
  Volume2,
  Square,
  BookPlus,
  Check,
  Image as ImageIcon,
  Film,
  Loader2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import {
  GeneratedStory,
  Language,
  StoryPreset,
  UserRole,
} from "../../types";
import { getT } from "../../i18n/translations";
import {
  formatByokError,
  generateCreativeStoryClient,
} from "../../utils/geminiClient";

interface StoryGeneratorPanelProps {
  language: Language;
  role: UserRole;
  hasApiKey: boolean;
  onOpenByokModal: () => void;
  stories: GeneratedStory[];
  setStories: React.Dispatch<React.SetStateAction<GeneratedStory[]>>;
  onSaveToKnowledge: (title: string, content: string) => void;
  onGenerateSceneImage: (imagePrompt: string, narration: string) => void;
  onLoadStoryIntoVideo: (story: GeneratedStory) => void;
  onLog: (
    level: "info" | "warning" | "error",
    source: "creative" | "speech",
    message: string,
    code?: string,
    latencyMs?: number
  ) => void;
}

const PRESETS: StoryPreset[] = ["kids_moral", "short_video", "bedtime"];

export const StoryGeneratorPanel: React.FC<StoryGeneratorPanelProps> = ({
  language,
  role,
  hasApiKey,
  onOpenByokModal,
  stories,
  setStories,
  onSaveToKnowledge,
  onGenerateSceneImage,
  onLoadStoryIntoVideo,
  onLog,
}) => {
  const t = getT(language);
  const isViewer = role === "viewer";

  const [topic, setTopic] = useState("");
  const [preset, setPreset] = useState<StoryPreset>("kids_moral");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingKey(null);
  };

  const speakText = (text: string, key: string, storyLang: Language) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onLog("warning", "speech", "Text-to-Speech unavailable in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = storyLang === "hi" ? "hi-IN" : "en-IN";
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) =>
      storyLang === "hi"
        ? v.lang.toLowerCase().startsWith("hi")
        : v.lang.toLowerCase().startsWith("en")
    );
    if (matched) utterance.voice = matched;
    utterance.onend = () => setSpeakingKey(null);
    utterance.onerror = () => setSpeakingKey(null);
    setSpeakingKey(key);
    window.speechSynthesis.speak(utterance);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || loading) return;

    if (!hasApiKey) {
      onOpenByokModal();
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const data = await generateCreativeStoryClient({
        topic: topic.trim(),
        preset,
        language,
      });

      const created: GeneratedStory = {
        id: `story_${Date.now()}`,
        topic: topic.trim(),
        preset,
        language,
        title: data.title || topic.trim(),
        moral: data.moral || "",
        scenes: data.scenes,
        createdAt: new Date().toISOString(),
        latencyMs: data.latencyMs,
      };
      setStories((prev) => [created, ...prev]);
      setTopic("");
      onLog(
        "info",
        "creative",
        `Generated ${created.scenes.length}-scene story "${created.title}" (client BYOK)`,
        "OK",
        data.latencyMs
      );
    } catch (err) {
      const formatted = formatByokError(err, language);
      setErrorMsg(formatted.message);
      onLog("error", "creative", formatted.message, formatted.code);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveKnowledge = (story: GeneratedStory) => {
    if (isViewer) return;
    const body = [
      `# ${story.title}`,
      story.moral ? `**${t.creative.story.moralLabel}:** ${story.moral}` : "",
      ...story.scenes.map(
        (sc) =>
          `## ${sc.sceneNumber}. ${sc.title}\n${sc.narration}\n\n*${t.creative.story.imagePromptLabel}:* ${sc.imagePrompt}`
      ),
    ]
      .filter(Boolean)
      .join("\n\n");
    onSaveToKnowledge(story.title, body);
    setSavedIds((prev) => ({ ...prev, [story.id]: true }));
  };

  return (
    <div className="space-y-6">
      {/* Story Generator Form */}
      <form
        onSubmit={handleGenerate}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
      >
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            {t.creative.story.presetLabel}
          </label>
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800 p-1.5 w-fit">
            {PRESETS.map((p) => {
              const active = preset === p;
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPreset(p)}
                  className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  {t.creative.story.presets[p]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            {t.creative.story.topicLabel}
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={t.creative.story.topicPlaceholder}
              className="min-h-[46px] flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!topic.trim() || loading}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.creative.story.generating}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{t.creative.story.generate}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-800 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Generated Stories List */}
      {stories.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <BookOpen className="mx-auto h-7 w-7 text-slate-400 dark:text-slate-500" />
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t.creative.story.emptyDesc}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {stories.map((story) => {
            const fullSpeechText = [
              story.title,
              ...story.scenes.map((s) => `${s.title}. ${s.narration}`),
              story.moral,
            ]
              .filter(Boolean)
              .join(". ");
            const isSpeakingFull = speakingKey === `full_${story.id}`;

            return (
              <article
                key={story.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-blue-700 dark:text-blue-400">
                        {t.creative.story.presets[story.preset]}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        {new Date(story.createdAt).toLocaleString(
                          language === "hi" ? "hi-IN" : "en-IN",
                          { dateStyle: "medium", timeStyle: "short" }
                        )}
                      </span>
                    </div>
                    <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {story.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        isSpeakingFull
                          ? stopSpeech()
                          : speakText(fullSpeechText, `full_${story.id}`, story.language)
                      }
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                        isSpeakingFull
                          ? "border-blue-600 dark:border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                      }`}
                    >
                      {isSpeakingFull ? (
                        <>
                          <Square className="h-3.5 w-3.5" />
                          <span>{t.creative.story.stopReading}</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>{t.creative.story.readAloud}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isViewer || savedIds[story.id]}
                      onClick={() => handleSaveKnowledge(story)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
                    >
                      {savedIds[story.id] ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{t.creative.story.savedKnowledge}</span>
                        </>
                      ) : (
                        <>
                          <BookPlus className="h-3.5 w-3.5" />
                          <span>{t.creative.story.saveKnowledge}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onLoadStoryIntoVideo(story)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                    >
                      <Film className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      <span>{t.creative.story.loadToVideo}</span>
                    </button>
                  </div>
                </div>

                {/* Scenes */}
                <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {story.scenes.map((scene) => {
                    const sceneKey = `sc_${story.id}_${scene.sceneNumber}`;
                    const isSpeakingScene = speakingKey === sceneKey;
                    return (
                      <div key={scene.sceneNumber} className="py-4 first:pt-1 last:pb-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            <span className="mr-1.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              0{scene.sceneNumber}.
                            </span>
                            {scene.title}
                          </h3>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                isSpeakingScene
                                  ? stopSpeech()
                                  : speakText(scene.narration, sceneKey, story.language)
                              }
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                            >
                              {isSpeakingScene ? (
                                <>
                                  <Square className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                                  <span>{t.creative.story.stopReading}</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3 w-3" />
                                  <span>{t.creative.story.listenScene}</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onGenerateSceneImage(scene.imagePrompt, scene.narration)
                              }
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/70"
                            >
                              <ImageIcon className="h-3 w-3" />
                              <span>{t.creative.story.makeSceneImage}</span>
                            </button>
                          </div>
                        </div>

                        <p className="mt-1.5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
                          {scene.narration}
                        </p>
                        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-medium text-slate-600 dark:text-slate-300">
                            {t.creative.story.imagePromptLabel}:
                          </span>{" "}
                          {scene.imagePrompt}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {story.moral && (
                  <div className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 px-4 py-3 text-sm text-slate-800 dark:text-slate-200">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {t.creative.story.moralLabel}:{" "}
                    </span>
                    {story.moral}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
