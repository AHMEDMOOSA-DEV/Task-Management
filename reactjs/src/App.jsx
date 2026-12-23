import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Bell, CalendarDays,
  Check, CheckCheck, CheckCircle2, ChevronDown, Circle, ClipboardList, Clock3,
  FileText, Flag, LayoutDashboard, LayoutGrid, List, ListChecks, LockKeyhole,
  LogOut, MessageCircle, MoreHorizontal, Plus, Search, Settings2, Sparkles,
  Target, Users, X,
} from "lucide-react";

const STATUSES = [
  { value: "todo", label: "Pending" },
  { value: "in_progress", label: "In progress" },
  { value: "review", label: "In review" },
  { value: "done", label: "Done" },
  { value: "skipped", label: "Skipped" },
];
const PRIORITIES = ["low", "medium", "high", "urgent"];
const API_BASE = import.meta.env.VITE_API_URL || "";
const statusLabel = (value) => STATUSES.find((status) => status.value === value)?.label || value;
const priorityLabel = (value) => value?.charAt(0).toUpperCase() + value?.slice(1);
const initials = (name = "") => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
const dateLabel = (date) => date ? new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "No due date";

async function request(path, { token, ...options } = {}) {
  const response = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data;
}

export default function App() {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem("tasky-session") || "null"); } catch { return null; }
  });
  const [authMode, setAuthMode] = useState("login");

  function signIn(data) {
    localStorage.setItem("tasky-session", JSON.stringify(data));
    setSession(data);
  }
  function signOut() {
    localStorage.removeItem("tasky-session");
    setSession(null);
  }

  useEffect(() => {
    if (!session?.token) return;
    request("/auth/me", { token: session.token })
      .then(({ user }) => setSession((current) => ({ ...current, user })))
      .catch(() => signOut());
  }, []);

  return session?.token && session?.user
    ? <Dashboard session={session} onSignOut={signOut} />
    : <AuthScreen mode={authMode} setMode={setAuthMode} onSignIn={signIn} />;
}

