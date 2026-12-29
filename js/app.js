/* =========================================
1. ESTADO GLOBAL & LOCALSTORAGE
   ========================================= */
const STORAGE_KEY = 'weekly_board_data_v1';
const THEME_KEY = 'weekly_board_theme';
const WALLPAPER_KEY = 'weekly_board_wallpaper';
const PANEL_ALPHA_KEY = 'weekly_board_panel_alpha';

const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
// 24h começando às 07:00 e indo até 06:00 (fechando o ciclo 07:00–07:00)
const HOURS = Array.from({ length: 24 }, (_, i) => (i + 7) % 24);
const XP_PER_LEVEL = 100;

const DEFAULT_TAGS = [
    { id: 'estudo', name: 'Estudos', emoji: '📚', color: '#7aa2f7' },
    { id: 'projeto', name: 'Projetos', emoji: '💻', color: '#e5c88b' },
    { id: 'bem-estar', name: 'Bem-estar', emoji: '🌿', color: '#9ece6a' },
    { id: 'pessoal', name: 'Pessoal', emoji: '✨', color: '#bb9af7' }
];

const THEME_PRESETS = [
    { id: 'dark', name: 'Celestial Night', colors: ['#0b1021', '#121930', '#e5c88b'] },
    { id: 'light', name: 'Celestial Cream', colors: ['#f7f3eb', '#fffcf6', '#b88e3e'] },
    { id: 'matcha', name: 'Matcha Botanical', colors: ['#eef3ea', '#f8fbf5', '#5e8458'] },
    { id: 'lavender', name: 'Lavender Dusk', colors: ['#161326', '#1d1830', '#c4a7e7'] }
];

let state = loadState();
let activeFilter = 'all';
let draggedTaskId = null;
let weekOffset = 0; // 0 = semana atual, -1 = anterior, +1 = próxima

function loadState() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            return {
                tags: Array.isArray(parsed.tags) && parsed.tags.length ? parsed.tags : [...DEFAULT_TAGS],
                tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
                backlog: Array.isArray(parsed.backlog) ? parsed.backlog : [],
                visionBoard: Array.isArray(parsed.visionBoard) ? parsed.visionBoard : [],
                xp: Number(parsed.xp) || 0
            };
        }
    } catch (err) {
        console.warn('Erro ao carregar localStorage:', err);
    }
    return {
        tags: [...DEFAULT_TAGS],
        tasks: [],
        backlog: [],
        visionBoard: [],
        xp: 0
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
1B. HELPERS DE DATA (NAVEGAÇÃO SEMANAL)
   ========================================= */
function getWeekStart(offset = 0) {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    start.setDate(start.getDate() - start.getDay() + offset * 7);
    return start;
}

function formatShortDate(date) {
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    return `${d}/${m}`;
}

function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() &&
           a.getMonth() === b.getMonth() &&
           a.getDate() === b.getDate();
}

function updateWeekLabel() {
    if (!weekRangeLabel) return;
    const start = getWeekStart(weekOffset);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    weekRangeLabel.textContent = `${formatShortDate(start)} – ${formatShortDate(end)}`;
}

/* =========================================
2. REFERÊNCIAS DO DOM
   ========================================= */
const plannerGrid = document.getElementById('plannerGrid');
const filterBar = document.getElementById('filterBar');
const progressText = document.getElementById('progressText');
const progressBar = document.getElementById('progressBar');

// Gamificação (Level & XP)
const sidebarLevelBadge = document.getElementById('sidebarLevelBadge');
const sidebarXpText = document.getElementById('sidebarXpText');
const sidebarXpBar = document.getElementById('sidebarXpBar');

const btnNewTask = document.getElementById('btnNewTask');
const btnNewTag = document.getElementById('btnNewTag');
const btnClearDone = document.getElementById('btnClearDone');

// Navegação semanal
const btnPrevWeek = document.getElementById('btnPrevWeek');
const btnNextWeek = document.getElementById('btnNextWeek');
const btnTodayWeek = document.getElementById('btnTodayWeek');
const weekRangeLabel = document.getElementById('weekRangeLabel');

const btnToggleTheme = document.getElementById('btnToggleTheme');
const themeIcon = document.getElementById('themeIcon');
const themeLabel = document.getElementById('themeLabel');

