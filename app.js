// app.js – Neon Cyberpunk Task Manager

// Task data structure
// { id: string, title: string, desc: string, tag: string, status: 'todo'|'inprogress'|'done' }

const STORAGE_KEY = 'neonTaskManagerTasks';
let tasks = [];
let editingTaskId = null; // null when creating new task

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const openBoardBtn = document.getElementById('openBoardBtn');
  const board = document.getElementById('board');
  const modal = document.getElementById('taskModal');
  const closeModal = modal.querySelector('.close');
  const saveBtn = document.getElementById('saveTaskBtn');
  const titleInput = document.getElementById('taskTitle');
  const descInput = document.getElementById('taskDesc');
  const tagInput = document.getElementById('taskTag');
  const modalTitle = document.getElementById('modalTitle');

  // Load persisted tasks
  loadTasks();
  renderAll();

  // Board toggle with simple parallax effect (CSS handles perspective)
  openBoardBtn.addEventListener('click', () => {
    board.classList.add('visible');
    board.classList.remove('hidden');
    // optional smooth scroll to board
    board.scrollIntoView({ behavior: 'smooth' });
  });

  // Add‑card buttons – open modal for new task
  document.querySelectorAll('.add-card').forEach(btn => {
    btn.addEventListener('click', () => {
      editingTaskId = null;
      modalTitle.textContent = 'Nouvelle tâche';
      titleInput.value = '';
      descInput.value = '';
      tagInput.value = '';
      modal.classList.remove('hidden');
      // store target status on button dataset
      modal.dataset.targetStatus = btn.dataset.status;
    });
  });

  // Close modal
  closeModal.addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', e => {
    if (e.target === modal) modal.classList.add('hidden');
  });

  // Save task (create or update)
  saveBtn.addEventListener('click', () => {
    const title = titleInput.value.trim();
    const desc = descInput.value.trim();
    const tag = tagInput.value.trim();
    const status = modal.dataset.targetStatus;
    if (!title) return alert('Le titre est requis');

    if (editingTaskId) {
      // Update existing task
      const task = tasks.find(t => t.id === editingTaskId);
      if (task) {
        task.title = title;
        task.desc = desc;
        task.tag = tag;
        task.status = status; // allow moving between columns via edit
      }
    } else {
      // Create new task
      const newTask = {
        id: crypto.randomUUID(),
        title,
        desc,
        tag,
        status,
      };
      tasks.push(newTask);
    }
    persistTasks();
    renderAll();
    modal.classList.add('hidden');
  });

  // Delegated actions for edit / delete on cards
  document.querySelectorAll('.column').forEach(col => {
    col.addEventListener('click', e => {
      if (e.target.matches('.edit')) {
        const cardEl = e.target.closest('.card');
        const taskId = cardEl.dataset.id;
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        editingTaskId = taskId;
        modalTitle.textContent = 'Modifier la tâche';
        titleInput.value = task.title;
        descInput.value = task.desc;
        tagInput.value = task.tag;
        modal.dataset.targetStatus = task.status;
        modal.classList.remove('hidden');
      } else if (e.target.matches('.delete')) {
        const cardEl = e.target.closest('.card');
        const taskId = cardEl.dataset.id;
        tasks = tasks.filter(t => t.id !== taskId);
        persistTasks();
        renderAll();
      } else if (e.target.matches('.validate')) {
        const cardEl = e.target.closest('.card');
        const taskId = cardEl.dataset.id;
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        const next = getNextStatus(task.status);
        if (next !== task.status) {
          const wasNotDone = task.status !== 'done';
          task.status = next;
          persistTasks();
          renderAll();
          // Trigger completion feedback if task just reached 'done'
          if (next === 'done' && wasNotDone) {
            // find the newly rendered card element
            const newCard = document.querySelector(`#doneCards .card[data-id="${taskId}"]`);
            if (newCard) newCard.classList.add('completed');
            showToast('🎵 Tâche terminée !');
            playSuccessSound();
            launchConfetti();
          }
        }
      }
    });
  });

}); // ← end of DOMContentLoaded

