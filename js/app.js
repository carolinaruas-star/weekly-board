/* =========================================
   1. ESTADO GLOBAL & LOCALSTORAGE
   ========================================= */
const STORAGE_KEY = 'weekly_board_data_v1';

const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
// 24h começando às 07:00 e indo até 06:00 (fechando o ciclo 07:00–07:00)
const HOURS = Array.from({ length: 24 }, (_, i) => (i + 7) % 24);

const DEFAULT_TAGS = [
    { id: 'estudo', name: 'Estudos', emoji: '📚', color: '#7aa2f7' },
    { id: 'projeto', name: 'Projetos', emoji: '💻', color: '#e5c88b' },
    { id: 'bem-estar', name: 'Bem-estar', emoji: '🌿', color: '#9ece6a' },
    { id: 'pessoal', name: 'Pessoal', emoji: '✨', color: '#bb9af7' }
];

let state = loadState();
let activeFilter = 'all';
let draggedTaskId = null;

function loadState() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            return {
                tags: Array.isArray(parsed.tags) && parsed.tags.length ? parsed.tags : [...DEFAULT_TAGS],
                tasks: Array.isArray(parsed.tasks) ? parsed.tasks : []
            };
        }
    } catch (err) {
        console.warn('Erro ao carregar localStorage:', err);
    }
    return {
        tags: [...DEFAULT_TAGS],
        tasks: []
    };
}

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatHour(hour) {
    return `${String(hour).padStart(2, '0')}:00`;
}

function getTagById(tagId) {
    return state.tags.find(t => t.id === tagId) || state.tags[0];
}

/* =========================================
   2. REFERÊNCIAS DO DOM
   ========================================= */
const plannerGrid = document.getElementById('plannerGrid');
const filterBar = document.getElementById('filterBar');
const progressText = document.getElementById('progressText');
const progressBar = document.getElementById('progressBar');

const btnNewTask = document.getElementById('btnNewTask');
const btnNewTag = document.getElementById('btnNewTag');
const btnClearDone = document.getElementById('btnClearDone');

const btnToggleTheme = document.getElementById('btnToggleTheme');
const themeIcon = document.getElementById('themeIcon');
const themeLabel = document.getElementById('themeLabel');

// Modal de Tarefa
const taskModal = document.getElementById('taskModal');
const taskModalTitle = document.getElementById('taskModalTitle');
const taskForm = document.getElementById('taskForm');
const taskIdInput = document.getElementById('taskId');
const taskTitleInput = document.getElementById('taskTitleInput');
const taskTagInput = document.getElementById('taskTagInput');
const taskDayInput = document.getElementById('taskDayInput');
const taskHourInput = document.getElementById('taskHourInput');
const taskDurationInput = document.getElementById('taskDurationInput');
const taskNoteInput = document.getElementById('taskNoteInput');
const btnDeleteTask = document.getElementById('btnDeleteTask');
const closeTaskModalBtn = document.getElementById('closeTaskModal');
const btnCancelTask = document.getElementById('btnCancelTask');

// Modal de Etiqueta
const tagModal = document.getElementById('tagModal');
const tagForm = document.getElementById('tagForm');
const newTagName = document.getElementById('newTagName');
const newTagEmoji = document.getElementById('newTagEmoji');
const newTagColor = document.getElementById('newTagColor');
const closeTagModalBtn = document.getElementById('closeTagModal');

const toastEl = document.getElementById('toast');
let toastTimer = null;

/* =========================================
   3. FEEDBACK (TOAST) & PROGRESSO
   ========================================= */
function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function updateProgress() {
    const total = state.tasks.length;
    const done = state.tasks.filter(t => t.done).length;
    const percent = total ? Math.round((done / total) * 100) : 0;

    progressText.textContent = `${done}/${total}`;
    progressBar.style.width = `${percent}%`;
}

/* =========================================
   4. RENDERIZAÇÃO (FILTROS & GRADE 24H)
   ========================================= */
function renderFilters() {
    filterBar.innerHTML = '';

    const allChip = document.createElement('button');
    allChip.className = `filter-chip ${activeFilter === 'all' ? 'active' : ''}`;
    allChip.textContent = 'Todas';
    allChip.addEventListener('click', () => {
        activeFilter = 'all';
        renderAll();
    });
    filterBar.appendChild(allChip);

    state.tags.forEach(tag => {
        const chip = document.createElement('button');
        chip.className = `filter-chip ${activeFilter === tag.id ? 'active' : ''}`;
        chip.innerHTML = `<span>${tag.emoji}</span> <span>${tag.name}</span>`;
        chip.addEventListener('click', () => {
            activeFilter = activeFilter === tag.id ? 'all' : tag.id;
            renderAll();
        });
        filterBar.appendChild(chip);
    });
}