// Galeria de Temas, Wallpaper & Transparência
const btnOpenThemes = document.getElementById('btnOpenThemes');
const themesModal = document.getElementById('themesModal');
const closeThemesModalBtn = document.getElementById('closeThemesModal');
const themePresetsEl = document.getElementById('themePresets');
const wallpaperLayer = document.getElementById('wallpaperLayer');
const wallpaperUrlInput = document.getElementById('wallpaperUrlInput');
const wallpaperFileInput = document.getElementById('wallpaperFileInput');
const wallpaperOpacityInput = document.getElementById('wallpaperOpacity');
const panelOpacityInput = document.getElementById('panelOpacity');
const btnSaveWallpaper = document.getElementById('btnSaveWallpaper');
const btnClearWallpaper = document.getElementById('btnClearWallpaper');

// Navegação & Views
const navItems = document.querySelectorAll('.nav-item');
const viewHome = document.getElementById('view-home');
const viewBoard = document.getElementById('view-board');
const viewBacklog = document.getElementById('view-backlog');
const viewVision = document.getElementById('view-vision');

// Dashboard (Início)
const homeGreeting = document.getElementById('homeGreeting');
const homeDateLabel = document.getElementById('homeDateLabel');
const homeProgressText = document.getElementById('homeProgressText');
const homeProgressPercent = document.getElementById('homeProgressPercent');
const homeProgressBar = document.getElementById('homeProgressBar');
const homeBacklogCount = document.getElementById('homeBacklogCount');
const homeVisionCount = document.getElementById('homeVisionCount');
const homeTodayList = document.getElementById('homeTodayList');
const btnHomeQuickTask = document.getElementById('btnHomeQuickTask');

// Backup JSON
const btnExportJson = document.getElementById('btnExportJson');
const btnImportJson = document.getElementById('btnImportJson');
const importJsonInput = document.getElementById('importJsonInput');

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
const existingTagsList = document.getElementById('existingTagsList');

// Backlog & Modal de Backlog
const backlogList = document.getElementById('backlogList');
const btnNewBacklog = document.getElementById('btnNewBacklog');
const backlogModal = document.getElementById('backlogModal');
const backlogModalTitle = document.getElementById('backlogModalTitle');
const backlogForm = document.getElementById('backlogForm');
const backlogIdInput = document.getElementById('backlogId');
const backlogTitleInput = document.getElementById('backlogTitleInput');
const backlogTagInput = document.getElementById('backlogTagInput');
const backlogLinkInput = document.getElementById('backlogLinkInput');
const backlogDueInput = document.getElementById('backlogDueInput');
const backlogNoteInput = document.getElementById('backlogNoteInput');
const btnDeleteBacklog = document.getElementById('btnDeleteBacklog');
const closeBacklogModalBtn = document.getElementById('closeBacklogModal');
const btnCancelBacklog = document.getElementById('btnCancelBacklog');

// Vision Board & Modal
const visionGrid = document.getElementById('visionGrid');
const btnNewVision = document.getElementById('btnNewVision');
const visionModal = document.getElementById('visionModal');
const visionForm = document.getElementById('visionForm');
const visionUrlInput = document.getElementById('visionUrlInput');
const visionFileInput = document.getElementById('visionFileInput');
const visionCaptionInput = document.getElementById('visionCaptionInput');
const closeVisionModalBtn = document.getElementById('closeVisionModal');
const btnCancelVision = document.getElementById('btnCancelVision');

const toastEl = document.getElementById('toast');
let toastTimer = null;

/* =========================================
3. FEEDBACK (TOAST), PROGRESSO & GAMIFICAÇÃO
   ========================================= */
function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function addXp(amount) {
    const oldLevel = Math.floor((Number(state.xp) || 0) / XP_PER_LEVEL) + 1;
    state.xp = Math.max(0, (Number(state.xp) || 0) + amount);
    const newLevel = Math.floor(state.xp / XP_PER_LEVEL) + 1;

    renderXp();

    if (amount > 0 && newLevel > oldLevel) {
        showToast(`🎉 Level Up! Você chegou ao LVL ${String(newLevel).padStart(2, '0')}!`);
    } else if (amount > 0) {
        showToast(`+${amount} XP conquistados! ✨`);
    }
}

