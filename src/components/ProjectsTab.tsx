import React, { useState, useMemo } from "react";
import { Plus, Pencil, Archive, RotateCcw, FolderKanban } from "lucide-react";
import {
  BusinessProject,
  BusinessTask,
  KnowledgeItem,
  Language,
  ProjectStatus,
  UserRole,
} from "../types";
import { getT } from "../i18n/translations";

interface ProjectsTabProps {
  language: Language;
  role: UserRole;
  projects: BusinessProject[];
  setProjects: React.Dispatch<React.SetStateAction<BusinessProject[]>>;
  tasks: BusinessTask[];
  knowledgeItems: KnowledgeItem[];
}

export const ProjectsTab: React.FC<ProjectsTabProps> = ({
  language,
  role,
  projects,
  setProjects,
  tasks,
  knowledgeItems,
}) => {
  const t = getT(language);
  const isViewer = role === "viewer";

  const [filter, setFilter] = useState<"all" | ProjectStatus>("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [clientOrUnit, setClientOrUnit] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");

  const filteredProjects = useMemo(() => {
    return projects
      .filter((p) => (filter === "all" ? true : p.status === filter))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [projects, filter]);

  const resetForm = () => {
    setName("");
    setClientOrUnit("");
    setDescription("");
    setStatus("active");
    setEditingId(null);
    setShowForm(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewer || !name.trim()) return;
    const now = new Date().toISOString();

    if (editingId) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === editingId
            ? {
                ...p,
                name: name.trim(),
                clientOrUnit: clientOrUnit.trim(),
                description: description.trim(),
                status,
                updatedAt: now,
              }
            : p
        )
      );
    } else {
      const created: BusinessProject = {
        id: `proj_${Date.now()}`,
        name: name.trim(),
        clientOrUnit: clientOrUnit.trim(),
        description: description.trim(),
        status,
        createdAt: now,
        updatedAt: now,
      };
      setProjects((prev) => [created, ...prev]);
    }
    resetForm();
  };

  const startEdit = (proj: BusinessProject) => {
    if (isViewer) return;
    setEditingId(proj.id);
    setName(proj.name);
    setClientOrUnit(proj.clientOrUnit);
    setDescription(proj.description);
    setStatus(proj.status);
    setShowForm(true);
  };

  const updateProjectStatus = (id: string, nextStatus: ProjectStatus) => {
    if (isViewer) return;
    setProjects((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, status: nextStatus, updatedAt: new Date().toISOString() } : p
      )
    );
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{t.projects.title}</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{t.projects.subtitle}</p>
        </div>

        <button
          type="button"
          disabled={isViewer}
          onClick={() => {
            if (showForm) resetForm();
            else setShowForm(true);
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{t.projects.addProject}</span>
        </button>
      </div>

      {showForm && !isViewer && (
        <form
          onSubmit={handleSave}
          className="mt-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.projects.nameLabel}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.projects.clientLabel}
              </label>
              <input
                type="text"
                value={clientOrUnit}
                onChange={(e) => setClientOrUnit(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.projects.descLabel}
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.projects.statusLabel}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              >
                <option value="active">{t.projects.statuses.active}</option>
                <option value="on_hold">{t.projects.statuses.on_hold}</option>
                <option value="completed">{t.projects.statuses.completed}</option>
                <option value="archived">{t.projects.statuses.archived}</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {t.projects.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
            >
              {t.projects.save}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="mt-5 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit dark:bg-slate-900">
        {(["all", "active", "on_hold", "completed", "archived"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === key
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {t.projects.statuses[key]}
          </button>
        ))}
      </div>

      {/* Projects Grid */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {filteredProjects.length === 0 ? (
          <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <FolderKanban className="mx-auto h-7 w-7 text-slate-400 dark:text-slate-500" />
            <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">{t.projects.emptyTitle}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t.projects.emptyDesc}</p>
          </div>
        ) : (
          filteredProjects.map((proj) => {
            const linkedTaskCount = tasks.filter((tk) => tk.projectId === proj.id).length;
            const linkedSopCount = knowledgeItems.filter(
              (k) => !k.archived && k.projectId === proj.id
            ).length;

            return (
              <div
                key={proj.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {t.projects.statuses[proj.status]}
                      {proj.clientOrUnit ? ` · ${proj.clientOrUnit}` : ""}
                    </span>
                    <span className="font-mono tabular-nums">
                      {new Date(proj.updatedAt).toLocaleDateString(
                        language === "hi" ? "hi-IN" : "en-IN"
                      )}
                    </span>
                  </div>

                  <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-slate-100">{proj.name}</h3>
                  {proj.description && (
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {proj.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                    <span>
                      <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {linkedTaskCount}
                      </strong>{" "}
                      {t.projects.linkedTasks}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {linkedSopCount}
                      </strong>{" "}
                      {t.projects.linkedSops}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isViewer}
                      onClick={() => startEdit(proj)}
                      aria-label={t.projects.edit}
                      className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md border border-slate-200 bg-white px-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {proj.status !== "archived" ? (
                      <button
                        type="button"
                        disabled={isViewer}
                        onClick={() => updateProjectStatus(proj.id, "archived")}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        <span>{t.projects.archive}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isViewer}
                        onClick={() => updateProjectStatus(proj.id, "active")}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t.projects.restore}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
