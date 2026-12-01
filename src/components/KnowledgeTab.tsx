import React, { useState, useMemo } from "react";
import { Plus, Search, Copy, Check, Pencil, Archive, RotateCcw, BookOpen } from "lucide-react";
import {
  BusinessProject,
  KnowledgeCategory,
  KnowledgeItem,
  Language,
  UserRole,
} from "../types";
import { getT } from "../i18n/translations";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface KnowledgeTabProps {
  language: Language;
  role: UserRole;
  items: KnowledgeItem[];
  setItems: React.Dispatch<React.SetStateAction<KnowledgeItem[]>>;
  projects: BusinessProject[];
}

export const KnowledgeTab: React.FC<KnowledgeTabProps> = ({
  language,
  role,
  items,
  setItems,
  projects,
}) => {
  const t = getT(language);
  const isViewer = role === "viewer";

  const [categoryFilter, setCategoryFilter] = useState<"all" | KnowledgeCategory>("all");
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<KnowledgeCategory>("sop");
  const [projectId, setProjectId] = useState("");
  const [content, setContent] = useState("");

  const projectMap = useMemo(() => {
    const map = new Map<string, BusinessProject>();
    projects.forEach((p) => map.set(p.id, p));
    return map;
  }, [projects]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) => {
        if (showArchived ? !item.archived : item.archived) return false;
        if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) || item.content.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [items, showArchived, categoryFilter, search]);

  const resetForm = () => {
    setTitle("");
    setCategory("sop");
    setProjectId("");
    setContent("");
    setEditingId(null);
    setShowForm(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewer || !title.trim() || !content.trim()) return;
    const now = new Date().toISOString();

    if (editingId) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                title: title.trim(),
                category,
                projectId: projectId || null,
                content: content.trim(),
                updatedAt: now,
              }
            : item
        )
      );
    } else {
      const created: KnowledgeItem = {
        id: `know_${Date.now()}`,
        title: title.trim(),
        category,
        projectId: projectId || null,
        content: content.trim(),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      setItems((prev) => [created, ...prev]);
    }
    resetForm();
  };

  const startEdit = (item: KnowledgeItem) => {
    if (isViewer) return;
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setProjectId(item.projectId || "");
    setContent(item.content);
    setShowForm(true);
  };

  const toggleArchive = (id: string) => {
    if (isViewer) return;
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, archived: !item.archived, updatedAt: new Date().toISOString() }
          : item
      )
    );
  };

  const handleCopy = async (item: KnowledgeItem) => {
    try {
      await navigator.clipboard.writeText(`${item.title}\n\n${item.content}`);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{t.knowledge.title}</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{t.knowledge.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {showArchived ? t.knowledge.hideArchived : t.knowledge.showArchived}
          </button>

          <button
            type="button"
            disabled={isViewer}
            onClick={() => {
              if (showForm) resetForm();
              else setShowForm(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-fuchsia-600 px-4 py-2 text-sm font-medium text-white hover:from-purple-700 hover:to-fuchsia-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{t.knowledge.addItem}</span>
          </button>
        </div>
      </div>

      {showForm && !isViewer && (
        <form
          onSubmit={handleSave}
          className="mt-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.knowledge.titleLabel}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.knowledge.categoryLabel}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as KnowledgeCategory)}
                className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              >
                <option value="sop">{t.knowledge.categories.sop}</option>
                <option value="note">{t.knowledge.categories.note}</option>
                <option value="playbook">{t.knowledge.categories.playbook}</option>
                <option value="policy">{t.knowledge.categories.policy}</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.knowledge.projectLabel}
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              >
                <option value="">{t.tasks.noProject}</option>
                {projects
                  .filter((p) => p.status !== "archived")
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.knowledge.contentLabel}
              </label>
              <textarea
                rows={6}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {t.knowledge.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
            >
              {t.knowledge.save}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
          {(["all", "sop", "note", "playbook", "policy"] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {t.knowledge.categories[cat]}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.knowledge.searchPlaceholder}
            className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* Documents List */}
      <div className="mt-4 space-y-4">
        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <BookOpen className="mx-auto h-7 w-7 text-slate-400 dark:text-slate-500" />
            <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">{t.knowledge.emptyTitle}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t.knowledge.emptyDesc}</p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const linkedProject = item.projectId ? projectMap.get(item.projectId) : null;
            return (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {t.knowledge.categories[item.category]}
                      </span>
                      {linkedProject && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-blue-700 dark:text-blue-400">{linkedProject.name}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(item.updatedAt).toLocaleDateString(
                          language === "hi" ? "hi-IN" : "en-IN"
                        )}
                      </span>
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100 sm:text-lg">
                      {item.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(item)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{t.knowledge.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>{t.knowledge.copyContent}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isViewer}
                      onClick={() => startEdit(item)}
                      aria-label={t.knowledge.edit}
                      className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md border border-slate-200 bg-white px-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={isViewer}
                      onClick={() => toggleArchive(item.id)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      {item.archived ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{t.knowledge.restore}</span>
                        </>
                      ) : (
                        <>
                          <Archive className="h-3.5 w-3.5" />
                          <span>{t.knowledge.archive}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="mt-3">
                  <MarkdownRenderer content={item.content} />
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