function renderXp() {
    const totalXp = Number(state.xp) || 0;
    const level = Math.floor(totalXp / XP_PER_LEVEL) + 1;
    const currentXp = totalXp % XP_PER_LEVEL;
    const percent = Math.round((currentXp / XP_PER_LEVEL) * 100);

    if (sidebarLevelBadge) sidebarLevelBadge.textContent = `LVL ${String(level).padStart(2, '0')}`;
    if (sidebarXpText) sidebarXpText.textContent = `${currentXp} / ${XP_PER_LEVEL} XP`;
    if (sidebarXpBar) sidebarXpBar.style.width = `${percent}%`;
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
        chip.innerHTML = `<span>${tag.emoji}</span> <span>${escapeHTML(tag.name)}</span>`;
        chip.addEventListener('click', () => {
            activeFilter = activeFilter === tag.id ? 'all' : tag.id;
            renderAll();
        });
        filterBar.appendChild(chip);
    });
}

function renderGrid() {
    plannerGrid.innerHTML = '';
    const weekStart = getWeekStart(weekOffset);
    const today = new Date();

    // Canto superior esquerdo
    const cornerCell = document.createElement('div');
    cornerCell.className = 'grid-header-cell font-mono-num';
    cornerCell.textContent = 'Hora';
    plannerGrid.appendChild(cornerCell);

    // Cabeçalho dos dias com data real e destaque de hoje
    DAYS.forEach((day, idx) => {
        const cellDate = new Date(weekStart);
        cellDate.setDate(weekStart.getDate() + idx);
        const isToday = isSameDay(cellDate, today);

        const header = document.createElement('div');
        header.className = `grid-header-cell ${isToday ? 'is-today' : ''}`;
        header.innerHTML = `
            <div>${day}</div>
            <div class="text-[10px] font-mono-num font-normal opacity-80">${formatShortDate(cellDate)}</div>
        `;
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

    updateWeekLabel();
}

function createTaskCard(task) {
    const tag = getTagById(task.tagId);
    const duration = Number(task.duration) || 1;
    const endHour = (task.hour + duration) % 24;

    const card = document.createElement('div');
    card.className = `task-card ${task.done ? 'done' : ''}`;
    card.style.setProperty('--tag-color', tag ? tag.color : 'var(--accent)');
    card.style.borderLeftColor = tag ? tag.color : 'var(--accent)';
    card.style.height = `calc(${duration * 100}% - 4px)`;
    card.draggable = true;
    card.dataset.id = task.id;
    card.title = task.note ? `${task.title}\n${task.note}` : task.title;

    const timeLabel = duration > 1 ? `${formatHour(task.hour)}–${formatHour(endHour)} (${duration}h)` : '';

    card.innerHTML = `
        <div class="flex items-start justify-between gap-1 w-full">
            <span class="font-medium break-words">${tag ? tag.emoji : '✨'} ${escapeHTML(task.title)}</span>
            <div class="flex items-center gap-1 shrink-0">
                <button type="button" class="btn-duplicate" title="Duplicar tarefa">⧉</button>
                <input type="checkbox" ${task.done ? 'checked' : ''} class="mt-0.5 cursor-pointer accent-amber-300" title="Concluir">
            </div>
        </div>
        ${timeLabel ? `<span class="text-[10px] font-mono-num mt-1" style="color: var(--text-muted);">${timeLabel}</span>` : ''}
    `;

    // Duplicar tarefa
    const dupBtn = card.querySelector('.btn-duplicate');
    dupBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const copy = {
            ...task,
            id: `task_${Date.now()}`,
            done: false
        };
        state.tasks.push(copy);
        saveState();
        renderAll();
        showToast('Tarefa duplicada! Arraste para o dia desejado.');
    });

    // Marcar/desmarcar como concluída (+XP)
    const checkbox = card.querySelector('input[type="checkbox"]');
    checkbox.addEventListener('click', (e) => {
        e.stopPropagation();
        task.done = checkbox.checked;
        const xpReward = (Number(task.duration) || 1) * 25;
        addXp(task.done ? xpReward : -xpReward);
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
    renderHome();
    renderXp();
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

function renderExistingTags() {
    if (!existingTagsList) return;
    existingTagsList.innerHTML = '';

    state.tags.forEach(tag => {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs';
        row.style.borderColor = 'var(--border-warm)';
        row.style.background = 'var(--bg-cell)';

        row.innerHTML = `
            <span class="flex items-center gap-2 truncate">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background: ${tag.color};"></span>
                <span>${tag.emoji}</span>
                <span class="truncate">${escapeHTML(tag.name)}</span>
            </span>
            <button type="button" class="btn-soft px-2 py-0.5 text-[11px] shrink-0" title="Remover etiqueta">🗑️</button>
        `;

        row.querySelector('button').addEventListener('click', () => {
            if (state.tags.length <= 1) {
                showToast('Mantenha pelo menos uma etiqueta!');
                return;
            }
            const fallbackTag = state.tags.find(t => t.id !== tag.id);
            state.tags = state.tags.filter(t => t.id !== tag.id);

            // Realoca tarefas e backlog que usavam essa etiqueta
            state.tasks.forEach(t => { if (t.tagId === tag.id) t.tagId = fallbackTag.id; });
            state.backlog.forEach(b => { if (b.tagId === tag.id) b.tagId = fallbackTag.id; });
            if (activeFilter === tag.id) activeFilter = 'all';

            saveState();
            renderExistingTags();
            renderAll();
            renderBacklog();
            showToast('Etiqueta removida!');
        });

        existingTagsList.appendChild(row);
    });
}

function openTagModal() {
    tagForm.reset();
    newTagEmoji.value = '✨';
    newTagColor.value = '#e5c88b';
    renderExistingTags();
    tagModal.classList.remove('hidden');
    tagModal.classList.add('flex');
    newTagName.focus();
}

function closeTagModal() {
    tagModal.classList.add('hidden');
    tagModal.classList.remove('flex');
}

/* =========================================
6. EVENTOS (LOUSA & ETIQUETAS)
   ========================================= */
btnNewTask.addEventListener('click', () => openTaskModal());
btnNewTag.addEventListener('click', openTagModal);

if (btnPrevWeek) {
    btnPrevWeek.addEventListener('click', () => {
        weekOffset--;
        renderGrid();
    });
}
if (btnNextWeek) {
    btnNextWeek.addEventListener('click', () => {
        weekOffset++;
        renderGrid();
    });
}
if (btnTodayWeek) {
    btnTodayWeek.addEventListener('click', () => {
        weekOffset = 0;
        renderGrid();
    });
}

btnClearDone.addEventListener('click', () => {
    const before = state.tasks.length;
    state.tasks = state.tasks.filter(t => !t.done);
    const removed = before - state.tasks.length;

    if (removed > 0) {
        saveState();
        renderAll();
        showToast(`${removed} tarefa(s) removida(s)! XP mantido.`);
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
    renderExistingTags();
    renderAll();
    tagForm.reset();
    newTagEmoji.value = '✨';
    newTagColor.value = '#e5c88b';
    showToast('Etiqueta criada!');
});

/* =========================================
6B. NAVEGAÇÃO & DASHBOARD (INÍCIO)
   ========================================= */
function switchView(target) {
    navItems.forEach(b => b.classList.toggle('active', b.dataset.view === target));

    const views = {
        home: viewHome,
        board: viewBoard,
        backlog: viewBacklog,
        vision: viewVision
    };

    Object.entries(views).forEach(([key, el]) => {
        if (!el) return;
        el.classList.toggle('hidden', key !== target);
        el.classList.toggle('flex', key === target);
    });

    if (target === 'home') renderHome();
    if (target === 'backlog') renderBacklog();
    if (target === 'vision') renderVisionBoard();
}

navItems.forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.querySelectorAll('[data-goto]').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.goto));
});

