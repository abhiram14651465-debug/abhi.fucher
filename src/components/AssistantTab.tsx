import React, { useState, useRef, useEffect } from "react";
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  RotateCcw,
  BookmarkPlus,
  CheckSquare,
  AlertCircle,
  Loader2,
  Play,
  Square,
  Globe,
  ListChecks,
  BookOpen,
  ArrowUpRight,
  Mail,
  Sparkles,
  ShieldCheck,
  Briefcase,
  CalendarClock,
  FileText,
} from "lucide-react";
import {
  ApprovedMemoryFact,
  BusinessProject,
  BusinessTask,
  ChatMessage,
  KnowledgeItem,
  Language,
  MemoryCandidate,
  TabId,
  UserRole,
} from "../types";
import { getT } from "../i18n/translations";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { ByokStatusPill } from "./ByokStatusPill";
import { BrandLogo } from "./BrandLogo";
import {
  formatByokError,
  generateAssistantReplyClient,
  suggestMemoryFactsClient,
} from "../utils/geminiClient";

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [subIndex: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface AssistantTabProps {
  language: Language;
  role: UserRole;
  hasApiKey: boolean;
  onOpenByokModal: () => void;
  onNavigateTab: (tab: TabId) => void;
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  approvedMemories: ApprovedMemoryFact[];
  projects: BusinessProject[];
  tasks: BusinessTask[];
  knowledgeItems: KnowledgeItem[];
  onQueueMemory: (candidate: Omit<MemoryCandidate, "id" | "createdAt">) => void;
  onCreateTaskFromText: (title: string) => void;
  onLog: (
    level: "info" | "warning" | "error",
    source: "assistant" | "speech",
    message: string,
    code?: string,
    latencyMs?: number
  ) => void;
}

export const AssistantTab: React.FC<AssistantTabProps> = ({
  language,
  role,
  hasApiKey,
  onOpenByokModal,
  onNavigateTab,
  messages,
  setMessages,
  approvedMemories,
  projects,
  tasks,
  knowledgeItems,
  onQueueMemory,
  onCreateTaskFromText,
  onLog,
}) => {
  const t = getT(language);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);

  const activeMemories = approvedMemories.filter((m) => m.activeInPrompt && !m.archived);
  const isViewer = role === "viewer";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup error
        }
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => {
      setFeedbackBanner((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const speakText = (text: string, msgId: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onLog("warning", "speech", "Text-to-Speech (speechSynthesis) unavailable in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const cleaned = text.replace(/[#*`]/g, "").trim();
    if (!cleaned) return;

    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = language === "hi" ? "hi-IN" : "en-IN";
    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = voices.find((v) =>
      language === "hi" ? v.lang.toLowerCase().startsWith("hi") : v.lang.toLowerCase().startsWith("en")
    );
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => {
      setSpeakingMsgId(null);
      onLog("warning", "speech", "Speech synthesis playback interrupted.");
    };
    setSpeakingMsgId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
  };

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      setInterimText("");
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      showToast(t.assistant.voiceUnsupported);
      onLog("warning", "speech", "Web Speech API SpeechRecognition not supported by browser.");
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = language === "hi" ? "hi-IN" : "en-IN";
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalTranscript = "";
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += piece;
          } else {
            interim += piece;
          }
        }
        setInterimText(interim);
        if (finalTranscript) {
          setInput((prev) => (prev ? `${prev.trim()} ${finalTranscript.trim()}` : finalTranscript.trim()));
          setInterimText("");
        }
      };

      recognition.onerror = (event: { error: string }) => {
        setListening(false);
        setInterimText("");
        onLog("error", "speech", `Voice recognition error: ${event.error}`, event.error);
        showToast(
          language === "hi"
            ? `माइक त्रुटि: ${event.error}`
            : `Voice input error: ${event.error}`
        );
      };

      recognition.onend = () => {
        setListening(false);
        setInterimText("");
      };

      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
      onLog("info", "speech", `Voice input started (${recognition.lang})`);
    } catch (err) {
      setListening(false);
      onLog("error", "speech", `Failed starting microphone: ${String(err)}`);
    }
  };

  const handleSend = async (overrideText?: string) => {
    const promptText = (overrideText ?? input).trim();
    if (!promptText || loading) return;

    if (!hasApiKey) {
      if (overrideText) setInput(overrideText);
      onOpenByokModal();
      return;
    }

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: "user",
      content: promptText,
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!overrideText) setInput("");
    setLoading(true);

    const projectsContext = projects
      .filter((p) => p.status !== "archived")
      .slice(0, 12)
      .map((p) => `- ${p.name} (${p.status}${p.clientOrUnit ? `, ${p.clientOrUnit}` : ""})`)
      .join("\n");

    const tasksContext = tasks
      .filter((tk) => tk.status === "pending" || tk.status === "failed")
      .slice(0, 12)
      .map((tk) => `- [${tk.status.toUpperCase()}] ${tk.title}${tk.dueDate ? ` (Due: ${tk.dueDate})` : ""}`)
      .join("\n");

    const sopsContext = knowledgeItems
      .filter((k) => !k.archived)
      .slice(0, 8)
      .map((k) => `- ${k.title} [${k.category.toUpperCase()}]: ${k.content.slice(0, 180)}`)
      .join("\n");

    try {
      const data = await generateAssistantReplyClient({
        message: promptText,
        history: messages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        memoryFacts: activeMemories,
        projectsContext,
        tasksContext,
        sopsContext,
        language,
      });

      const replyId = `msg_${Date.now()}_a`;
      const assistantMsg: ChatMessage = {
        id: replyId,
        role: "assistant",
        content: data.reply,
        createdAt: new Date().toISOString(),
        model: data.model,
        latencyMs: data.latencyMs,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      onLog("info", "assistant", "Assistant response generated (client BYOK)", "OK", data.latencyMs);

      if (ttsEnabled) {
        speakText(data.reply, replyId);
      }
    } catch (err) {
      const formatted = formatByokError(err, language);
      onLog("error", "assistant", formatted.message, formatted.code);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_${Date.now()}_err`,
          role: "assistant",
          content: formatted.message,
          createdAt: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleExtractMemory = async (msg: ChatMessage) => {
    if (isViewer || extractingId) return;
    setExtractingId(msg.id);
    try {
      const data = await suggestMemoryFactsClient(msg.content, language);
      const suggestions = data.suggestions || [];
      if (suggestions.length > 0) {
        suggestions.forEach((s) =>
          onQueueMemory({
            fact: s.fact,
            category: s.category,
            source: "assistant_extract",
          })
        );
        showToast(t.assistant.queuedToast);
      } else {
        onQueueMemory({
          fact: msg.content.slice(0, 220),
          category: language === "hi" ? "व्यवसाय नोट" : "Business Note",
          source: "assistant_extract",
        });
        showToast(t.assistant.queuedToast);
      }
    } catch (err) {
      const formatted = formatByokError(err, language);
      onLog("error", "assistant", `Memory extract failed: ${formatted.message}`, formatted.code);
      showToast(formatted.message);
    } finally {
      setExtractingId(null);
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Workspace Section Header & Clean Brand Credit */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
        <div className="min-w-0">
          <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100 sm:text-lg">
            {t.assistant.title}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="inline-flex min-h-[28px] items-center rounded-full border border-slate-200/90 bg-slate-100/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 whitespace-nowrap">
              {t.assistant.createdBy}
            </span>
            <ByokStatusPill
              language={language}
              hasApiKey={hasApiKey}
              onClick={onOpenByokModal}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <button
            type="button"
            onClick={() => {
              const next = !ttsEnabled;
              setTtsEnabled(next);
              if (!next) stopSpeaking();
            }}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              ttsEnabled
                ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            }`}
            aria-pressed={ttsEnabled}
          >
            {ttsEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>{ttsEnabled ? t.assistant.ttsOn : t.assistant.ttsOff}</span>
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setMessages([]);
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.assistant.clearChat}</span>
            </button>
          )}
        </div>
      </div>

      {feedbackBanner && (
        <div className="border-b border-blue-200 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-800 dark:border-blue-800 dark:bg-blue-950/70 dark:text-blue-200 sm:px-6">
          {feedbackBanner}
        </div>
      )}

      {/* Conversation Area / Vibrant Branded Hero Screen */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-4xl space-y-5">
            {/* 1. Branded Colorful Gradient Hero Card */}
            <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-rose-500 p-5 text-white shadow-md sm:p-7">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-16 h-52 w-52 rounded-full bg-white/15 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-amber-300/20 blur-2xl"
              />

              <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3.5 sm:items-center sm:gap-4">
                  <div className="relative flex items-center justify-center rounded-2xl border border-white/35 bg-white/15 p-1.5 shadow-[0_8px_28px_rgba(236,72,153,0.4)] backdrop-blur-md shrink-0">
                    <BrandLogo variant="emblem" className="h-14 w-14 sm:h-16 sm:w-16" />
                  </div>

                  <div className="min-w-0">
                    <div className="font-display text-2xl font-extrabold tracking-tight text-white drop-shadow-xs sm:text-3xl">
                      {t.brandName}
                    </div>
                    <h2 className="mt-0.5 text-base font-semibold leading-snug text-white/95 text-balance sm:text-lg">
                      {t.hero.tagline}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-indigo-100/90">
                      {t.hero.subtitle}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenByokModal}
                  className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold backdrop-blur-md transition-all whitespace-nowrap ${
                    hasApiKey
                      ? "border-emerald-200/50 bg-emerald-500/25 text-white hover:bg-emerald-500/35"
                      : "border-white/40 bg-white text-indigo-700 shadow-sm hover:bg-indigo-50"
                  }`}
                >
                  {hasApiKey ? (
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-200" />
                  ) : (
                    <Sparkles className="h-4 w-4 shrink-0 text-indigo-600" />
                  )}
                  <span>{hasApiKey ? t.hero.apiPillActive : t.hero.apiPillSetup}</span>
                </button>
              </div>
            </section>

            {/* 2. 4 Compact Quick-Start Action Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Card 1: Emerald/Teal — Live Verified Research */}
              <button
                type="button"
                onClick={() => onNavigateTab("research")}
                className="group relative flex min-h-[88px] items-center gap-3.5 overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-emerald-500 to-teal-500 p-3.5 text-left text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/20 backdrop-blur-xs">
                  <Globe className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">
                      {t.hero.cards.research.title}
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-white/85 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-emerald-50/95">
                    {t.hero.cards.research.desc}
                  </p>
                </div>
              </button>

              {/* Card 2: Amber/Orange — Daily Task Planner */}
              <button
                type="button"
                onClick={() => onNavigateTab("tasks")}
                className="group relative flex min-h-[88px] items-center gap-3.5 overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 p-3.5 text-left text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/20 backdrop-blur-xs">
                  <ListChecks className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">
                      {t.hero.cards.tasks.title}
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-white/85 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-amber-50/95">
                    {t.hero.cards.tasks.desc}
                  </p>
                </div>
              </button>

              {/* Card 3: Electric Blue/Indigo — Draft Business Emails */}
              <button
                type="button"
                onClick={() => handleSend(t.hero.cards.emails.prompt)}
                className="group relative flex min-h-[88px] items-center gap-3.5 overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-sky-500 to-indigo-600 p-3.5 text-left text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/20 backdrop-blur-xs">
                  <Mail className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">
                      {t.hero.cards.emails.title}
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-white/85 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-sky-50/95">
                    {t.hero.cards.emails.desc}
                  </p>
                </div>
              </button>

              {/* Card 4: Purple/Magenta — Knowledge Notes */}
              <button
                type="button"
                onClick={() => onNavigateTab("knowledge")}
                className="group relative flex min-h-[88px] items-center gap-3.5 overflow-hidden rounded-2xl bg-gradient-to-br from-purple-600 via-fuchsia-600 to-pink-600 p-3.5 text-left text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/20 backdrop-blur-xs">
                  <BookOpen className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">
                      {t.hero.cards.knowledge.title}
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-white/85 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-fuchsia-50/95">
                    {t.hero.cards.knowledge.desc}
                  </p>
                </div>
              </button>
            </div>

            {/* 3. Colorful Quick-Start Prompt Pills */}
            <div className="pt-1">
              <div className="mb-2.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.hero.quickPromptsLabel}
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigateTab("research")}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-transform hover:-translate-y-0.5 whitespace-nowrap"
                >
                  <Globe className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.hero.quickChips.deepResearch.label}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSend(t.hero.quickChips.businessPlan.prompt)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-transform hover:-translate-y-0.5 whitespace-nowrap"
                >
                  <Briefcase className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.hero.quickChips.businessPlan.label}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSend(t.hero.quickChips.dailySchedule.prompt)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-transform hover:-translate-y-0.5 whitespace-nowrap"
                >
                  <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.hero.quickChips.dailySchedule.label}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSend(t.hero.quickChips.summarizeNotes.prompt)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-gradient-to-r from-purple-600 to-pink-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-transform hover:-translate-y-0.5 whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.hero.quickChips.summarizeNotes.label}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-4">
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              const isSpeaking = speakingMsgId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[92%] rounded-xl px-4 py-3 sm:max-w-[84%] ${
                      isUser
                        ? "bg-gradient-to-br from-indigo-600 to-blue-600 text-white"
                        : msg.error
                        ? "border border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-200"
                        : "border border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
                        {msg.content}
                      </p>
                    ) : msg.error ? (
                      <div className="flex items-start gap-2 text-sm">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                        <span>{msg.content}</span>
                      </div>
                    ) : (
                      <MarkdownRenderer content={msg.content} />
                    )}

                    <div
                      className={`mt-2 flex flex-wrap items-center gap-3 text-[11px] ${
                        isUser ? "text-indigo-100" : "text-slate-400 dark:text-slate-500"
                      }`}
                    >
                      <span className="font-mono tabular-nums">
                        {new Date(msg.createdAt).toLocaleTimeString(
                          language === "hi" ? "hi-IN" : "en-IN",
                          { hour: "2-digit", minute: "2-digit" }
                        )}
                      </span>
                      {msg.latencyMs !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{msg.latencyMs}ms</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Message Actions */}
                  {!isUser && !msg.error && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-1">
                      <button
                        type="button"
                        onClick={() =>
                          isSpeaking ? stopSpeaking() : speakText(msg.content, msg.id)
                        }
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                      >
                        {isSpeaking ? (
                          <>
                            <Square className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                            <span>{t.assistant.stopSpeaking}</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" />
                            <span>{t.assistant.speakMsg}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isViewer || extractingId === msg.id}
                        onClick={() => handleExtractMemory(msg)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                      >
                        {extractingId === msg.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <BookmarkPlus className="h-3 w-3" />
                        )}
                        <span>
                          {extractingId === msg.id
                            ? t.assistant.extracting
                            : t.assistant.extractMemory}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isViewer}
                        onClick={() => {
                          const firstLine =
                            msg.content.split("\n")[0].replace(/[#*`]/g, "").trim().slice(0, 90) ||
                            t.assistant.defaultTaskTitle;
                          onCreateTaskFromText(firstLine);
                          showToast(t.assistant.taskCreatedToast);
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                      >
                        <CheckSquare className="h-3 w-3" />
                        <span>{t.assistant.createTask}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400" />
                  <span>{t.assistant.sending}</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Modern Floating Composer */}
      <div className="bg-slate-50/80 px-4 pt-2 pb-3 dark:bg-slate-950/80 sm:px-6 sm:pb-4">
        {listening && (
          <div className="mx-auto mb-2 flex max-w-4xl items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs text-blue-800 dark:border-blue-800 dark:bg-blue-950/70 dark:text-blue-200">
            <span>
              {t.assistant.voiceListening}
              {interimText ? `: "${interimText}"` : ""}
            </span>
            <button
              type="button"
              onClick={toggleVoiceInput}
              className="font-semibold underline"
            >
              {t.assistant.voiceStop}
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="mx-auto flex max-w-4xl items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs transition-all focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-900"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label={listening ? t.assistant.voiceStop : t.assistant.voiceStart}
            title={listening ? t.assistant.voiceStop : t.assistant.voiceStart}
            className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl transition-colors ${
              listening
                ? "bg-red-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
            }`}
          >
            {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          <textarea
            ref={composerInputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={t.assistant.placeholder}
            className="min-h-[44px] max-h-32 flex-1 resize-none bg-transparent px-2 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2 text-sm font-medium text-white hover:from-indigo-700 hover:to-blue-700 disabled:cursor-not-allowed disabled:opacity-45 transition-all whitespace-nowrap"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">{t.assistant.send}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