function renderGrid() {
    plannerGrid.innerHTML = '';

    // Canto superior esquerdo
    const cornerCell = document.createElement('div');
    cornerCell.className = 'grid-header-cell font-mono-num';
    cornerCell.textContent = 'Hora';
    plannerGrid.appendChild(cornerCell);

    // Cabeçalho dos dias
    DAYS.forEach(day => {
        const header = document.createElement('div');
        header.className = 'grid-header-cell';
        header.textContent = day;
        plannerGrid.appendChild(header);
    });

    // Linhas de hora (07:00 -> 06:00)
    HOURS.forEach(hour => {
        const hourCell = document.createElement('div');
        hourCell.className = 'grid-hour-cell';
        hourCell.textContent = formatHour(hour);
        plannerGrid.appendChild(hourCell);

        DAYS.forEach((_, dayIndex) => {
            const slot = document.createElement('div');
            slot.className = 'grid-slot-cell';
            slot.dataset.day = dayIndex;
            slot.dataset.hour = hour;

            // Clique em espaço vazio abre modal já preenchido com dia/hora
            slot.addEventListener('click', (e) => {
                if (e.target === slot) {
                    openTaskModal(null, dayIndex, hour);
                }
            });

            // Eventos de Drag-and-Drop
            slot.addEventListener('dragover', (e) => {
                e.preventDefault();
                slot.classList.add('drag-over');
            });

            slot.addEventListener('dragleave', () => {
                slot.classList.remove('drag-over');
            });

            slot.addEventListener('drop', (e) => {
                e.preventDefault();
                slot.classList.remove('drag-over');
                if (!draggedTaskId) return;

                const task = state.tasks.find(t => t.id === draggedTaskId);
                if (task) {
                    task.day = dayIndex;
                    task.hour = hour;
                    saveState();
                    renderAll();
                    showToast('Tarefa movida!');
                }
                draggedTaskId = null;
            });

            // Renderiza tarefas desse slot (respeitando filtro ativo)
            const slotTasks = state.tasks.filter(t => {
                const matchesSlot = t.day === dayIndex && t.hour === hour;
                const matchesFilter = activeFilter === 'all' || t.tagId === activeFilter;
                return matchesSlot && matchesFilter;
            });

            slotTasks.forEach(task => {
                slot.appendChild(createTaskCard(task));
            });

            plannerGrid.appendChild(slot);
        });
    });
}

function createTaskCard(task) {
    const tag = getTagById(task.tagId);
    const duration = Number(task.duration) || 1;
    const endHour = (task.hour + duration) % 24;

    const card = document.createElement('div');
    card.className = `task-card ${task.done ? 'done' : ''}`;
    card.style.borderLeftColor = tag ? tag.color : 'var(--accent)';
    card.style.height = `calc(${duration * 100}% - 4px)`;
    card.draggable = true;
    card.dataset.id = task.id;
    card.title = task.note ? `${task.title}\n${task.note}` : task.title;

    const timeLabel = duration > 1 ? `${formatHour(task.hour)}–${formatHour(endHour)} (${duration}h)` : '';

    card.innerHTML = `
        <div class="flex items-start justify-between gap-1 w-full">
            <span class="font-medium break-words">${tag ? tag.emoji : '✨'} ${escapeHTML(task.title)}</span>
            <input type="checkbox" ${task.done ? 'checked' : ''} class="mt-0.5 shrink-0 cursor-pointer accent-amber-300" title="Concluir">
        </div>
        ${timeLabel ? `<span class="text-[10px] font-mono-num mt-1" style="color: var(--text-muted);">${timeLabel}</span>` : ''}
    `;

    // Marcar/desmarcar como concluída
    const checkbox = card.querySelector('input[type="checkbox"]');
    checkbox.addEventListener('click', (e) => {
        e.stopPropagation();
        task.done = checkbox.checked;
        saveState();
        renderAll();
    });

    // Abrir edição ao clicar no card
    card.addEventListener('click', (e) => {
        e.stopPropagation();
        openTaskModal(task);
    });

    // Arrastar
    card.addEventListener('dragstart', () => {
        draggedTaskId = task.id;
        card.style.opacity = '0.45';
    });

    card.addEventListener('dragend', () => {
        card.style.opacity = '';
        draggedTaskId = null;
    });

    return card;
}