if (btnHomeQuickTask) {
    btnHomeQuickTask.addEventListener('click', () => openTaskModal(null, new Date().getDay(), new Date().getHours()));
}

function renderHome() {
    if (!viewHome) return;

    const now = new Date();
    const hour = now.getHours();
    let saudacao = 'Boa noite';
    if (hour >= 5 && hour < 12) saudacao = 'Bom dia';
    else if (hour >= 12 && hour < 18) saudacao = 'Boa tarde';

    if (homeGreeting) homeGreeting.textContent = `${saudacao}, Carolina! ✨`;
    if (homeDateLabel) {
        homeDateLabel.textContent = now.toLocaleDateString('pt-BR', {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        });
    }

    // Progresso da semana
    const total = state.tasks.length;
    const done = state.tasks.filter(t => t.done).length;
    const percent = total ? Math.round((done / total) * 100) : 0;
    if (homeProgressText) homeProgressText.textContent = `${done}/${total} concluídas`;
    if (homeProgressPercent) homeProgressPercent.textContent = `${percent}%`;
    if (homeProgressBar) homeProgressBar.style.width = `${percent}%`;

    // Contadores de Backlog e Vision Board
    const pendingBacklog = state.backlog.filter(b => !b.done).length;
    if (homeBacklogCount) homeBacklogCount.textContent = `${pendingBacklog} pendente${pendingBacklog === 1 ? '' : 's'}`;
    if (homeVisionCount) homeVisionCount.textContent = `${state.visionBoard.length} image${state.visionBoard.length === 1 ? 'm' : 'ns'}`;

    // Mini-calendário de hoje
    if (!homeTodayList) return;
    const todayIndex = now.getDay();
    const todayTasks = state.tasks
        .filter(t => t.day === todayIndex)
        .sort((a, b) => a.hour - b.hour);

    if (!todayTasks.length) {
        homeTodayList.innerHTML = `<p class="text-xs py-2" style="color: var(--text-muted);">Nenhuma tarefa agendada para hoje. Que tal planejar seu dia no Calendário?</p>`;
        return;
    }

    homeTodayList.innerHTML = '';
    todayTasks.forEach(task => {
        const tag = getTagById(task.tagId);
        const item = document.createElement('div');
        item.className = 'flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs';
        item.style.borderColor = 'var(--border-warm)';
        item.style.borderLeft = `3px solid ${tag ? tag.color : 'var(--accent)'}`;
        item.style.background = 'var(--bg-cell)';

        item.innerHTML = `
            <div class="flex items-center gap-2 min-w-0">
                <input type="checkbox" ${task.done ? 'checked' : ''} class="cursor-pointer accent-amber-300">
                <span class="font-mono-num shrink-0" style="color: var(--text-muted);">${formatHour(task.hour)}</span>
                <span class="truncate ${task.done ? 'line-through opacity-55' : ''}">${tag ? tag.emoji : '✨'} ${escapeHTML(task.title)}</span>
            </div>
            <span class="text-[10px] shrink-0" style="color: var(--text-muted);">${task.duration || 1}h</span>
        `;

        item.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
            task.done = e.target.checked;
            const xpReward = (Number(task.duration) || 1) * 25;
            addXp(task.done ? xpReward : -xpReward);
            saveState();
            renderAll();
            renderHome();
        });

        homeTodayList.appendChild(item);
    });
}

