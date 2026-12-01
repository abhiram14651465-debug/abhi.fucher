import React, { useState, useEffect, useCallback } from "react";
import {
  Bot,
  CheckSquare,
  Globe,
  FolderKanban,
  BookOpen,
  Brain,
  Shield,
  Menu,
  X,
  Eye,
  Settings,
  ShieldAlert,
  Palette,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
} from "lucide-react";
import {
  ApprovedMemoryFact,
  BusinessProject,
  BusinessTask,
  ChatMessage,
  KnowledgeItem,
  Language,
  MemoryCandidate,
  ResearchEntry,
  SystemLogEntry,
  TabId,
  UserRole,
  GeneratedStory,
} from "./types";
import { getT } from "./i18n/translations";
import { usePersistentState } from "./hooks/usePersistentState";
import { AssistantTab } from "./components/AssistantTab";
import { TasksTab } from "./components/TasksTab";
import { ResearchTab } from "./components/ResearchTab";
import { ProjectsTab } from "./components/ProjectsTab";
import { KnowledgeTab } from "./components/KnowledgeTab";
import { MemoryTab } from "./components/MemoryTab";
import { AdminTab } from "./components/AdminTab";
import { CreativeStudioTab } from "./components/CreativeStudioTab";
import { SettingsModal } from "./components/SettingsModal";
import { ByokSetupModal } from "./components/ByokSetupModal";
import { BrandLogo } from "./components/BrandLogo";
import { OfflineIndicator, PWAInstallButton } from "./components/PWAInstallButton";
import { ADMIN_PIN_STORAGE, USER_GEMINI_KEY_STORAGE } from "./utils/apiHeaders";