function AuthScreen({ mode, setMode, onSignIn }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isRegister = mode === "register";
  const [role, setRole] = useState("employee");

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    body.role = role;
    try {
      const data = await request(`/auth/${isRegister ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      onSignIn(data);
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page dark-theme">
      <div className="auth-art">
        <div className="auth-brand"><span className="brand-mark"><CheckCheck size={19} /></span> tasky</div>
        <div className="art-copy">
          <span className="eyebrow"><Sparkles size={14} /> YOUR WORK, IN GOOD ORDER</span>
          <h1>Make room<br />for great work.</h1>
          <p>One calm place for your team’s tasks, ideas, and next big things.</p>
        </div>
        <div className="art-note">
          <div className="note-icon"><Target size={18} /></div>
          <div><strong>Small steps add up.</strong><span>Keep your team moving forward.</span></div>
          <ArrowUpRight size={18} className="note-arrow" />
        </div>
        <div className="art-orb orb-one" /><div className="art-orb orb-two" />
      </div>
      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <div className="mobile-brand"><span className="brand-mark"><CheckCheck size={18} /></span> tasky</div>
          <span className="eyebrow muted-eyebrow">{isRegister ? "GET STARTED" : "WELCOME BACK"}</span>
          <h2>{isRegister ? "Create your account" : "Sign in to Tasky"}</h2>
          <p className="form-subtitle">{isRegister ? "A more thoughtful way to get things done." : "Your team and tasks are right where you left them."}</p>
          <form onSubmit={submit} className="auth-form">
            {isRegister && <>
              <label>Your name<input name="name" placeholder="e.g. Alex Morgan" autoComplete="name" required maxLength={80} /></label>
              <label className="select-label">I’m joining as
                <select value={role} onChange={(event) => setRole(event.target.value)}>
                  <option value="employee">Employee</option><option value="manager">Manager</option>
                </select>
              </label>
              {role === "manager" && <label>Manager invite code<input name="managerInviteCode" type="password" placeholder="Enter your team’s invite code" required /></label>}
            </>}
            <label>Email address<input name="email" type="email" placeholder="you@company.com" autoComplete="email" required /></label>
            <label>Password<input name="password" type="password" placeholder={isRegister ? "At least 8 characters" : "Enter your password"} autoComplete={isRegister ? "new-password" : "current-password"} minLength={isRegister ? 8 : undefined} required /></label>
            {!isRegister && <div className="secure-hint"><LockKeyhole size={13} /> Your workspace is private and secure.</div>}
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="primary-button auth-submit" disabled={busy}>{busy ? "One moment…" : isRegister ? "Create account" : "Sign in"} <ArrowRight size={16} /></button>
          </form>
          <p className="auth-switch">{isRegister ? "Already have an account?" : "New to Tasky?"} <button onClick={() => { setError(""); setMode(isRegister ? "login" : "register"); }}>{isRegister ? "Sign in" : "Create an account"}</button></p>
          <p className="auth-footnote">Made for teams that do their best work together.</p>
        </div>
      </section>
    </main>
  );
}

function Dashboard({ session, onSignOut }) {
  const { token, user } = session;
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [reports, setReports] = useState(null);
  const [view, setView] = useState("overview");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [toast, setToast] = useState("");
  const [layoutMode, setLayoutMode] = useState("list");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const isManager = user.role === "manager";

  async function refresh() {
    setError("");
    try {
      const [taskData, teamData, reportData] = await Promise.all([
        request("/tasks", { token }),
        request("/tasks/team", { token }),
        request("/tasks/reports", { token }),
      ]);
      setTasks(taskData.tasks);
      setMembers(teamData.members);
      setReports(reportData);
    } catch (caught) {
      setError(caught.message);
      if (caught.message.includes("session")) onSignOut();
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(timeout);
  }, [toast]);
  useEffect(() => {
    function onShortcut(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.querySelector(".search-box input")?.focus();
      }
      if (event.key === "Escape") {
        setNotificationsOpen(false);
        setSelectedTask(null);
        setShowTaskForm(false);
      }
    }
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  const visibleTasks = useMemo(() => tasks.filter((task) => {
    const matchesSearch = `${task.title} ${task.description} ${task.assignee?.name || ""}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || task.status === statusFilter;
    const matchesMine = view !== "my-tasks" || task.assignee?._id === user.id || task.assignee?.id === user.id;
    return matchesSearch && matchesStatus && matchesMine;
  }), [tasks, search, statusFilter, view, user.id]);

  async function saveTask(payload, taskId) {
    try {
      const data = await request(taskId ? `/tasks/${taskId}` : "/tasks", {
        token,
        method: taskId ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      if (taskId) {
        setTasks((current) => current.map((task) => task._id === taskId ? data.task : task));
        setSelectedTask(data.task);
        setToast("Your changes have been saved.");
      } else {
        setTasks((current) => [data.task, ...current]);
        setToast("Your new task is ready.");
      }
      setShowTaskForm(false);
      await refresh();
    } catch (caught) {
      setError(caught.message);
      throw caught;
    }
  }

  async function updateTask(taskId, payload, successMessage = "Task updated.") {
    try {
      const { task } = await request(`/tasks/${taskId}`, { token, method: "PATCH", body: JSON.stringify(payload) });
      setTasks((current) => current.map((item) => item._id === taskId ? task : item));
      setSelectedTask((current) => current?._id === taskId ? task : current);
      setToast(successMessage);
      const { statusCounts, priorityCounts, overdue, total } = await request("/tasks/reports", { token });
      setReports({ statusCounts, priorityCounts, overdue, total });
    } catch (caught) {
      setError(caught.message);
    }
  }

  async function addComment(taskId, text) {
    try {
      const { task } = await request(`/tasks/${taskId}/comments`, { token, method: "POST", body: JSON.stringify({ text }) });
      setTasks((current) => current.map((item) => item._id === taskId ? task : item));
      setSelectedTask(task);
    } catch (caught) {
      setError(caught.message);
    }
  }

  async function deleteTask(taskId) {
    try {
      await request(`/tasks/${taskId}`, { token, method: "DELETE" });
      setTasks((current) => current.filter((task) => task._id !== taskId));
      setSelectedTask(null);
      setToast("Task deleted.");
      await refresh();
    } catch (caught) {
      setError(caught.message);
    }
  }

  const pageTitle = view === "reports" ? "Reports & analytics" : view === "calendar" ? "Calendar" : view === "my-tasks" ? "My tasks" : "Good morning";
  const pageSubtitle = view === "reports"
    ? "A clear picture of progress, priorities, and workload."
    : view === "calendar" ? "Plan your work and keep every deadline in view."
      : view === "my-tasks" ? "Your priorities, all in one place." : "Here’s what’s happening with your team.";

  return (
    <div className="app-shell dark-theme">
      <aside className="sidebar">
        <div className="sidebar-brand"><span className="brand-mark"><CheckCheck size={18} /></span><span>tasky</span><span className="brand-dot">.</span></div>
        <div className="workspace-picker"><div className="workspace-avatar">W</div><div className="workspace-copy"><strong>Workspace</strong><span>{isManager ? "Manager space" : "Team space"}</span></div><ChevronDown size={15} /></div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={view === "overview" ? "active" : ""} onClick={() => setView("overview")}><LayoutDashboard size={17} /> Overview</button>
          <button className={view === "my-tasks" ? "active" : ""} onClick={() => setView("my-tasks")}><ListChecks size={17} /> My tasks <span className="nav-count">{tasks.filter((task) => !["done", "skipped"].includes(task.status) && (task.assignee?._id === user.id || task.assignee?.id === user.id)).length}</span></button>
          <button className={view === "calendar" ? "active" : ""} onClick={() => setView("calendar")}><CalendarDays size={17} /> Calendar</button>
          <button className={view === "reports" ? "active" : ""} onClick={() => setView("reports")}><FileText size={17} /> Reports & analytics</button>
        </nav>
        <div className="nav-caption team-caption">YOUR TEAM <button aria-label="Add task" onClick={() => setShowTaskForm(true)}><Plus size={14} /></button></div>
        <div className="team-list">
          {members.slice(0, 5).map((member, index) => <div className="team-member" key={member.id}><span className={`avatar avatar-${index % 5}`}>{initials(member.name)}</span><span>{member.name}</span><span className={`presence ${index === 0 ? "online" : ""}`} /></div>)}
          {!members.length && <span className="team-empty">Your team will show up here.</span>}
        </div>
        <div className="sidebar-bottom">
          <div className="sidebar-tip"><div className="tip-spark"><Sparkles size={15} /></div><strong>Make progress visible</strong><span>Break big tasks into smaller steps.</span><button onClick={() => setShowTaskForm(true)}>Create a task <ArrowRight size={13} /></button></div>
          <div className="profile-row"><span className="avatar profile-avatar">{initials(user.name)}</span><div className="profile-info"><strong>{user.name}</strong><span>{user.role}</span></div><button className="icon-button signout-button" title="Sign out" onClick={onSignOut}><LogOut size={16} /></button></div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{view === "my-tasks" ? "My tasks" : view === "reports" ? "Reports & analytics" : view === "calendar" ? "Calendar" : "Overview"}</strong></div>
          <div className="topbar-actions"><div className="today-label"><CalendarDays size={15} /> {new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</div><span className="topbar-divider" /><div className="notification-wrap"><button className={`icon-button notification-button ${notificationsOpen ? "active" : ""}`} aria-label="Notifications" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Bell size={17} /><i /></button>{notificationsOpen && <NotificationPanel reports={reports} tasks={tasks} onClose={() => setNotificationsOpen(false)} />}</div><span className="avatar top-avatar">{initials(user.name)}</span></div>
        </header>

        <div className="page-content">
          <section className="page-heading">
            <div><div className="eyebrow muted-eyebrow">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div><h1>{pageTitle}{view === "overview" && <span className="wave"> ✨</span>}</h1><p>{pageSubtitle}</p></div>
            {view !== "reports" && <button className="primary-button new-task-button" onClick={() => setShowTaskForm(true)}><Plus size={17} /> New task</button>}
          </section>
          {error && <div className="inline-error" role="alert"><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss"><X size={15} /></button></div>}
          {view === "reports"
            ? <Reports reports={reports} tasks={tasks} />
            : view === "calendar"
              ? <CalendarView tasks={tasks} month={calendarMonth} onMonthChange={setCalendarMonth} onStatus={updateTask} onOpen={setSelectedTask} />
            : <>
              {view === "overview" && <StatsStrip reports={reports} tasks={tasks} onOpenTasks={() => setView("my-tasks")} />}
              <section className="tasks-section">
                <div className="section-heading">
                  <div><h2>{view === "my-tasks" ? "Your tasks" : "All tasks"} <span className="task-count">{visibleTasks.length}</span></h2><p>{isManager ? "Keep the team moving, one task at a time." : "A clear view of what needs your attention."}</p></div>
                  <div className="layout-actions"><button className={`layout-button ${layoutMode === "list" ? "active" : ""}`} onClick={() => setLayoutMode("list")} aria-label="List view" title="List view"><List size={15} /></button><button className={`layout-button ${layoutMode === "board" ? "active" : ""}`} onClick={() => setLayoutMode("board")} aria-label="Board view" title="Board view"><LayoutGrid size={15} /></button><button className="view-options" onClick={() => setStatusFilter(statusFilter === "all" ? "todo" : "all")}><Settings2 size={15} /> {statusFilter === "all" ? "Filters" : "Clear filter"}</button></div>
                </div>
                <div className="task-toolbar">
                  <div className="search-box"><Search size={16} /><input placeholder="Search tasks..." value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search tasks" /><kbd>⌘ K</kbd></div>
                  <div className="filter-chips">
                    <button className={`filter-chip ${statusFilter === "all" ? "selected" : ""}`} onClick={() => setStatusFilter("all")}>All tasks</button>
                    <button className={`filter-chip ${statusFilter === "in_progress" ? "selected" : ""}`} onClick={() => setStatusFilter(statusFilter === "in_progress" ? "all" : "in_progress")}><span className="chip-dot progress-dot" /> In progress</button>
                    <button className={`filter-chip ${statusFilter === "todo" ? "selected" : ""}`} onClick={() => setStatusFilter(statusFilter === "todo" ? "all" : "todo")}><span className="chip-dot todo-dot" /> Pending</button>
                  </div>
                </div>
                {loading ? <div className="loading-state"><span className="spinner" /> Getting everything ready…</div>
                  : visibleTasks.length ? layoutMode === "board"
                    ? <TaskBoard tasks={visibleTasks} onOpen={setSelectedTask} onStatus={updateTask} />
                    : <TaskTable tasks={visibleTasks} isManager={isManager} user={user} onOpen={setSelectedTask} onStatus={updateTask} />
                    : <EmptyState onCreate={() => setShowTaskForm(true)} hasSearch={Boolean(search || statusFilter !== "all")} />}
              </section>
            </>}
          <footer className="page-footer"><span>Made for thoughtful teams.</span><span>Tasky <span className="footer-dot">•</span> Keep up the good work</span></footer>
        </div>
      </main>

      {showTaskForm && <TaskForm members={members} isManager={isManager} user={user} onClose={() => setShowTaskForm(false)} onSave={saveTask} />}
      {selectedTask && <TaskDetails task={selectedTask} members={members} canEdit={isManager} user={user} onClose={() => setSelectedTask(null)} onSave={saveTask} onUpdate={updateTask} onComment={addComment} onDelete={deleteTask} />}
      {toast && <div className="toast"><CheckCircle2 size={17} /> {toast}</div>}
    </div>
  );
}

function StatsStrip({ reports, tasks, onOpenTasks }) {
  const dueToday = tasks.filter((task) => task.dueDate && new Date(task.dueDate).toDateString() === new Date().toDateString() && !["done", "skipped"].includes(task.status)).length;
  const completed = reports?.statusCounts?.done || 0;
  const total = reports?.total || 0;
  const progress = total ? Math.round((completed / total) * 100) : 0;
  return (
    <section className="stats-grid">
      <article className="stat-card stat-card-primary"><div className="stat-top"><span className="stat-icon purple-icon"><ClipboardList size={17} /></span><span className="stat-label">Total tasks</span><button className="stat-open" onClick={onOpenTasks}><ArrowUpRight size={16} /></button></div><div className="stat-value">{reports?.total ?? "—"}</div><div className="stat-foot"><span className="stat-dot purple-dot" /> Across your workspace</div></article>
      <article className="stat-card"><div className="stat-top"><span className="stat-icon green-icon"><CheckCircle2 size={17} /></span><span className="stat-label">Completed</span></div><div className="stat-value">{completed}<span className="stat-small"> / {total}</span></div><div className="mini-progress"><span style={{ width: `${progress}%` }} /></div><div className="stat-foot"><span>{progress}%</span> of all tasks completed</div></article>
      <article className="stat-card"><div className="stat-top"><span className="stat-icon amber-icon"><Clock3 size={17} /></span><span className="stat-label">Due today</span></div><div className="stat-value">{dueToday}</div><div className="stat-foot"><span className="stat-dot amber-dot" /> {dueToday ? "Keep these on your radar" : "You’re all caught up"}</div></article>
      <article className="stat-card"><div className="stat-top"><span className="stat-icon rose-icon"><Flag size={17} /></span><span className="stat-label">Overdue</span></div><div className="stat-value">{reports?.overdue ?? "—"}</div><div className="stat-foot"><span className={`stat-dot ${reports?.overdue ? "rose-dot" : "green-dot"}`} /> {reports?.overdue ? "A little attention needed" : "Looking good"}</div></article>
    </section>
  );
}

function NotificationPanel({ reports, tasks, onClose }) {
  const overdue = tasks.filter((task) => task.dueDate && new Date(task.dueDate) < new Date() && !["done", "skipped"].includes(task.status)).slice(0, 3);
  const dueToday = tasks.filter((task) => task.dueDate && new Date(task.dueDate).toDateString() === new Date().toDateString() && !["done", "skipped"].includes(task.status)).slice(0, 3);
  const items = [
    ...overdue.map((task) => ({ id: task._id, title: task.title, copy: "This task is past its due date", tone: "rose" })),
    ...dueToday.map((task) => ({ id: `today-${task._id}`, title: task.title, copy: "Due today", tone: "amber" })),
  ].slice(0, 4);

  return <aside className="notification-panel" role="dialog" aria-label="Notifications">
    <div className="notification-heading"><div><strong>Notifications</strong><span>{items.length} updates</span></div><button className="icon-button" onClick={onClose} aria-label="Close notifications"><X size={16} /></button></div>
    {items.length ? <div className="notification-list">{items.map((item) => <div className="notification-item" key={item.id}><span className={`notification-dot ${item.tone}`} /><div><strong>{item.title}</strong><span>{item.copy}</span></div></div>)}</div>
      : <div className="notification-empty"><CheckCircle2 size={21} /><strong>You’re all caught up</strong><span>No overdue or due-today tasks.</span></div>}
  </aside>;
}

function TaskBoard({ tasks, onOpen, onStatus }) {
  return <div className="task-board">
    {STATUSES.map((status) => {
      const columnTasks = tasks.filter((task) => task.status === status.value);
      return <section className="board-column" key={status.value}>
        <div className="board-heading"><div><span className={`chip-dot board-dot board-${status.value}`} /><strong>{status.label}</strong></div><span>{columnTasks.length}</span></div>
        <div className="board-cards">
          {columnTasks.map((task) => <article className="board-card" key={task._id} onClick={() => onOpen(task)}>
            <div className="board-card-top"><span className={`priority-label priority-${task.priority}`}><PriorityIcon priority={task.priority} />{priorityLabel(task.priority)}</span><button className="row-more board-card-more" onClick={(event) => { event.stopPropagation(); onOpen(task); }} aria-label={`Open ${task.title}`}><MoreHorizontal size={16} /></button></div>
            <h3>{task.title}</h3>
            {task.description && <p>{task.description}</p>}
            <div className="board-card-footer"><div className="board-owner">{task.assignee ? <><span className="avatar tiny-avatar">{initials(task.assignee.name)}</span><span>{task.assignee.name}</span></> : <span className="unassigned">Unassigned</span>}</div>{task.dueDate && <span className={`due-date ${new Date(task.dueDate) < new Date() && task.status !== "done" ? "overdue-date" : ""}`}><CalendarDays size={12} />{dateLabel(task.dueDate)}</span>}</div>
            {task.subtasks?.length > 0 && <div className="board-subtasks"><ListChecks size={13} /><span>{task.subtasks.filter((item) => item.completed).length}/{task.subtasks.length}</span></div>}
          </article>)}
          {!columnTasks.length && <div className="board-empty">No tasks here</div>}
        </div>
      </section>;
    })}
  </div>;
}

function TaskTable({ tasks, isManager, user, onOpen, onStatus }) {
  return <div className="task-table-wrap"><table className="task-table"><thead><tr><th>TASK</th><th>ASSIGNEE</th><th>PRIORITY</th><th>DUE DATE</th><th>STATUS</th><th /></tr></thead><tbody>
    {tasks.map((task, index) => <tr key={task._id} onClick={() => onOpen(task)} className="task-row" style={{ animationDelay: `${index * 35}ms` }}>
      <td><div className="task-name-cell"><span className={`task-check ${task.status === "done" ? "checked" : ""}`} onClick={(event) => { event.stopPropagation(); onStatus(task._id, { status: task.status === "done" ? "todo" : "done" }, task.status === "done" ? "Task reopened." : "Nice work — task completed."); }} role="button" aria-label={task.status === "done" ? "Reopen task" : "Complete task"} tabIndex={0}>{task.status === "done" ? <Check size={12} /> : null}</span><div className="task-name-copy"><span className={task.status === "done" ? "completed-title" : ""}>{task.title}</span><small>{task.subtasks?.length ? <><ListChecks size={12} /> {task.subtasks.filter((item) => item.completed).length}/{task.subtasks.length} subtasks</> : task.description || "No description"}</small></div></div></td>
      <td><div className="assignee-cell">{task.assignee ? <><span className={`avatar tiny-avatar avatar-${(task.assignee.name || "").length % 5}`}>{initials(task.assignee.name)}</span><span>{task.assignee.name}</span></> : <span className="unassigned">Unassigned</span>}</div></td>
      <td><span className={`priority-label priority-${task.priority}`}><PriorityIcon priority={task.priority} />{priorityLabel(task.priority)}</span></td>
      <td><span className={`due-date ${task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "done" ? "overdue-date" : ""}`}><CalendarDays size={13} />{dateLabel(task.dueDate)}</span></td>
      <td><select className={`status-select status-${task.status}`} value={task.status} onClick={(event) => event.stopPropagation()} onChange={(event) => onStatus(task._id, { status: event.target.value })} aria-label={`Status for ${task.title}`}>{STATUSES.map((status) => <option value={status.value} key={status.value}>{status.label}</option>)}</select></td>
      <td><button className="row-more" aria-label={`Open ${task.title}`} onClick={(event) => { event.stopPropagation(); onOpen(task); }}><MoreHorizontal size={17} /></button></td>
    </tr>)}
  </tbody></table>
    {!isManager && <div className="table-note"><LockKeyhole size={13} /> Your manager manages task assignments and priorities.</div>}
  </div>;
}

function PriorityIcon({ priority }) {
  if (priority === "urgent" || priority === "high") return <ArrowUp size={13} />;
  if (priority === "low") return <ArrowDown size={13} />;
  return <span className="priority-medium-icon">—</span>;
}

function Reports({ reports, tasks }) {
  if (!reports) return <div className="loading-state"><span className="spinner" /> Gathering your report…</div>;
  const maxStatus = Math.max(1, ...Object.values(reports.statusCounts));
  const highPriority = reports.priorityCounts.urgent + reports.priorityCounts.high;
  const completed = reports.statusCounts.done || 0;
  const skipped = reports.statusCounts.skipped || 0;
  const completionRate = reports.total ? Math.round((completed / reports.total) * 100) : 0;
  const workloadByName = Object.entries(tasks.reduce((groups, task) => {
    const name = task.assignee?.name || "Unassigned";
    groups[name] = (groups[name] || 0) + 1;
    return groups;
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxWorkload = Math.max(1, ...workloadByName.map(([, count]) => count));
  return <>
    <section className="analytics-kpis">
      <article className="analytics-kpi"><span>Total work</span><strong>{reports.total}</strong><small>Tasks in your workspace</small></article>
      <article className="analytics-kpi"><span>Completion rate</span><strong>{completionRate}%</strong><div className="analytics-progress"><i style={{ width: `${completionRate}%` }} /></div><small>{completed} tasks completed</small></article>
      <article className="analytics-kpi"><span>Needs attention</span><strong>{reports.overdue}</strong><small>Overdue and still active</small></article>
      <article className="analytics-kpi"><span>Skipped</span><strong>{skipped}</strong><small>Tasks marked as skipped</small></article>
    </section>
    <section className="reports-grid">
    <article className="report-card report-wide"><div className="report-card-heading"><div><h2>Work in progress</h2><p>How tasks are moving across your workspace.</p></div><span className="report-total">{reports.total} total</span></div>
      <div className="status-bars">{STATUSES.map((status) => <div className="status-bar-row" key={status.value}><div className="bar-label"><span className={`bar-dot bar-${status.value}`} />{status.label}<strong>{reports.statusCounts[status.value]}</strong></div><div className="bar-track"><span className={`bar-fill bar-${status.value}`} style={{ width: `${reports.total ? Math.max(2, (reports.statusCounts[status.value] / maxStatus) * 100) : 0}%` }} /></div></div>)}</div>
    </article>
    <article className="report-card"><div className="report-card-heading"><div><h2>Team workload</h2><p>Tasks assigned across the team.</p></div><Users size={18} className="report-heading-icon" /></div>
      {workloadByName.length ? <div className="workload-list">{workloadByName.map(([name, count]) => <div className="workload-row" key={name}><div><span>{name}</span><strong>{count}</strong></div><div className="bar-track"><span className="workload-fill" style={{ width: `${count / maxWorkload * 100}%` }} /></div></div>)}</div> : <div className="report-empty">No tasks to compare yet.</div>}
    </article>
    <article className="report-card"><div className="report-card-heading"><div><h2>Priority overview</h2><p>Where the team’s focus is going.</p></div><Flag size={18} className="report-heading-icon" /></div>
      <div className="priority-summary"><div className="priority-summary-value">{highPriority}<span> high priority</span></div><div className="priority-pills">{PRIORITIES.map((priority) => <div className="priority-summary-row" key={priority}><span className={`priority-dot priority-dot-${priority}`} />{priorityLabel(priority)}<strong>{reports.priorityCounts[priority]}</strong></div>)}</div></div>
    </article>
    <article className="report-card report-wide"><div className="report-card-heading"><div><h2>Upcoming deadlines</h2><p>What’s on the calendar next.</p></div><CalendarDays size={18} className="report-heading-icon" /></div>
      {tasks.filter((task) => !["done", "skipped"].includes(task.status) && task.dueDate).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).slice(0, 5).length
        ? <div className="deadline-list">{tasks.filter((task) => !["done", "skipped"].includes(task.status) && task.dueDate).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).slice(0, 5).map((task) => <div className="deadline-row" key={task._id}><span className={`deadline-date ${new Date(task.dueDate) < new Date() ? "deadline-late" : ""}`}>{dateLabel(task.dueDate)}</span><span className="deadline-title">{task.title}</span><span className="deadline-owner">{task.assignee?.name || "Unassigned"}</span><span className={`tiny-status status-${task.status}`}>{statusLabel(task.status)}</span></div>)}</div>
        : <div className="report-empty">No upcoming deadlines. Enjoy the breathing room.</div>}
    </article>
    <article className="report-card report-insight"><div className="insight-icon"><Sparkles size={18} /></div><span className="eyebrow muted-eyebrow">A THOUGHTFUL REMINDER</span><h3>{reports.overdue ? "A small check-in can make a big difference." : "You’re making steady progress."}</h3><p>{reports.overdue ? `${reports.overdue} task${reports.overdue === 1 ? " is" : "s are"} past the due date. A quick team check-in could help unblock the next step.` : "Celebrate the little wins. Every completed task gets your team one step closer."}</p></article>
    </section>
  </>;
}

function CalendarView({ tasks, month, onMonthChange, onStatus, onOpen }) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstOffset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cellCount = Math.ceil((firstOffset + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: cellCount }, (_, index) => {
    const day = index - firstOffset + 1;
    return day > 0 && day <= daysInMonth ? new Date(year, monthIndex, day) : null;
  });
  const tasksForDate = (date) => tasks.filter((task) => task.dueDate && new Date(task.dueDate).toDateString() === date.toDateString());
  const todayKey = new Date().toDateString();
  const unscheduled = tasks.filter((task) => !task.dueDate && !["done", "skipped"].includes(task.status));

  return <section className="calendar-layout">
    <div className="calendar-card">
      <div className="calendar-toolbar"><div><span className="eyebrow muted-eyebrow">SCHEDULE</span><h2>{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2></div><div className="calendar-controls"><button className="calendar-nav-button" onClick={() => onMonthChange(new Date(year, monthIndex - 1, 1))} aria-label="Previous month"><ArrowLeft size={15} /></button><button className="today-button" onClick={() => onMonthChange(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Today</button><button className="calendar-nav-button" onClick={() => onMonthChange(new Date(year, monthIndex + 1, 1))} aria-label="Next month"><ArrowRight size={15} /></button></div></div>
      <div className="calendar-grid">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
        {cells.map((date, index) => {
          const dateTasks = date ? tasksForDate(date) : [];
          return <div className={`calendar-day ${date ? "" : "calendar-day-muted"} ${date?.toDateString() === todayKey ? "calendar-day-today" : ""}`} key={`${date?.toISOString() || "blank"}-${index}`}>
            {date && <><span className="calendar-day-number">{date.getDate()}</span><div className="calendar-day-tasks">
              {dateTasks.slice(0, 3).map((task) => <div className={`calendar-task status-${task.status}`} key={task._id}>
                <button className="calendar-task-title" title={task.title} onClick={() => onOpen(task)}>{task.title}</button>
                <select className={`status-select status-${task.status}`} value={task.status} onClick={(event) => event.stopPropagation()} onChange={(event) => onStatus(task._id, { status: event.target.value })} aria-label={`Status for ${task.title}`}>
                  {STATUSES.map((status) => <option value={status.value} key={status.value}>{status.label}</option>)}
                </select>
              </div>)}
              {dateTasks.length > 3 && <span className="calendar-more">+{dateTasks.length - 3} more</span>}
            </div></>}
          </div>;
        })}
      </div>
    </div>
    <aside className="calendar-unscheduled">
      <div className="calendar-side-heading"><div><span className="eyebrow muted-eyebrow">NO DUE DATE</span><h2>Unscheduled</h2></div><span className="task-count">{unscheduled.length}</span></div>
      {unscheduled.length ? <div className="unscheduled-list">{unscheduled.slice(0, 8).map((task) => <div className="unscheduled-task" key={task._id}><button onClick={() => onOpen(task)}>{task.title}</button><select className={`status-select status-${task.status}`} value={task.status} onChange={(event) => onStatus(task._id, { status: event.target.value })} aria-label={`Status for ${task.title}`}>{STATUSES.map((status) => <option value={status.value} key={status.value}>{status.label}</option>)}</select></div>)}</div>
        : <div className="calendar-no-unscheduled"><CheckCircle2 size={20} /><span>Every active task has a due date.</span></div>}
    </aside>
  </section>;
}

function EmptyState({ onCreate, hasSearch }) {
  return <div className="empty-state"><div className="empty-icon"><ClipboardList size={24} /></div><h3>{hasSearch ? "No tasks match that view" : "A fresh page, full of possibility"}</h3><p>{hasSearch ? "Try another search or clear the current filter." : "Create your first task and give a good idea its next step."}</p>{!hasSearch && <button className="primary-button" onClick={onCreate}><Plus size={16} /> Create a task</button>}</div>;
}

function TaskForm({ members, isManager, user, onClose, onSave, task }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [subtasks, setSubtasks] = useState(task?.subtasks?.map((item) => item.title) || []);
  const [attachments, setAttachments] = useState(task?.attachments?.map((item) => ({ ...item })) || []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const data = new FormData(event.currentTarget);
    const payload = {
      title: data.get("title"),
      description: data.get("description"),
      priority: data.get("priority"),
      status: data.get("status"),
      startDate: data.get("startDate") || null,
      dueDate: data.get("dueDate") || null,
      assignee: isManager ? data.get("assignee") || null : user.id,
      subtasks: subtasks.filter((title) => title.trim()).map((title, index) => ({
        title: title.trim(),
        completed: task?.subtasks?.[index]?.completed || false,
      })),
      attachments: attachments.filter((item) => item.name.trim() || item.url.trim()),
    };
    try { await onSave(payload, task?._id); }
    catch (caught) { setError(caught.message); }
    finally { setBusy(false); }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="task-form-modal" role="dialog" aria-modal="true" aria-labelledby="task-form-title">
      <div className="modal-heading"><div><span className="eyebrow muted-eyebrow">{task ? "MAKE IT JUST RIGHT" : "A NEW PIECE OF THE PUZZLE"}</span><h2 id="task-form-title">{task ? "Edit task" : "Create a task"}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button></div>
      <form className="task-form" onSubmit={submit}>
        <label>Task name<input name="title" defaultValue={task?.title} placeholder="What needs to get done?" maxLength={160} required autoFocus /></label>
        <label>Description <span className="optional-label">Optional</span><textarea name="description" rows="3" defaultValue={task?.description} placeholder="Add a little context for your team…" maxLength={4000} /></label>
        <div className="form-two-col">
          <label>Priority<select name="priority" defaultValue={task?.priority || "medium"}>{PRIORITIES.map((priority) => <option value={priority} key={priority}>{priorityLabel(priority)}</option>)}</select></label>
          <label>Status<select name="status" defaultValue={task?.status || "todo"}>{STATUSES.map((status) => <option value={status.value} key={status.value}>{status.label}</option>)}</select></label>
        </div>
        <div className="form-two-col">
          <label>Start date<input type="date" name="startDate" defaultValue={task?.startDate ? new Date(task.startDate).toISOString().slice(0, 10) : ""} /></label>
          <label>Due date<input type="date" name="dueDate" defaultValue={task?.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : ""} /></label>
        </div>
        {isManager && <label>Assign to<select name="assignee" defaultValue={task?.assignee?._id || task?.assignee?.id || ""}><option value="">Unassigned</option>{members.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.role}</option>)}</select></label>}
        <div className="subtask-editor"><div className="subtask-editor-heading"><span>Subtasks</span><span className="optional-label">Optional</span></div>{subtasks.map((title, index) => <div className="subtask-input-row" key={index}><Circle size={15} /><input value={title} onChange={(event) => setSubtasks((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder="A small next step…" /><button type="button" onClick={() => setSubtasks((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label="Remove subtask"><X size={14} /></button></div>)}<button type="button" className="add-subtask" onClick={() => setSubtasks((current) => [...current, ""])}><Plus size={14} /> Add a subtask</button></div>
        <div className="subtask-editor"><div className="subtask-editor-heading"><span>Attachments</span><span className="optional-label">Links only</span></div>{attachments.map((attachment, index) => <div className="attachment-input-row" key={index}><input value={attachment.name} onChange={(event) => setAttachments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} placeholder="Link name" aria-label="Attachment name" /><input value={attachment.url} onChange={(event) => setAttachments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, url: event.target.value } : item))} placeholder="https://…" aria-label="Attachment URL" /><button type="button" onClick={() => setAttachments((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label="Remove attachment"><X size={14} /></button></div>)}<button type="button" className="add-subtask" onClick={() => setAttachments((current) => [...current, { name: "", url: "" }])}><Plus size={14} /> Add a link</button></div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? "Saving…" : task ? "Save changes" : "Create task"} <ArrowRight size={15} /></button></div>
      </form>
    </section>
  </div>;
}

function TaskDetails({ task, members, canEdit, user, onClose, onSave, onUpdate, onComment, onDelete }) {
  const [comment, setComment] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const completed = task.subtasks?.filter((item) => item.completed).length || 0;
  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "done";
  const canManageTask = canEdit || task.assignee?._id === user.id || task.createdBy === user.id;

  async function submitComment(event) {
    event.preventDefault();
    if (!comment.trim()) return;
    await onComment(task._id, comment.trim());
    setComment("");
  }

  return <>
    <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="task-drawer" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div className="drawer-top"><span className="drawer-breadcrumb"><ClipboardList size={14} /> Workspace <span>/</span> Task</span><div className="drawer-tools">{canEdit && <button className="icon-button" title="Edit task" onClick={() => setShowEdit(true)}><Settings2 size={17} /></button>}{canEdit && <button className="icon-button delete-tool" title="Delete task" onClick={() => { if (window.confirm("Delete this task? This cannot be undone.")) onDelete(task._id); }}><MoreHorizontal size={18} /></button>}<button className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button></div></div>
        <div className="drawer-content">
          <div className="drawer-kicker"><span className={`task-check large-check ${task.status === "done" ? "checked" : ""}`} onClick={() => onUpdate(task._id, { status: task.status === "done" ? "todo" : "done" })} role="button" tabIndex={0} aria-label="Toggle completed">{task.status === "done" && <Check size={13} />}</span><span>{task.status === "done" ? "COMPLETED TASK" : "TASK DETAILS"}</span></div>
          <h2 id="detail-title">{task.title}</h2>
          <p className="drawer-description">{task.description || "No description yet. Add a few details to help everyone understand the next step."}</p>
          <div className="detail-meta"><div className="meta-row"><span className="meta-label">Status</span><select className={`status-select status-${task.status}`} value={task.status} onChange={(event) => onUpdate(task._id, { status: event.target.value })}>{STATUSES.map((status) => <option value={status.value} key={status.value}>{status.label}</option>)}</select></div><div className="meta-row"><span className="meta-label">Priority</span><span className={`priority-label priority-${task.priority}`}><PriorityIcon priority={task.priority} />{priorityLabel(task.priority)}</span></div><div className="meta-row"><span className="meta-label">Assignee</span><span className="detail-assignee">{task.assignee ? <><span className="avatar tiny-avatar">{initials(task.assignee.name)}</span>{task.assignee.name}</> : <span className="unassigned">Unassigned</span>}</span></div><div className="meta-row"><span className="meta-label">Start date</span><span className="meta-value">{dateLabel(task.startDate)}</span></div><div className="meta-row"><span className="meta-label">Due date</span><span className={`meta-value ${isOverdue ? "overdue-date" : ""}`}>{dateLabel(task.dueDate)}{isOverdue && <span className="late-tag">Overdue</span>}</span></div></div>
          {task.subtasks?.length > 0 && <section className="detail-section"><div className="detail-section-heading"><div><h3>Subtasks</h3><span>{completed} of {task.subtasks.length} completed</span></div><span className="subtask-progress">{Math.round(completed / task.subtasks.length * 100)}%</span></div><div className="detail-progress"><span style={{ width: `${completed / task.subtasks.length * 100}%` }} /></div><div className="subtask-list">{task.subtasks.map((subtask, index) => <button key={subtask._id || index} className={`subtask-row ${subtask.completed ? "subtask-done" : ""}`} onClick={() => onUpdate(task._id, { subtasks: task.subtasks.map((item, itemIndex) => ({ title: item.title, completed: itemIndex === index ? !item.completed : item.completed })) })}><span className={`subtask-check ${subtask.completed ? "checked" : ""}`}>{subtask.completed && <Check size={12} />}</span><span>{subtask.title}</span></button>)}</div></section>}
          {task.attachments?.length > 0 && <section className="detail-section"><div className="detail-section-heading"><div><h3>Attachments</h3><span>{task.attachments.length} shared link{task.attachments.length === 1 ? "" : "s"}</span></div></div><div className="attachment-list">{task.attachments.map((attachment, index) => <a key={index} href={attachment.url} target="_blank" rel="noreferrer"><FileText size={15} /><span>{attachment.name}</span><ArrowUpRight size={14} /></a>)}</div></section>}
          <section className="detail-section comments-section"><div className="detail-section-heading"><div><h3>Conversation</h3><span>{task.comments?.length || 0} comments</span></div><MessageCircle size={16} className="comment-icon" /></div><div className="comments-list">{task.comments?.length ? task.comments.map((item) => <article className="comment-item" key={item._id}><span className="avatar tiny-avatar">{initials(item.name || item.author?.name)}</span><div className="comment-content"><div><strong>{item.name || item.author?.name || "Teammate"}</strong><time>{new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</time></div><p>{item.text}</p></div></article>) : <p className="no-comments">No comments yet. Start the conversation.</p>}</div><form className="comment-form" onSubmit={submitComment}><span className="avatar tiny-avatar">{initials(user.name)}</span><input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Write a comment…" maxLength={2000} aria-label="Write a comment" /><button disabled={!comment.trim()} aria-label="Send comment"><ArrowRight size={16} /></button></form></section>
        </div>
        <div className="drawer-footer"><span><Users size={14} /> Shared with your team</span>{canManageTask && <button onClick={() => onUpdate(task._id, { status: task.status === "done" ? "todo" : "done" })}>{task.status === "done" ? <><Circle size={14} /> Reopen task</> : <><CheckCircle2 size={15} /> Mark complete</>}</button>}</div>
      </aside>
    </div>
    {showEdit && <TaskForm task={task} members={members} isManager={canEdit} user={user} onClose={() => setShowEdit(false)} onSave={async (payload, id) => { await onSave(payload, id); setShowEdit(false); }} />}
  </>;
}