/* =========================================
6B1. BACKLOG (SEM HORÁRIO FIXO)
   ========================================= */
function renderBacklog() {
    backlogList.innerHTML = '';

    if (!state.backlog.length) {
        backlogList.innerHTML = `
            <div class="cozy-panel p-6 text-center col-span-full" style="color: var(--text-muted);">
                Nenhuma atividade no backlog ainda. Clique em <strong>+ Nova Atividade</strong> para adicionar!
            </div>
        `;
        return;
    }

    state.backlog.forEach(item => {
        const tag = getTagById(item.tagId);
        const card = document.createElement('div');
        card.className = `backlog-card ${item.done ? 'done' : ''}`;
        card.style.borderLeftColor = tag ? tag.color : 'var(--accent)';

        const safeLink = item.link && /^https?:\/\//i.test(item.link) ? item.link : '';

        card.innerHTML = `
            <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                    <span class="text-[11px]" style="color: var(--text-muted);">${tag ? `${tag.emoji} ${escapeHTML(tag.name)}` : '✨ Geral'}</span>
                    <h3 class="backlog-title font-semibold text-sm break-words mt-0.5">${escapeHTML(item.title)}</h3>
                </div>
                <input type="checkbox" ${item.done ? 'checked' : ''} class="mt-1 cursor-pointer accent-amber-300" title="Concluir">
            </div>
            ${item.due ? `<span class="text-[11px] font-mono-num" style="color: var(--accent);">📅 Prazo: ${escapeHTML(item.due)}</span>` : ''}
            ${item.note ? `<p class="text-xs break-words" style="color: var(--text-muted);">${escapeHTML(item.note)}</p>` : ''}
            <div class="flex items-center justify-between gap-2 pt-2 mt-auto border-t" style="border-color: var(--border-warm);">
                ${safeLink ? `<a href="${escapeHTML(safeLink)}" target="_blank" rel="noopener noreferrer" class="backlog-link">🔗 Abrir link</a>` : '<span></span>'}
                <button type="button" class="btn-soft text-[11px] py-1 px-2 btn-edit-backlog">Editar</button>
            </div>
        `;

        card.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
            item.done = e.target.checked;
            addXp(item.done ? 40 : -40);
            saveState();
            renderBacklog();
            renderHome();
        });

        card.querySelector('.btn-edit-backlog').addEventListener('click', () => openBacklogModal(item));
        backlogList.appendChild(card);
    });
}