// ─── Status helper ───
function getNextStatus(current) {
  if (current === 'todo') return 'inprogress';
  if (current === 'inprogress') return 'done';
  return 'done';
}

// ─── Toast notification ───
function showToast(message) {
  const toast = document.getElementById('toast');
  const msg   = document.getElementById('toastMsg');
  toast.classList.remove('hidden', 'fade-out');
  msg.textContent = message;
  // Start fade-out after 2.5s
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.add('fade-out');
    toast.addEventListener('animationend', () => toast.classList.add('hidden'), { once: true });
  }, 2500);
}

// ─── Validation sound via Web Audio API ───
function playSuccessSound() {
  try {
    const ctx  = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, i) => {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type      = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.12);
      gain.gain.setValueAtTime(0.35, ctx.currentTime + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.25);
      osc.start(ctx.currentTime + i * 0.12);
      osc.stop(ctx.currentTime  + i * 0.12 + 0.3);
    });
  } catch (err) {
    console.warn('Web Audio not available', err);
  }
}

// ─── Mini confetti burst ───
function launchConfetti() {
  const canvas = document.getElementById('confettiCanvas');
  const ctx    = canvas.getContext('2d');
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  const pieces  = Array.from({ length: 80 }, () => ({
    x:  Math.random() * canvas.width,
    y:  Math.random() * canvas.height * 0.5,
    r:  Math.random() * 6 + 3,
    dx: (Math.random() - 0.5) * 4,
    dy: Math.random() * 3 + 1,
    color: ['#00ffff','#ff00ff','#ffffff','#ffe600','#00ff88'][Math.floor(Math.random() * 5)],
    alpha: 1,
  }));
  let frame;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.fill();
      p.x += p.dx;
      p.y += p.dy;
      p.alpha -= 0.015;
    });
    ctx.globalAlpha = 1;
    if (pieces.some(p => p.alpha > 0)) {
      frame = requestAnimationFrame(draw);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  cancelAnimationFrame(frame);
  draw();
}


function loadTasks() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      tasks = JSON.parse(stored);
    } catch (e) {
      console.error('Failed to parse stored tasks', e);
      tasks = [];
    }
  }
}

function persistTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function renderAll() {
  // Clear columns
  ['todo', 'inprogress', 'done'].forEach(status => {
    const container = document.getElementById(`${status}Cards`);
    if (container) container.innerHTML = '';
  });
  // Render each task into its column
  tasks.forEach(task => {
    const card = createCardElement(task);
    const container = document.getElementById(`${task.status}Cards`);
    if (container) container.appendChild(card);
  });
}

function createCardElement(task) {
  const card = document.createElement('div');
  card.className = 'card';
  card.dataset.id = task.id;

  const titleEl = document.createElement('h3');
  titleEl.textContent = task.title;
  card.appendChild(titleEl);

  if (task.desc) {
    const descEl = document.createElement('p');
    descEl.textContent = task.desc;
    card.appendChild(descEl);
  }

  if (task.tag) {
    const tagEl = document.createElement('span');
    tagEl.className = 'tag';
    tagEl.textContent = task.tag;
    card.appendChild(tagEl);
  }

  const actions = document.createElement('div');
  actions.className = 'actions';
  const editBtn = document.createElement('button');
  editBtn.className = 'edit';
  editBtn.textContent = '✎';
  const delBtn = document.createElement('button');
  delBtn.className = 'delete';
  delBtn.textContent = '🗑';
  actions.appendChild(editBtn);
  actions.appendChild(delBtn);
  // Add validate button if not in 'done' column
  if (task.status !== 'done') {
    const validateBtn = document.createElement('button');
    validateBtn.className = 'validate';
    validateBtn.textContent = '✔';
    actions.appendChild(validateBtn);
  }
  card.appendChild(actions);

  return card;
}