export default function App() {
  const [language, setLanguage] = usePersistentState<Language>("abhi_fucher_lang", "hi");
  const [theme, setTheme] = usePersistentState<"light" | "dark">("abhi_fucher_theme", "light");
  const [role, setRole] = usePersistentState<UserRole>("abhi_fucher_role", "admin");
  const [userApiKey, setUserApiKey] = usePersistentState<string>(USER_GEMINI_KEY_STORAGE, "");
  const [adminPin, setAdminPin] = usePersistentState<string>(ADMIN_PIN_STORAGE, "");
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [byokModalOpen, setByokModalOpen] = useState(false);
  const [privacyExpanded, setPrivacyExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("assistant");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [logs, setLogs] = usePersistentState<SystemLogEntry[]>("abhi_fucher_logs", []);

  const addLog = useCallback(
    (
      level: SystemLogEntry["level"],
      source: SystemLogEntry["source"],
      message: string,
      code?: string,
      latencyMs?: number
    ) => {
      const entry: SystemLogEntry = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        level,
        source,
        message,
        code,
        latencyMs,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 150));
    },
    [setLogs]
  );

  const handleStorageError = useCallback(
    (msg: string) => {
      addLog("error", "storage", msg, "STORAGE_ERROR");
    },
    [addLog]
  );

  const [messages, setMessages] = usePersistentState<ChatMessage[]>(
    "abhi_fucher_messages",
    [],
    handleStorageError
  );
  const [tasks, setTasks] = usePersistentState<BusinessTask[]>(
    "abhi_fucher_tasks",
    [],
    handleStorageError
  );
  const [researchEntries, setResearchEntries] = usePersistentState<ResearchEntry[]>(
    "abhi_fucher_research",
    [],
    handleStorageError
  );
  const [projects, setProjects] = usePersistentState<BusinessProject[]>(
    "abhi_fucher_projects",
    [],
    handleStorageError
  );
  const [knowledgeItems, setKnowledgeItems] = usePersistentState<KnowledgeItem[]>(
    "abhi_fucher_knowledge",
    [],
    handleStorageError
  );
  const [pendingMemories, setPendingMemories] = usePersistentState<MemoryCandidate[]>(
    "abhi_fucher_pending_memory",
    [],
    handleStorageError
  );
  const [approvedMemories, setApprovedMemories] = usePersistentState<ApprovedMemoryFact[]>(
    "abhi_fucher_approved_memory",
    [],
    handleStorageError
  );
  const [stories, setStories] = usePersistentState<GeneratedStory[]>(
    "abhi_fucher_stories",
    [],
    handleStorageError
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const t = getT(language);

  const handleQueueMemory = (candidate: Omit<MemoryCandidate, "id" | "createdAt">) => {
    if (role === "viewer") return;
    const item: MemoryCandidate = {
      ...candidate,
      id: `cand_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setPendingMemories((prev) => [item, ...prev]);
  };

  const handleCreateTaskFromText = (title: string) => {
    if (role === "viewer") return;
    const now = new Date().toISOString();
    const newTask: BusinessTask = {
      id: `task_${Date.now()}`,
      title,
      description: "",
      status: "pending",
      priority: "normal",
      projectId: null,
      dueDate: "",
      createdAt: now,
      updatedAt: now,
    };
    setTasks((prev) => [newTask, ...prev]);
  };

  const handleSaveResearchToKnowledge = (title: string, content: string) => {
    if (role === "viewer") return;
    const now = new Date().toISOString();
    const doc: KnowledgeItem = {
      id: `know_${Date.now()}`,
      title,
      category: "note",
      projectId: null,
      content,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    setKnowledgeItems((prev) => [doc, ...prev]);
  };

  const pendingTaskCount = tasks.filter((tk) => tk.status === "pending").length;
  const activeProjectCount = projects.filter((p) => p.status === "active").length;
  const pendingMemoryCount = pendingMemories.length;
  const errorLogCount = logs.filter((l) => l.level === "error").length;

  const navItems: Array<{
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: "assistant", label: t.nav.assistant, icon: Bot },
    { id: "tasks", label: t.nav.tasks, icon: CheckSquare, count: pendingTaskCount },
    { id: "research", label: t.nav.research, icon: Globe },
    { id: "creative", label: t.nav.creative, icon: Palette, count: stories.length || undefined },
    { id: "projects", label: t.nav.projects, icon: FolderKanban, count: activeProjectCount },
    { id: "knowledge", label: t.nav.knowledge, icon: BookOpen },
    { id: "memory", label: t.nav.memory, icon: Brain, count: pendingMemoryCount },
  ];

  const activeNavLabel =
    activeTab === "admin"
      ? t.nav.admin
      : navItems.find((item) => item.id === activeTab)?.label || t.brandName;
  const isSecondaryMobileTab =
    activeTab === "creative" ||
    activeTab === "projects" ||
    activeTab === "knowledge" ||
    activeTab === "memory" ||
    activeTab === "admin";

  const selectTab = (tab: TabId) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex h-dvh flex-col bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100 md:flex-row">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:flex">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandLogo className="h-9 w-9 shrink-0 drop-shadow-[0_3px_10px_rgba(147,51,234,0.38)]" />
            <div className="min-w-0">
              <div className="font-display text-xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 bg-clip-text text-transparent dark:from-indigo-400 dark:via-purple-400 dark:to-pink-400 whitespace-nowrap">
                {t.brandName}
              </div>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {t.brandTagline}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.themeToggleAria}
            title={theme === "dark" ? t.themeLight : t.themeDark}
            className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-amber-400 dark:hover:bg-slate-700"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`flex min-h-[42px] w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                  active
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400 dark:text-slate-500"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && item.count > 0 && (
                  <span
                    className={`ml-2 font-mono text-xs tabular-nums ${
                      active
                        ? "font-semibold text-indigo-700 dark:text-indigo-300"
                        : "text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-2.5 dark:border-slate-800">
          <div className="flex flex-col gap-2">
            <div
              role="group"
              aria-label={t.langAriaLabel}
              className="grid grid-cols-2 items-center gap-1 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800"
            >
              {(["hi", "en"] as const).map((langOpt) => {
                const active = language === langOpt;
                return (
                  <button
                    key={langOpt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLanguage(langOpt)}
                    className={`min-h-[34px] rounded-full px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    }`}
                  >
                    {t.langOptions[langOpt]}
                  </button>
                );
              })}
            </div>

            <PWAInstallButton language={language} variant="sidebar" />

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Settings className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              <span>{t.settings.openButton}</span>
            </button>
          </div>

          <div className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
              <span>{role === "admin" ? t.roleAdmin : t.roleViewer}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setByokModalOpen(true)}
                className={`underline-offset-2 hover:underline ${
                  userApiKey.trim()
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-sky-700 dark:text-sky-400"
                }`}
              >
                {userApiKey.trim() ? t.settings.apiKeyActive : t.settings.apiKeyDefault}
              </button>
            </div>
            <div className="mt-0.5">{t.brandSubtitle}</div>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Top Header (48px) */}
      <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 md:hidden">
        <div className="flex items-center gap-2 shrink-0">
          <BrandLogo className="h-8 w-8 shrink-0 drop-shadow-[0_2px_8px_rgba(147,51,234,0.38)]" />
          <span className="font-display text-lg font-extrabold tracking-tight bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 bg-clip-text text-transparent dark:from-indigo-400 dark:via-purple-400 dark:to-pink-400 whitespace-nowrap">
            {t.brandName}
          </span>
        </div>

        <span className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
          {activeNavLabel}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.themeToggleAria}
            title={theme === "dark" ? t.themeLight : t.themeDark}
            className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-amber-400 dark:hover:bg-slate-700"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <div
            role="group"
            aria-label={t.langAriaLabel}
            className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
          >
            {(["hi", "en"] as const).map((langOpt) => {
              const active = language === langOpt;
              return (
                <button
                  key={langOpt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLanguage(langOpt)}
                  className={`min-h-[30px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  {t.langOptions[langOpt]}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {role === "viewer" && (
          <div className="flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200 sm:px-6">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
              <span>{t.readOnlyBanner}</span>
            </div>
            {activeTab !== "admin" && (
              <button
                type="button"
                onClick={() => selectTab("admin")}
                className="underline whitespace-nowrap shrink-0"
              >
                {t.nav.admin}
              </button>
            )}
          </div>
        )}

        <main className="flex flex-1 flex-col overflow-y-auto pb-16 md:pb-0">
          <div className={activeTab === "assistant" ? "flex-1 min-h-0 flex flex-col" : "flex-1"}>
            {activeTab === "assistant" && (
              <AssistantTab
                language={language}
                role={role}
                hasApiKey={Boolean(userApiKey.trim())}
                onOpenByokModal={() => setByokModalOpen(true)}
                onNavigateTab={selectTab}
                messages={messages}
                setMessages={setMessages}
                approvedMemories={approvedMemories}
                projects={projects}
                tasks={tasks}
                knowledgeItems={knowledgeItems}
                onQueueMemory={handleQueueMemory}
                onCreateTaskFromText={handleCreateTaskFromText}
                onLog={addLog}
              />
            )}

            {activeTab === "tasks" && (
              <TasksTab
                language={language}
                role={role}
                tasks={tasks}
                setTasks={setTasks}
                projects={projects}
              />
            )}

            {activeTab === "research" && (
              <ResearchTab
                language={language}
                role={role}
                hasApiKey={Boolean(userApiKey.trim())}
                onOpenByokModal={() => setByokModalOpen(true)}
                entries={researchEntries}
                setEntries={setResearchEntries}
                onSaveToKnowledge={handleSaveResearchToKnowledge}
                onLog={addLog}
              />
            )}

            {activeTab === "creative" && (
              <CreativeStudioTab
                language={language}
                role={role}
                hasApiKey={Boolean(userApiKey.trim())}
                onOpenByokModal={() => setByokModalOpen(true)}
                stories={stories}
                setStories={setStories}
                onSaveToKnowledge={handleSaveResearchToKnowledge}
                onLog={addLog}
              />
            )}

            {activeTab === "projects" && (
              <ProjectsTab
                language={language}
                role={role}
                projects={projects}
                setProjects={setProjects}
                tasks={tasks}
                knowledgeItems={knowledgeItems}
              />
            )}

            {activeTab === "knowledge" && (
              <KnowledgeTab
                language={language}
                role={role}
                items={knowledgeItems}
                setItems={setKnowledgeItems}
                projects={projects}
              />
            )}

            {activeTab === "memory" && (
              <MemoryTab
                language={language}
                role={role}
                pendingMemories={pendingMemories}
                setPendingMemories={setPendingMemories}
                approvedMemories={approvedMemories}
                setApprovedMemories={setApprovedMemories}
              />
            )}

            {activeTab === "admin" && (
              <AdminTab
                language={language}
                role={role}
                setRole={setRole}
                tasks={tasks}
                projects={projects}
                logs={logs}
                setLogs={setLogs}
                adminPin={adminPin}
                setAdminPin={setAdminPin}
                adminUnlocked={adminUnlocked}
                onUnlockAdmin={() => setAdminUnlocked(true)}
                onLockAdmin={() => setAdminUnlocked(false)}
                onPinUpdated={(hasPin) => {
                  if (hasPin) setAdminUnlocked(false);
                  else setAdminUnlocked(true);
                }}
                onLog={addLog}
              />
            )}
          </div>

          <footer className="shrink-0 border-t border-slate-200/80 bg-white/90 px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400 sm:px-6">
            <div className="mx-auto max-w-5xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                  <span className="truncate">{t.footer.compact}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => selectTab("admin")}
                    className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      activeTab === "admin"
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300"
                    }`}
                  >
                    <Shield className="h-3 w-3" />
                    <span>{t.footer.adminLink}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrivacyExpanded((prev) => !prev)}
                    aria-expanded={privacyExpanded}
                    className="inline-flex shrink-0 items-center gap-1 font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white whitespace-nowrap"
                  >
                    <span>
                      {privacyExpanded ? t.footer.detailsHide : t.footer.detailsShow}
                    </span>
                    {privacyExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
              {privacyExpanded && (
                <p className="mt-1.5 border-t border-slate-100 pt-1.5 leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {t.privacyFooter}
                </p>
              )}
            </div>
          </footer>
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (60px, 4 destinations) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed right-0 bottom-0 left-0 z-40 grid h-[60px] grid-cols-4 items-center border-t border-slate-200 bg-white/95 px-1 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 md:hidden"
      >
        {(
          [
            { id: "assistant", label: t.nav.assistant, icon: Bot },
            { id: "tasks", label: t.nav.tasks, icon: CheckSquare },
            { id: "research", label: t.nav.research, icon: Globe },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[44px] flex-col items-center justify-center px-1 text-[10px] transition-colors ${
                active
                  ? "font-semibold text-indigo-700 dark:text-indigo-300"
                  : "font-medium text-slate-500 dark:text-slate-400"
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  active
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="mt-0.5 truncate max-w-full">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-current={isSecondaryMobileTab ? "page" : undefined}
          className={`flex min-h-[44px] flex-col items-center justify-center px-1 text-[10px] transition-colors ${
            isSecondaryMobileTab || mobileMenuOpen
              ? "font-semibold text-indigo-700 dark:text-indigo-300"
              : "font-medium text-slate-500 dark:text-slate-400"
          }`}
        >
          <span
            className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
              isSecondaryMobileTab || mobileMenuOpen
                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <Menu className="h-[18px] w-[18px]" />
          </span>
          <span className="mt-0.5 truncate max-w-full">{t.nav.more}</span>
        </button>
      </nav>

      {/* Mobile Bottom Sheet for Creative, Projects, Knowledge Library, Private Memory, Admin */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-900/50 backdrop-blur-xs dark:bg-black/70 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl border-t border-slate-200 bg-white px-4 pt-3 pb-6 dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <BrandLogo className="h-7 w-7 shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {t.brandName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {role === "admin" ? t.roleAdmin : t.roleViewer} · {t.brandSubtitle}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={t.settings.close}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-1.5">
              {navItems
                .filter((item) =>
                  ["creative", "projects", "knowledge", "memory", "admin"].includes(item.id)
                )
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`flex min-h-[48px] w-full items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium ${
                        active
                          ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                          : "bg-slate-50 text-slate-800 hover:bg-slate-100 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-5 w-5" />
                        <span>{item.label}</span>
                      </span>
                      {item.count !== undefined && item.count > 0 && (
                        <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}

              <PWAInstallButton language={language} variant="mobile" />

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSettingsOpen(true);
                }}
                className="flex min-h-[48px] w-full items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span className="flex items-center gap-3">
                  <Settings className="h-5 w-5" />
                  <span>{t.settings.openButton}</span>
                </span>
              </button>

              <div className="mt-1 border-t border-slate-100 pt-2 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => selectTab("admin")}
                  className={`flex min-h-[42px] w-full items-center justify-between rounded-xl px-4 py-2 text-xs font-medium ${
                    activeTab === "admin"
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Shield className="h-4 w-4" />
                    <span>{t.nav.admin}</span>
                  </span>
                  {errorLogCount > 0 && (
                    <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                      {errorLogCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        language={language}
        userApiKey={userApiKey}
        setUserApiKey={setUserApiKey}
      />

      <ByokSetupModal
        open={byokModalOpen}
        onClose={() => setByokModalOpen(false)}
        language={language}
        currentApiKey={userApiKey}
        onSaveKey={(key) => {
          setUserApiKey(key);
          if (key.trim()) {
            addLog("info", "assistant", "Google AI pass connected via 2-tap onboarding", "OK");
          }
        }}
      />

      <OfflineIndicator language={language} />
    </div>
  );
}