function openBacklogModal(item = null) {
    backlogTagInput.innerHTML = state.tags
        .map(t => `<option value="${t.id}">${t.emoji} ${escapeHTML(t.name)}</option>`)
        .join('');

    if (item) {
        backlogModalTitle.textContent = 'Editar Atividade';
        backlogIdInput.value = item.id;
        backlogTitleInput.value = item.title;
        backlogTagInput.value = item.tagId;
        backlogLinkInput.value = item.link || '';
        backlogDueInput.value = item.due || '';
        backlogNoteInput.value = item.note || '';
        btnDeleteBacklog.classList.remove('hidden');
    } else {
        backlogModalTitle.textContent = 'Nova Atividade';
        backlogIdInput.value = '';
        backlogForm.reset();
        btnDeleteBacklog.classList.add('hidden');
    }

    backlogModal.classList.remove('hidden');
    backlogModal.classList.add('flex');
    backlogTitleInput.focus();
}

function closeBacklogModal() {
    backlogModal.classList.add('hidden');
    backlogModal.classList.remove('flex');
}

btnNewBacklog.addEventListener('click', () => openBacklogModal());
closeBacklogModalBtn.addEventListener('click', closeBacklogModal);
btnCancelBacklog.addEventListener('click', closeBacklogModal);
backlogModal.addEventListener('click', (e) => {
    if (e.target === backlogModal) closeBacklogModal();
});

backlogForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = backlogIdInput.value;
    const payload = {
        title: backlogTitleInput.value.trim(),
        tagId: backlogTagInput.value,
        link: backlogLinkInput.value.trim(),
        due: backlogDueInput.value.trim(),
        note: backlogNoteInput.value.trim()
    };
    if (!payload.title) return;

    if (id) {
        const existing = state.backlog.find(b => b.id === id);
        if (existing) Object.assign(existing, payload);
        showToast('Atividade atualizada!');
    } else {
        state.backlog.push({
            id: `backlog_${Date.now()}`,
            done: false,
            ...payload
        });
        showToast('Atividade adicionada ao backlog!');
    }

    saveState();
    renderBacklog();
    renderHome();
    closeBacklogModal();
});

btnDeleteBacklog.addEventListener('click', () => {
    const id = backlogIdInput.value;
    if (!id) return;
    state.backlog = state.backlog.filter(b => b.id !== id);
    saveState();
    renderBacklog();
    renderHome();
    closeBacklogModal();
    showToast('Atividade excluída!');
});

/* =========================================
6B2. VISION BOARD
   ========================================= */
