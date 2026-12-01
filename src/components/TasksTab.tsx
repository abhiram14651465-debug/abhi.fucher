import React, { useState, useMemo } from "react";
import {
  Plus,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  Archive,
  RotateCcw,
  Pencil,
  Calendar,
  AlertTriangle,
} from "lucide-react";
import {
  BusinessProject,
  BusinessTask,
  Language,
  TaskPriority,
  TaskStatus,
  UserRole,
} from "../types";
import { getT } from "../i18n/translations";

interface TasksTabProps {
  language: Language;
  role: UserRole;
  tasks: BusinessTask[];
  setTasks: React.Dispatch<React.SetStateAction<BusinessTask[]>>;
  projects: BusinessProject[];
}

export const TasksTab: React.FC<TasksTabProps> = ({
  language,
  role,
  tasks,
  setTasks,
  projects,
}) => {
  const t = getT(language);
  const isViewer = role === "viewer";

  const [statusFilter, setStatusFilter] = useState<"all" | TaskStatus>("all");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState<string>("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("normal");
  const [failureNoteTarget, setFailureNoteTarget] = useState<string | null>(null);
  const [failureReason, setFailureReason] = useState("");

  const todayISO = new Date().toISOString().slice(0, 10);

  const projectMap = useMemo(() => {
    const map = new Map<string, BusinessProject>();
    projects.forEach((p) => map.set(p.id, p));
    return map;
  }, [projects]);

  const counts = useMemo(() => {
    return {
      all: tasks.length,
      pending: tasks.filter((x) => x.status === "pending").length,
      completed: tasks.filter((x) => x.status === "completed").length,
      failed: tasks.filter((x) => x.status === "failed").length,
      archived: tasks.filter((x) => x.status === "archived").length,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((task) => {
        if (statusFilter !== "all" && task.status !== statusFilter) return false;
        if (!q) return true;
        const projName = task.projectId ? projectMap.get(task.projectId)?.name || "" : "";
        return (
          task.title.toLowerCase().includes(q) ||
          task.description.toLowerCase().includes(q) ||
          projName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [tasks, statusFilter, search, projectMap]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setProjectId("");
    setDueDate("");
    setPriority("normal");
    setEditingId(null);
    setShowForm(false);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewer || !title.trim()) return;
    const now = new Date().toISOString();

    if (editingId) {
      setTasks((prev) =>
        prev.map((task) =>
          task.id === editingId
            ? {
                ...task,
                title: title.trim(),
                description: description.trim(),
                projectId: projectId || null,
                dueDate,
                priority,
                updatedAt: now,
              }
            : task
        )
      );
    } else {
      const newTask: BusinessTask = {
        id: `task_${Date.now()}`,
        title: title.trim(),
        description: description.trim(),
        status: "pending",
        priority,
        projectId: projectId || null,
        dueDate,
        createdAt: now,
        updatedAt: now,
      };
      setTasks((prev) => [newTask, ...prev]);
    }
    resetForm();
  };

  const startEdit = (task: BusinessTask) => {
    if (isViewer) return;
    setEditingId(task.id);
    setTitle(task.title);
    setDescription(task.description);
    setProjectId(task.projectId || "");
    setDueDate(task.dueDate);
    setPriority(task.priority);
    setShowForm(true);
  };

  const updateStatus = (id: string, nextStatus: TaskStatus, reason?: string) => {
    if (isViewer) return;
    const now = new Date().toISOString();
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id
          ? {
              ...task,
              status: nextStatus,
              updatedAt: now,
              completedAt: nextStatus === "completed" ? now : task.completedAt,
              failureReason: nextStatus === "failed" ? reason || task.failureReason : task.failureReason,
            }
          : task
      )
    );
  };

  const renderStatusLabel = (status: TaskStatus) => {
    switch (status) {
      case "pending":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
            <Clock className="h-3.5 w-3.5" />
            <span>{t.tasks.statuses.pending}</span>
          </span>
        );
      case "completed":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{t.tasks.statuses.completed}</span>
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
            <XCircle className="h-3.5 w-3.5" />
            <span>{t.tasks.statuses.failed}</span>
          </span>
        );
      case "archived":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
            <Archive className="h-3.5 w-3.5" />
            <span>{t.tasks.statuses.archived}</span>
          </span>
        );
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{t.tasks.title}</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{t.tasks.subtitle}</p>
        </div>

        <button
          type="button"
          disabled={isViewer}
          onClick={() => {
            if (showForm) resetForm();
            else setShowForm(true);
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2 text-sm font-medium text-white hover:from-amber-600 hover:to-orange-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{t.tasks.addTask}</span>
        </button>
      </div>

      {/* Create / Edit Task Panel */}
      {showForm && !isViewer && (
        <form
          onSubmit={handleSaveTask}
          className="mt-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.tasks.taskTitle}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.tasks.taskDesc}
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
                {t.tasks.projectLink}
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.tasks.dueDate}
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.tasks.priority}
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                >
                  <option value="normal">{t.tasks.priorities.normal}</option>
                  <option value="high">{t.tasks.priorities.high}</option>
                  <option value="urgent">{t.tasks.priorities.urgent}</option>
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {t.tasks.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
            >
              {t.tasks.saveChanges}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Toolbar */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
          {(["all", "pending", "completed", "failed", "archived"] as const).map((statusKey) => (
            <button
              key={statusKey}
              type="button"
              onClick={() => setStatusFilter(statusKey)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === statusKey
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {t.tasks.statuses[statusKey]}{" "}
              <span className="ml-1 font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {counts[statusKey]}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.tasks.searchPlaceholder}
            className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* Task List */}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
        {filteredTasks.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{t.tasks.emptyTitle}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t.tasks.emptyDesc}</p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const linkedProject = task.projectId ? projectMap.get(task.projectId) : null;
            const isOverdue =
              task.status === "pending" && Boolean(task.dueDate) && task.dueDate < todayISO;
            const isDueToday =
              task.status === "pending" && Boolean(task.dueDate) && task.dueDate === todayISO;

            return (
              <div key={task.id} className="p-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {renderStatusLabel(task.status)}
                      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t.tasks.priorities[task.priority]}
                      </span>
                      {linkedProject && (
                        <>
                          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                            {linkedProject.name}
                          </span>
                        </>
                      )}
                      {task.dueDate && (
                        <>
                          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-mono text-xs tabular-nums ${
                              isOverdue
                                ? "font-semibold text-red-700 dark:text-red-400"
                                : isDueToday
                                ? "font-semibold text-amber-700 dark:text-amber-400"
                                : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            <Calendar className="h-3 w-3" />
                            <span>{task.dueDate}</span>
                            {isOverdue && (
                              <span className="ml-1 inline-flex items-center gap-0.5 font-sans">
                                <AlertTriangle className="h-3 w-3" />
                                {t.tasks.overdue}
                              </span>
                            )}
                            {isDueToday && (
                              <span className="ml-1 font-sans">{t.tasks.dueToday}</span>
                            )}
                          </span>
                        </>
                      )}
                    </div>

                    <h3
                      className={`mt-1.5 text-base font-medium ${
                        task.status === "completed"
                          ? "text-slate-500 line-through dark:text-slate-500"
                          : "text-slate-900 dark:text-slate-100"
                      }`}
                    >
                      {task.title}
                    </h3>

                    {task.description && (
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{task.description}</p>
                    )}

                    {task.status === "failed" && task.failureReason && (
                      <p className="mt-1.5 text-xs text-red-700 dark:text-red-400">
                        {t.tasks.statuses.failed}: {task.failureReason}
                      </p>
                    )}
                  </div>

                  {/* Action Buttons (Never hard-delete!) */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {task.status !== "completed" && task.status !== "archived" && (
                      <button
                        type="button"
                        disabled={isViewer}
                        onClick={() => updateStatus(task.id, "completed")}
                        className="min-h-[36px] rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                      >
                        {t.tasks.markCompleted}
                      </button>
                    )}

                    {task.status !== "pending" && task.status !== "archived" && (
                      <button
                        type="button"
                        disabled={isViewer}
                        onClick={() => updateStatus(task.id, "pending")}
                        className="min-h-[36px] rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        {t.tasks.markPending}
                      </button>
                    )}

                    {task.status === "pending" && (
                      <button
                        type="button"
                        disabled={isViewer}
                        onClick={() => {
                          setFailureNoteTarget(task.id);
                          setFailureReason("");
                        }}
                        className="min-h-[36px] rounded-md border border-red-200 bg-red-50/70 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/60"
                      >
                        {t.tasks.markFailed}
                      </button>
                    )}

                    {task.status !== "archived" ? (
                      <>
                        <button
                          type="button"
                          disabled={isViewer}
                          onClick={() => startEdit(task)}
                          aria-label={t.tasks.edit}
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border border-slate-200 bg-white px-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isViewer}
                          onClick={() => updateStatus(task.id, "archived")}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          <span>{t.tasks.moveArchive}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isViewer}
                        onClick={() => updateStatus(task.id, "pending")}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t.tasks.restoreTask}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline failure reason input */}
                {failureNoteTarget === task.id && !isViewer && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <input
                      type="text"
                      value={failureReason}
                      onChange={(e) => setFailureReason(e.target.value)}
                      placeholder={t.tasks.failurePrompt}
                      className="min-h-[38px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-red-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        updateStatus(task.id, "failed", failureReason.trim());
                        setFailureNoteTarget(null);
                      }}
                      className="min-h-[38px] rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                    >
                      {t.tasks.markFailed}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFailureNoteTarget(null)}
                      className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      {t.tasks.cancel}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