function escapeHTML(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function renderAll() {
    renderFilters();
    renderGrid();
    updateProgress();
}

/* =========================================
   5. MODAIS (TAREFA & ETIQUETA)
   ========================================= */
function populateSelects() {
    taskTagInput.innerHTML = state.tags
        .map(t => `<option value="${t.id}">${t.emoji} ${escapeHTML(t.name)}</option>`)
        .join('');

    taskDayInput.innerHTML = DAYS
        .map((d, idx) => `<option value="${idx}">${d}</option>`)
        .join('');

    taskHourInput.innerHTML = HOURS
        .map(h => `<option value="${h}">${formatHour(h)}</option>`)
        .join('');
}

function openTaskModal(task = null, defaultDay = 0, defaultHour = 7) {
    populateSelects();

    if (task) {
        taskModalTitle.textContent = 'Editar Tarefa';
        taskIdInput.value = task.id;
        taskTitleInput.value = task.title;
        taskTagInput.value = task.tagId;
        taskDayInput.value = task.day;
        taskHourInput.value = task.hour;
        taskDurationInput.value = task.duration || 1;
        taskNoteInput.value = task.note || '';
        btnDeleteTask.classList.remove('hidden');
    } else {
        taskModalTitle.textContent = 'Nova Tarefa';
        taskIdInput.value = '';
        taskForm.reset();
        taskDayInput.value = defaultDay;
        taskHourInput.value = defaultHour;
        taskDurationInput.value = 1;
        btnDeleteTask.classList.add('hidden');
    }

    taskModal.classList.remove('hidden');
    taskModal.classList.add('flex');
    taskTitleInput.focus();
}

function closeTaskModal() {
    taskModal.classList.add('hidden');
    taskModal.classList.remove('flex');
}

function openTagModal() {
    tagForm.reset();
    newTagEmoji.value = '✨';
    newTagColor.value = '#e5c88b';
    tagModal.classList.remove('hidden');
    tagModal.classList.add('flex');
    newTagName.focus();
}

function closeTagModal() {
    tagModal.classList.add('hidden');
    tagModal.classList.remove('flex');
}

/* =========================================
   6. EVENTOS
   ========================================= */
btnNewTask.addEventListener('click', () => openTaskModal());
btnNewTag.addEventListener('click', openTagModal);

btnClearDone.addEventListener('click', () => {
    const before = state.tasks.length;
    state.tasks = state.tasks.filter(t => !t.done);
    const removed = before - state.tasks.length;

    if (removed > 0) {
        saveState();
        renderAll();
        showToast(`${removed} tarefa(s) removida(s)!`);
    } else {
        showToast('Nenhuma tarefa concluída para limpar.');
    }
});

closeTaskModalBtn.addEventListener('click', closeTaskModal);
btnCancelTask.addEventListener('click', closeTaskModal);
taskModal.addEventListener('click', (e) => {
    if (e.target === taskModal) closeTaskModal();
});

taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = taskIdInput.value;
    const payload = {
        title: taskTitleInput.value.trim(),
        tagId: taskTagInput.value,
        day: Number(taskDayInput.value),
        hour: Number(taskHourInput.value),
        duration: Number(taskDurationInput.value) || 1,
        note: taskNoteInput.value.trim()
    };

    if (!payload.title) return;

    if (id) {
        const task = state.tasks.find(t => t.id === id);
        if (task) Object.assign(task, payload);
        showToast('Tarefa atualizada!');
    } else {
        state.tasks.push({
            id: `task_${Date.now()}`,
            done: false,
            ...payload
        });
        showToast('Tarefa adicionada!');
    }

    saveState();
    renderAll();
    closeTaskModal();
});

btnDeleteTask.addEventListener('click', () => {
    const id = taskIdInput.value;
    if (!id) return;
    state.tasks = state.tasks.filter(t => t.id !== id);
    saveState();
    renderAll();
    closeTaskModal();
    showToast('Tarefa excluída!');
});

closeTagModalBtn.addEventListener('click', closeTagModal);
tagModal.addEventListener('click', (e) => {
    if (e.target === tagModal) closeTagModal();
});

tagForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = newTagName.value.trim();
    if (!name) return;

    const id = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '-') + '_' + Date.now();
    state.tags.push({
        id,
        name,
        emoji: newTagEmoji.value.trim() || '✨',
        color: newTagColor.value || '#e5c88b'
    });

    saveState();
    renderAll();
    closeTagModal();
    showToast('Etiqueta criada!');
});

const THEME_KEY = 'weekly_board_theme';

function applyTheme(theme) {
    const isLight = theme === 'light';
    document.body.dataset.theme = theme;
    if (themeIcon && themeLabel) {
        themeIcon.textContent = isLight ? '🌙' : '☀️';
        themeLabel.textContent = isLight ? 'Tema Escuro' : 'Tema Claro';
    }
}

function initTheme() {
    const savedTheme = localStorage.getItem(THEME_KEY) || 'dark';
    applyTheme(savedTheme);
}

btnToggleTheme.addEventListener('click', () => {
    const nextTheme = document.body.dataset.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem(THEME_KEY, nextTheme);
    applyTheme(nextTheme);
    showToast(nextTheme === 'light' ? 'Tema claro ativado!' : 'Tema escuro ativado!');
});

/* =========================================
   7. INICIALIZAÇÃO
   ========================================= */
initTheme();
renderAll();