function renderVisionBoard() {
    visionGrid.innerHTML = '';

    if (!state.visionBoard.length) {
        visionGrid.innerHTML = `
            <div class="cozy-panel p-6 text-center" style="color: var(--text-muted); column-span: all;">
                Seu Vision Board está em branco. Clique em <strong>+ Adicionar Imagem</strong> para começar!
            </div>
        `;
        return;
    }

    state.visionBoard.forEach(item => {
        const card = document.createElement('div');
        card.className = 'vision-card';
        card.innerHTML = `
            <button type="button" class="vision-delete-btn" title="Remover imagem">✕</button>
            <img src="${item.src}" alt="${escapeHTML(item.caption || 'Inspiração')}">
            ${item.caption ? `<div class="vision-caption">${escapeHTML(item.caption)}</div>` : ''}
        `;

        card.querySelector('.vision-delete-btn').addEventListener('click', () => {
            state.visionBoard = state.visionBoard.filter(v => v.id !== item.id);
            saveState();
            renderVisionBoard();
            renderHome();
            showToast('Imagem removida!');
        });

        visionGrid.appendChild(card);
    });
}

function openVisionModal() {
    visionForm.reset();
    visionModal.classList.remove('hidden');
    visionModal.classList.add('flex');
    visionUrlInput.focus();
}

function closeVisionModal() {
    visionModal.classList.add('hidden');
    visionModal.classList.remove('flex');
}

btnNewVision.addEventListener('click', openVisionModal);
closeVisionModalBtn.addEventListener('click', closeVisionModal);
btnCancelVision.addEventListener('click', closeVisionModal);
visionModal.addEventListener('click', (e) => {
    if (e.target === visionModal) closeVisionModal();
});

visionForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const url = visionUrlInput.value.trim();
    const file = visionFileInput.files[0];
    const caption = visionCaptionInput.value.trim();

    const saveItem = (src) => {
        state.visionBoard.push({
            id: `vision_${Date.now()}`,
            src,
            caption
        });
        saveState();
        renderVisionBoard();
        renderHome();
        closeVisionModal();
        showToast('Imagem adicionada ao Vision Board!');
    };

    if (file) {
        const reader = new FileReader();
        reader.onload = () => saveItem(reader.result);
        reader.readAsDataURL(file);
    } else if (url && /^https?:\/\//i.test(url)) {
        saveItem(url);
    } else {
        showToast('Informe uma URL válida ou selecione uma imagem.');
    }
});

/* =========================================
6C. TEMA CLARO / ESCURO
   ========================================= */
function applyTheme(theme) {
    const isLight = theme === 'light' || theme === 'matcha';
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
    const current = document.body.dataset.theme;
    const isLight = current === 'light' || current === 'matcha';
    const nextTheme = isLight ? 'dark' : 'light';
    localStorage.setItem(THEME_KEY, nextTheme);
    applyTheme(nextTheme);
    showToast(nextTheme === 'light' ? 'Tema claro ativado!' : 'Tema escuro ativado!');
});

/* =========================================
6D. BACKUP & RESTAURAÇÃO (JSON)
   ========================================= */
