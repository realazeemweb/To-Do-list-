/**
 * TASKFLOW — script.js
 * A production-grade To-Do List Task Manager
 * Uses ES6+, Local Storage, and clean modular patterns
 */

'use strict';

/* ══════════════════════════════════════════
   STATE
   ══════════════════════════════════════════ */
let tasks = [];                   // Main task array
let currentFilter = 'all';        // active filter: 'all' | 'pending' | 'completed'
let currentSort   = 'date';       // 'date' | 'priority' | 'alpha'
let searchQuery   = '';           // live search string
let selectedPriority = 'high';    // priority for new tasks
let editingTaskId    = null;      // id of task being edited in modal
let deletingTaskId   = null;      // id of task pending deletion
let editingPriority  = 'medium';  // priority inside edit modal

/* Priority sort order (lower = higher urgency) */
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

/* ══════════════════════════════════════════
   DOM REFERENCES
   ══════════════════════════════════════════ */
const taskInput       = document.getElementById('taskInput');
const addTaskBtn      = document.getElementById('addTaskBtn');
const taskList        = document.getElementById('taskList');
const emptyState      = document.getElementById('emptyState');
const searchInput     = document.getElementById('searchInput');
const sortSelect      = document.getElementById('sortSelect');
const themeToggle     = document.getElementById('themeToggle');
const dueDateInput    = document.getElementById('dueDateInput');
const clearAllBtn     = document.getElementById('clearAllBtn');
const hamburger       = document.getElementById('hamburger');
const sidebar         = document.getElementById('sidebar');
const pageTitle       = document.getElementById('pageTitle');
const taskCountBadge  = document.getElementById('taskCountBadge');

// Stats
const statTotal     = document.getElementById('stat-total');
const statPending   = document.getElementById('stat-pending');
const statCompleted = document.getElementById('stat-completed');

// Edit Modal
const modalBackdrop  = document.getElementById('modalBackdrop');
const editTaskInput  = document.getElementById('editTaskInput');
const editDueDateInput = document.getElementById('editDueDateInput');
const modalClose     = document.getElementById('modalClose');
const modalCancel    = document.getElementById('modalCancel');
const modalSave      = document.getElementById('modalSave');

// Delete Modal
const deleteBackdrop   = document.getElementById('deleteBackdrop');
const deleteModalClose = document.getElementById('deleteModalClose');
const deleteCancelBtn  = document.getElementById('deleteCancelBtn');
const deleteConfirmBtn = document.getElementById('deleteConfirmBtn');

// Clear Modal
const clearBackdrop   = document.getElementById('clearBackdrop');
const clearModalClose = document.getElementById('clearModalClose');
const clearCancelBtn  = document.getElementById('clearCancelBtn');
const clearConfirmBtn = document.getElementById('clearConfirmBtn');

// Toast
const toast = document.getElementById('toast');

/* ══════════════════════════════════════════
   LOCAL STORAGE HELPERS
   ══════════════════════════════════════════ */

/** Load tasks from Local Storage */
function loadTasks() {
  const stored = localStorage.getItem('taskflow_tasks');
  tasks = stored ? JSON.parse(stored) : [];
}

/** Save tasks to Local Storage */
function saveTasks() {
  localStorage.setItem('taskflow_tasks', JSON.stringify(tasks));
}

/* ══════════════════════════════════════════
   TASK CRUD
   ══════════════════════════════════════════ */