btnExportJson.addEventListener('click', () => {
    const backupData = {
        exportedAt: new Date().toISOString(),
        theme: localStorage.getItem(THEME_KEY) || 'dark',
        data: state
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `weekly-board-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    showToast('Backup JSON exportado!');
});

btnImportJson.addEventListener('click', () => {
    importJsonInput.value = '';
    importJsonInput.click();
});

importJsonInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
        try {
            const parsed = JSON.parse(reader.result);
            const imported = parsed.data || parsed;

            state = {
                tags: Array.isArray(imported.tags) && imported.tags.length ? imported.tags : [...DEFAULT_TAGS],
                tasks: Array.isArray(imported.tasks) ? imported.tasks : [],
                backlog: Array.isArray(imported.backlog) ? imported.backlog : [],
                visionBoard: Array.isArray(imported.visionBoard) ? imported.visionBoard : [],
                xp: Number(imported.xp) || 0
            };

            saveState();

            if (parsed.theme) {
                localStorage.setItem(THEME_KEY, parsed.theme);
                applyTheme(parsed.theme);
            }

            renderAll();
            renderBacklog();
            renderVisionBoard();
            showToast('Backup restaurado com sucesso!');
        } catch (err) {
            console.error(err);
            showToast('Arquivo JSON inválido!');
        }
    };
    reader.readAsText(file);
});

/* =========================================
6E. GALERIA DE TEMAS, WALLPAPER & TRANSPARÊNCIA
   ========================================= */
function renderThemePresets() {
    const current = document.body.dataset.theme || 'dark';
    themePresetsEl.innerHTML = THEME_PRESETS.map(p => `
        <button type="button" class="theme-preset-card ${current === p.id ? 'active' : ''}" data-preset="${p.id}">
            <span class="text-xs font-semibold">${p.name}</span>
            <div class="theme-swatches">
                ${p.colors.map(c => `<span class="theme-swatch" style="background: ${c};"></span>`).join('')}
            </div>
        </button>
    `).join('');

    themePresetsEl.querySelectorAll('.theme-preset-card').forEach(btn => {
        btn.addEventListener('click', () => {
            const preset = btn.dataset.preset;
            localStorage.setItem(THEME_KEY, preset);
            applyTheme(preset);
            renderThemePresets();
            showToast(`Tema ${THEME_PRESETS.find(t => t.id === preset).name} aplicado!`);
        });
    });
}

function applyWallpaper(src, opacity = 0.25) {
    if (src) {
        wallpaperLayer.style.backgroundImage = `url("${src}")`;
        wallpaperLayer.style.opacity = opacity;
    } else {
        wallpaperLayer.style.backgroundImage = '';
    }
}

function initWallpaper() {
    try {
        const saved = JSON.parse(localStorage.getItem(WALLPAPER_KEY) || 'null');
        if (saved && saved.src) {
            applyWallpaper(saved.src, saved.opacity ?? 0.25);
            wallpaperOpacityInput.value = saved.opacity ?? 0.25;
        }
    } catch {}
}

function applyPanelAlpha(alpha) {
    document.documentElement.style.setProperty('--panel-alpha', alpha);
}

function initPanelAlpha() {
    const saved = localStorage.getItem(PANEL_ALPHA_KEY);
    const alpha = saved !== null ? Number(saved) : 0.72;
    applyPanelAlpha(alpha);
    if (panelOpacityInput) panelOpacityInput.value = alpha;
}

if (panelOpacityInput) {
    panelOpacityInput.addEventListener('input', () => {
        const val = panelOpacityInput.value;
        applyPanelAlpha(val);
        localStorage.setItem(PANEL_ALPHA_KEY, val);
    });
}

btnOpenThemes.addEventListener('click', () => {
    renderThemePresets();
    themesModal.classList.remove('hidden');
    themesModal.classList.add('flex');
});

closeThemesModalBtn.addEventListener('click', () => {
    themesModal.classList.add('hidden');
    themesModal.classList.remove('flex');
});

themesModal.addEventListener('click', (e) => {
    if (e.target === themesModal) {
        themesModal.classList.add('hidden');
        themesModal.classList.remove('flex');
    }
});

wallpaperOpacityInput.addEventListener('input', () => {
    wallpaperLayer.style.opacity = wallpaperOpacityInput.value;
});

btnSaveWallpaper.addEventListener('click', () => {
    const url = wallpaperUrlInput.value.trim();
    const file = wallpaperFileInput.files[0];
    const opacity = Number(wallpaperOpacityInput.value) || 0.25;

    const persist = (src) => {
        localStorage.setItem(WALLPAPER_KEY, JSON.stringify({ src, opacity }));
        applyWallpaper(src, opacity);
        showToast('Wallpaper aplicado!');
    };

    if (file) {
        const reader = new FileReader();
        reader.onload = () => persist(reader.result);
        reader.readAsDataURL(file);
    } else if (url && /^https?:\/\//i.test(url)) {
        persist(url);
    } else {
        const saved = JSON.parse(localStorage.getItem(WALLPAPER_KEY) || 'null');
        if (saved && saved.src) persist(saved.src);
        else showToast('Informe uma URL ou escolha uma imagem.');
    }
});

btnClearWallpaper.addEventListener('click', () => {
    localStorage.removeItem(WALLPAPER_KEY);
    wallpaperUrlInput.value = '';
    wallpaperFileInput.value = '';
    applyWallpaper('', 0.25);
    showToast('Wallpaper removido!');
});

/* =========================================
7. INICIALIZAÇÃO
   ========================================= */
initTheme();
initWallpaper();
initPanelAlpha();
renderAll();
renderBacklog();
renderVisionBoard();