/** Generate a simple unique ID */
function genId() {
  return `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Add a new task */
function addTask() {
  const text = taskInput.value.trim();
  if (!text) { showToast('Please enter a task name.'); return; }

  const newTask = {
    id:        genId(),
    title:     text,
    completed: false,
    priority:  selectedPriority,
    createdAt: new Date().toISOString(),
    dueDate:   dueDateInput.value || null,
  };

  tasks.unshift(newTask);   // Add to beginning
  saveTasks();
  renderAll();

  // Reset inputs
  taskInput.value    = '';
  dueDateInput.value = '';
  taskInput.focus();

  showToast('Task added!');
}

/** Toggle task completion */
function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  task.completed = !task.completed;
  saveTasks();
  renderAll();
  showToast(task.completed ? 'Task completed! ✓' : 'Task reopened.');
}

/** Open edit modal for a task */
function openEditModal(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  editingTaskId       = id;
  editingPriority     = task.priority;
  editTaskInput.value = task.title;
  editDueDateInput.value = task.dueDate || '';

  // Sync priority pills in modal
  document.querySelectorAll('.edit-pills .pill').forEach(pill => {
    pill.classList.toggle('active', pill.dataset.priority === task.priority);
  });

  openModal(modalBackdrop);
  setTimeout(() => editTaskInput.focus(), 200);
}

/** Save edits from modal */
function saveEdit() {
  const text = editTaskInput.value.trim();
  if (!text) { showToast('Task name cannot be empty.'); return; }

  const task = tasks.find(t => t.id === editingTaskId);
  if (!task) return;

  task.title    = text;
  task.priority = editingPriority;
  task.dueDate  = editDueDateInput.value || null;

  saveTasks();
  renderAll();
  closeModal(modalBackdrop);
  showToast('Task updated!');
}

/** Open delete confirmation */
function openDeleteConfirm(id) {
  deletingTaskId = id;
  openModal(deleteBackdrop);
}

/** Confirm and execute delete */
function confirmDelete() {
  tasks = tasks.filter(t => t.id !== deletingTaskId);
  saveTasks();
  renderAll();
  closeModal(deleteBackdrop);
  showToast('Task deleted.');
  deletingTaskId = null;
}

/** Clear all tasks */
function confirmClearAll() {
  tasks = [];
  saveTasks();
  renderAll();
  closeModal(clearBackdrop);
  showToast('All tasks cleared.');
}

/* ══════════════════════════════════════════
   FILTERING, SORTING, SEARCHING
   ══════════════════════════════════════════ */

/** Return the subset of tasks matching current filter + search */
function getFilteredTasks() {
  let filtered = [...tasks];

  // Filter by status
  if (currentFilter === 'completed') filtered = filtered.filter(t => t.completed);
  if (currentFilter === 'pending')   filtered = filtered.filter(t => !t.completed);

  // Filter by search
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    filtered = filtered.filter(t => t.title.toLowerCase().includes(q));
  }

  // Sort
  filtered.sort((a, b) => {
    if (currentSort === 'priority') {
      return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    }
    if (currentSort === 'alpha') {
      return a.title.localeCompare(b.title);
    }
    // Default: date (newest first)
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  return filtered;
}

/* ══════════════════════════════════════════
   RENDER
   ══════════════════════════════════════════ */

/** Master render — calls all sub-renders */
function renderAll() {
  renderTasks();
  renderStats();
}

/** Render the task list */
function renderTasks() {
  const filtered = getFilteredTasks();
  taskList.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.style.display = 'block';
    taskCountBadge.textContent = '0 tasks';
  } else {
    emptyState.style.display = 'none';
    taskCountBadge.textContent = `${filtered.length} task${filtered.length !== 1 ? 's' : ''}`;
    filtered.forEach(task => {
      taskList.appendChild(createTaskCard(task));
    });
  }

  // Reinitialise Lucide icons for dynamically added SVGs
  lucide.createIcons();
}

/** Build a task card DOM element */
function createTaskCard(task) {
  const card = document.createElement('div');
  card.className = `task-card${task.completed ? ' completed' : ''}`;
  card.dataset.id       = task.id;
  card.dataset.priority = task.priority;

  // Format creation date
  const created = new Date(task.createdAt);
  const createdStr = created.toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  // Due date badge
  let dueBadge = '';
  if (task.dueDate) {
    const due      = new Date(task.dueDate);
    const today    = new Date();
    today.setHours(0,0,0,0);
    const isOverdue = !task.completed && due < today;
    const dueStr   = due.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    dueBadge = `
      <span class="task-due${isOverdue ? ' overdue' : ''}">
        <i data-lucide="calendar"></i> ${isOverdue ? 'Overdue · ' : ''}${dueStr}
      </span>`;
  }

  // Priority label
  const priorityLabel = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);

  card.innerHTML = `
    <div class="task-check">
      <label>
        <input type="checkbox" ${task.completed ? 'checked' : ''} aria-label="Mark complete" />
        <div class="check-circle">
          <i data-lucide="check"></i>
        </div>
      </label>
    </div>
    <div class="task-body">
      <p class="task-title">${escapeHTML(task.title)}</p>
      <div class="task-meta-row">
        <span class="task-date"><i data-lucide="clock-3"></i> ${createdStr}</span>
        <span class="priority-dot ${task.priority}">${priorityLabel}</span>
        ${dueBadge}
      </div>
    </div>
    <div class="task-actions">
      <button class="icon-btn edit" aria-label="Edit task" title="Edit">
        <i data-lucide="pencil"></i>
      </button>
      <button class="icon-btn del" aria-label="Delete task" title="Delete">
        <i data-lucide="trash-2"></i>
      </button>
    </div>
  `;

  // Checkbox toggle
  card.querySelector('input[type="checkbox"]').addEventListener('change', () => toggleTask(task.id));

  // Edit button
  card.querySelector('.icon-btn.edit').addEventListener('click', () => openEditModal(task.id));

  // Delete button
  card.querySelector('.icon-btn.del').addEventListener('click', () => openDeleteConfirm(task.id));

  return card;
}

/** Update the sidebar stat counters */
function renderStats() {
  const total     = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  const pending   = total - completed;

  statTotal.textContent     = total;
  statPending.textContent   = pending;
  statCompleted.textContent = completed;
}

/** Set the active page title based on current filter */
function setPageTitle() {
  const titles = { all: 'All Tasks', pending: 'Pending', completed: 'Completed' };
  pageTitle.textContent = titles[currentFilter] || 'All Tasks';
}

/* ══════════════════════════════════════════
   MODAL HELPERS
   ══════════════════════════════════════════ */

function openModal(backdrop)  { backdrop.classList.add('open'); }
function closeModal(backdrop) { backdrop.classList.remove('open'); }

/* ══════════════════════════════════════════
   TOAST
   ══════════════════════════════════════════ */
let toastTimeout;

function showToast(message) {
  clearTimeout(toastTimeout);
  toast.textContent = message;
  toast.classList.add('show');
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 2500);
}

/* ══════════════════════════════════════════
   UTILITY
   ══════════════════════════════════════════ */

/** Prevent XSS by escaping HTML special characters */
function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ══════════════════════════════════════════
   EVENT LISTENERS
   ══════════════════════════════════════════ */

/* ── Add Task ──────────────────────────── */
addTaskBtn.addEventListener('click', addTask);
taskInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });

/* ── Priority Pills (Add Form) ─────────── */
document.querySelectorAll('.add-task-card .pill').forEach(pill => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.add-task-card .pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    selectedPriority = pill.dataset.priority;
  });
});

/* ── Priority Pills (Edit Modal) ───────── */
document.querySelectorAll('.edit-pills .pill').forEach(pill => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.edit-pills .pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    editingPriority = pill.dataset.priority;
  });
});

/* ── Nav Filter ─────────────────────────── */
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    item.classList.add('active');
    currentFilter = item.dataset.filter;
    setPageTitle();
    renderTasks();
    // Close sidebar on mobile after filter selection
    if (window.innerWidth <= 900) closeSidebar();
  });
});

/* ── Search ─────────────────────────────── */
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value.trim();
  renderTasks();
});

/* ── Sort ───────────────────────────────── */
sortSelect.addEventListener('change', () => {
  currentSort = sortSelect.value;
  renderTasks();
});

/* ── Theme Toggle ───────────────────────── */
themeToggle.addEventListener('change', () => {
  const theme = themeToggle.checked ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('taskflow_theme', theme);
});

/* ── Clear All Button ───────────────────── */
clearAllBtn.addEventListener('click', () => {
  if (tasks.length === 0) { showToast('No tasks to clear.'); return; }
  openModal(clearBackdrop);
});

/* ── Edit Modal Controls ────────────────── */
modalClose.addEventListener('click',  () => closeModal(modalBackdrop));
modalCancel.addEventListener('click', () => closeModal(modalBackdrop));
modalSave.addEventListener('click', saveEdit);
editTaskInput.addEventListener('keydown', e => { if (e.key === 'Enter') saveEdit(); });

/* ── Delete Modal Controls ──────────────── */
deleteModalClose.addEventListener('click',  () => closeModal(deleteBackdrop));
deleteCancelBtn.addEventListener('click',   () => closeModal(deleteBackdrop));
deleteConfirmBtn.addEventListener('click',  confirmDelete);

/* ── Clear Modal Controls ───────────────── */
clearModalClose.addEventListener('click',  () => closeModal(clearBackdrop));
clearCancelBtn.addEventListener('click',   () => closeModal(clearBackdrop));
clearConfirmBtn.addEventListener('click',  confirmClearAll);

/* ── Backdrop click to close modals ─────── */
[modalBackdrop, deleteBackdrop, clearBackdrop].forEach(backdrop => {
  backdrop.addEventListener('click', e => {
    if (e.target === backdrop) closeModal(backdrop);
  });
});

/* ── Escape key to close modals ─────────── */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    [modalBackdrop, deleteBackdrop, clearBackdrop].forEach(closeModal);
  }
});

/* ── Mobile Sidebar ─────────────────────── */
function openSidebar()  { sidebar.classList.add('open'); }
function closeSidebar() { sidebar.classList.remove('open'); }

hamburger.addEventListener('click', () => {
  sidebar.classList.contains('open') ? closeSidebar() : openSidebar();
});

// Create and append overlay element
const overlay = document.createElement('div');
overlay.className = 'sidebar-overlay';
document.body.appendChild(overlay);
overlay.addEventListener('click', closeSidebar);

/* ══════════════════════════════════════════
   INIT
   ══════════════════════════════════════════ */

function init() {
  // Restore theme preference
  const savedTheme = localStorage.getItem('taskflow_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  themeToggle.checked = savedTheme === 'dark';

  // Load tasks from Local Storage
  loadTasks();

  // Render everything
  setPageTitle();
  renderAll();

  // Initialise Lucide icons
  lucide.createIcons();
}

// Run on page load
init();