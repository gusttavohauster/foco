'use strict';

/* ============================================================
   FOCO — app.js
   Gamificação de rotina para TDAH
   Tudo em localStorage, sem dependências externas
   ============================================================ */

// ============================================================
// CONSTANTES
// ============================================================

const STORAGE_KEY = 'foco_data';

const LEVEL_NAMES = {
  1:  'Iniciante',
  2:  'Aprendiz',
  3:  'Focado',
  4:  'Determinado',
  5:  'Consistente',
  6:  'Disciplinado',
  7:  'Imparável',
  8:  'Imparável+',
  9:  'Elite',
  10: 'Lendário',
};

const PREDEFINED_TASKS = [
  // Saúde
  { id: 'saude_treinar',  name: 'Treinar',             category: 'Saúde',    xp: 40, icon: '💪' },
  { id: 'saude_agua',     name: 'Beber 3L de água',    category: 'Saúde',    xp: 20, icon: '💧' },
  { id: 'saude_dormir',   name: 'Dormir antes das 23h',category: 'Saúde',    xp: 30, icon: '😴' },
  { id: 'saude_remedio',  name: 'Tomar remédio',        category: 'Saúde',    xp: 50, icon: '💊' },
  // Trabalho
  { id: 'trab_emails',    name: 'Tarefas da VisiON',   category: 'Trabalho', xp: 20, icon: '👁️' },
  { id: 'trab_tarefa',    name: 'Tarefas da Tratto',   category: 'Trabalho', xp: 40, icon: '🎨' },
  { id: 'trab_foco',      name: 'Tarefas da Strong',   category: 'Trabalho', xp: 30, icon: '💪' },
  // Estudo
  { id: 'estudo_dir',     name: 'Estudar direito',     category: 'Estudo',   xp: 50, icon: '⚖️' },
  { id: 'estudo_ler',     name: 'Ler 20 páginas',      category: 'Estudo',   xp: 30, icon: '📖' },
  // Pessoal
  { id: 'pessoal_med',    name: 'Oração',              category: 'Pessoal',  xp: 25, icon: '🙏' },
  { id: 'pessoal_redes',  name: 'Usar pouco redes sociais', category: 'Pessoal', xp: 30, icon: '📵' },
  { id: 'pessoal_org',    name: 'Organizar quarto',    category: 'Pessoal',  xp: 20, icon: '🛏️' },
];

const ALL_BADGES = [
  { id: 'primeiro_passo',   name: 'Primeiro Passo',   desc: 'Completar 1 tarefa',              icon: '🎯' },
  { id: 'rotina_iniciada',  name: 'Rotina Iniciada',  desc: '7 dias com pelo menos 1 tarefa',  icon: '📅' },
  { id: 'sequencia_quente', name: 'Sequência Quente', desc: '7 dias de streak',                icon: '🔥' },
  { id: 'mes_perfeito',     name: 'Mês Perfeito',     desc: '30 dias de streak',               icon: '🏆' },
  { id: 'centuriao',        name: 'Centurião',        desc: '100 tarefas concluídas',          icon: '💯' },
  { id: 'xp_master',        name: 'XP Máster',        desc: 'Acumular 5000 XP',               icon: '⭐' },
];

const CONFETTI_COLORS = ['#c8f135', '#5b5be8', '#f1356a', '#ffffff', '#ffd700', '#00e5ff'];

const CAT_ORDER = ['Saúde', 'Trabalho', 'Estudo', 'Pessoal'];

// ============================================================
// ESTADO GLOBAL
// ============================================================

let S = null;          // state
let toastTimer = null;

// ============================================================
// UTILITÁRIOS DE DATA
// ============================================================

function today() {
  return new Date().toISOString().split('T')[0];
}

function getMonday(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().split('T')[0];
}

function getDayLabel(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  return ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][d.getDay()];
}

function diffDays(dateA, dateB) {
  return Math.round(
    (new Date(dateB + 'T12:00:00') - new Date(dateA + 'T12:00:00')) / 86400000
  );
}

function fmtDate(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
}

function weekRange() {
  const mon = getMonday(today());
  const sun = new Date(mon + 'T12:00:00');
  sun.setDate(sun.getDate() + 6);
  const fmt = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  return `${fmt(new Date(mon + 'T12:00:00'))} – ${fmt(sun)}`;
}

// ============================================================
// PERSISTÊNCIA
// ============================================================

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn('Erro ao carregar dados:', e);
    return null;
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(S));
  } catch (e) {
    console.warn('Erro ao salvar dados:', e);
  }
}

// ============================================================
// MISSÕES SEMANAIS
// ============================================================

function makeWeeklyMissions() {
  return [
    { id: 'wm_tasks',  name: 'Complete 20 tarefas essa semana', target: 20,  progress: 0, xpReward: 100, icon: '📋', done: false },
    { id: 'wm_streak', name: 'Mantenha streak de 5 dias',        target: 5,   progress: 0, xpReward: 150, icon: '🔥', done: false },
    { id: 'wm_health', name: 'Complete tarefas de Saúde 3×',     target: 3,   progress: 0, xpReward: 80,  icon: '💪', done: false },
    { id: 'wm_xp',     name: 'Ganhe 500 XP essa semana',         target: 500, progress: 0, xpReward: 120, icon: '⭐', done: false },
  ];
}

// ============================================================
// ESTADO INICIAL
// ============================================================

function makeDefaultState() {
  return {
    xp: 0,
    level: 1,
    streak: 0,
    maxStreak: 0,
    streakDoneToday: false,  // previne duplo incremento no mesmo dia
    lastActiveDate: today(),
    tasks: buildDailyTasks([]),
    history: [],             // { date, xpEarned, tasksCompleted, totalTasks }
    weeklyMissions: makeWeeklyMissions(),
    weekStartDate: getMonday(today()),
    badges: [],
    totalCompleted: 0,       // total histórico de tarefas concluídas
    activeDaysTotal: 0,      // total de dias com >= 1 tarefa
    xpThisWeek: 0,
  };
}

// ============================================================
// CONSTRUÇÃO DAS TAREFAS DIÁRIAS
// ============================================================

function buildDailyTasks(custom = []) {
  const predefined = PREDEFINED_TASKS.map(t => ({
    ...t,
    completed: false,
    isCustom: false,
  }));
  return [...predefined, ...custom];
}

// ============================================================
// CÁLCULOS DE XP / NÍVEL
// ============================================================

function calcLevel(xp) {
  return Math.floor(xp / 200) + 1;
}

function levelName(lvl) {
  return LEVEL_NAMES[Math.min(lvl, 10)] || 'Lendário+';
}

function xpProgress(xp, lvl) {
  const inLevel = xp % 200;
  return { inLevel, total: 200, pct: (inLevel / 200) * 100, nextAt: lvl * 200 };
}

// ============================================================
// HELPERS DE ESTADO DO DIA
// ============================================================

function dailyCompleted() {
  return S.tasks.filter(t => t.completed).length;
}

function dailyXP() {
  return S.tasks.filter(t => t.completed).reduce((s, t) => s + t.xp, 0);
}

// ============================================================
// VIRADA DE DIA — verifica streak e reseta tarefas
// ============================================================

function checkDayRollover() {
  const todayStr = today();
  const last = S.lastActiveDate;

  if (!last || last === todayStr) return; // mesmo dia, nada a fazer

  const delta = diffDays(last, todayStr);

  // Salvar histórico do dia anterior (last) antes de resetar
  const entry = {
    date: last,
    xpEarned: dailyXP(),
    tasksCompleted: dailyCompleted(),
    totalTasks: S.tasks.length,
  };
  const idx = S.history.findIndex(h => h.date === last);
  if (idx >= 0) S.history[idx] = entry; else S.history.push(entry);
  S.history = S.history.slice(-60); // manter até 60 dias

  // Atualizar contagem de dias ativos
  if (entry.tasksCompleted >= 1) {
    S.activeDaysTotal = (S.activeDaysTotal || 0) + 1;
  }

  // Avaliar streak
  if (delta === 1 && entry.tasksCompleted >= 3) {
    // streak continua — já foi incrementado quando completou 3 tarefas ontem
    // não mexer no valor, só garantir que não fica "preso"
  } else if (delta > 1 || entry.tasksCompleted < 3) {
    // pulou dia ou não bateu o mínimo ontem → zera
    S.streak = 0;
  }

  S.streakDoneToday = false;

  // Atualizar maxStreak
  if (S.streak > (S.maxStreak || 0)) S.maxStreak = S.streak;

  // Resetar tarefas do dia (mantendo customizadas)
  const custom = S.tasks.filter(t => t.isCustom).map(t => ({ ...t, completed: false }));
  S.tasks = buildDailyTasks(custom);
  S.lastActiveDate = todayStr;

  // Verificar reset semanal (segunda-feira)
  const curMonday = getMonday(todayStr);
  if (S.weekStartDate !== curMonday) {
    S.weeklyMissions = makeWeeklyMissions();
    S.weekStartDate = curMonday;
    S.xpThisWeek = 0;
  }
}

// ============================================================
// ADICIONAR XP
// ============================================================

function addXP(amount, triggerToast = true, label = '') {
  const prevLevel = S.level;
  S.xp += amount;
  S.xpThisWeek = (S.xpThisWeek || 0) + amount;
  S.level = calcLevel(S.xp);

  // Atualizar missão de XP semanal
  const mXP = S.weeklyMissions.find(m => m.id === 'wm_xp');
  if (mXP && !mXP.done) {
    mXP.progress = Math.min((mXP.progress || 0) + amount, mXP.target);
    if (mXP.progress >= mXP.target) completeMission(mXP);
  }

  if (triggerToast) {
    const msg = label || `+${amount} XP`;
    showToast(msg);
  }

  if (S.level > prevLevel) {
    setTimeout(() => showLevelUp(S.level), 600);
  }

  renderHeader();
  save(); // persiste XP imediatamente, sem depender do chamador
}

// ============================================================
// STREAK — verifica bônus por marcos
// ============================================================

function checkStreakBonus() {
  const bonuses = [
    { days: 3,  xp: 20,  label: '🔥 Streak 3 dias!' },
    { days: 7,  xp: 50,  label: '🔥 Streak 7 dias!' },
    { days: 30, xp: 200, label: '🏆 Streak 30 dias!' },
  ];
  bonuses.forEach(b => {
    if (S.streak === b.days) {
      setTimeout(() => {
        addXP(b.xp, true, `${b.label} +${b.xp} XP`);
        save();
      }, 900);
    }
  });
}

// ============================================================
// MISSÕES — completar
// ============================================================

function completeMission(m) {
  if (m.done) return;
  m.done = true;
  setTimeout(() => {
    addXP(m.xpReward, true, `🎯 Missão completa! +${m.xpReward} XP`);
    // addXP já chama save(); renderMissions e renderDashboard para UI completa
    renderMissions();
    renderDashboard();
  }, 700);
}

function updateMissionsOnTask(task) {
  // wm_tasks: +1 por qualquer tarefa
  const mT = S.weeklyMissions.find(m => m.id === 'wm_tasks');
  if (mT && !mT.done) {
    mT.progress += 1;
    if (mT.progress >= mT.target) completeMission(mT);
  }

  // wm_health: +1 por tarefa de Saúde
  if (task.category === 'Saúde') {
    const mH = S.weeklyMissions.find(m => m.id === 'wm_health');
    if (mH && !mH.done) {
      mH.progress += 1;
      if (mH.progress >= mH.target) completeMission(mH);
    }
  }
}

function syncStreakMission() {
  const mS = S.weeklyMissions.find(m => m.id === 'wm_streak');
  if (mS && !mS.done) {
    mS.progress = Math.min(S.streak, mS.target);
    if (mS.progress >= mS.target) completeMission(mS);
  }
}

// ============================================================
// CONQUISTAS (BADGES)
// ============================================================

function checkBadges() {
  const gained = [];

  function earn(id) {
    if (!S.badges.includes(id)) {
      S.badges.push(id);
      gained.push(id);
    }
  }

  if (S.totalCompleted >= 1)   earn('primeiro_passo');
  if ((S.activeDaysTotal || 0) + (dailyCompleted() >= 1 ? 1 : 0) >= 7)
                                earn('rotina_iniciada');
  if (S.streak >= 7)           earn('sequencia_quente');
  if (S.streak >= 30)          earn('mes_perfeito');
  if (S.totalCompleted >= 100) earn('centuriao');
  if (S.xp >= 5000)            earn('xp_master');

  return gained;
}

// ============================================================
// TOGGLE TAREFA
// ============================================================

const _lastTogglePerTask = {}; // debounce por tarefa individual

function toggleTask(id) {
  const now = Date.now();
  if (now - (_lastTogglePerTask[id] || 0) < 300) return; // ignora double-tap na MESMA tarefa
  _lastTogglePerTask[id] = now;
  const task = S.tasks.find(t => t.id === id);
  if (!task) return;

  if (task.completed) {
    // Desmarcar — reverte XP (missions não são revertidas)
    task.completed = false;
    S.xp = Math.max(0, S.xp - task.xp);
    S.xpThisWeek = Math.max(0, (S.xpThisWeek || 0) - task.xp);
    S.totalCompleted = Math.max(0, S.totalCompleted - 1);
    S.level = calcLevel(S.xp);

    // Reverter missão de XP semanal
    const mXP = S.weeklyMissions.find(m => m.id === 'wm_xp');
    if (mXP && !mXP.done) {
      mXP.progress = Math.max(0, (mXP.progress || 0) - task.xp);
    }

    renderHeader();
  } else {
    // Marcar como concluída
    task.completed = true;
    S.totalCompleted += 1;

    // Incrementar streak ao bater 3 tarefas no dia
    const done = dailyCompleted();
    if (done === 3 && !S.streakDoneToday) {
      S.streakDoneToday = true;
      S.streak += 1;
      if (S.streak > (S.maxStreak || 0)) S.maxStreak = S.streak;
      syncStreakMission();
      checkStreakBonus();
    }

    // Atualizar missões de tarefa
    updateMissionsOnTask(task);

    // Adicionar XP
    addXP(task.xp);

    // Verificar conquistas
    const newBadges = checkBadges();
    newBadges.forEach((badgeId, i) => {
      setTimeout(() => showBadgeModal(badgeId), 1400 + i * 900);
    });
  }

  save();

  // Animação visual no item
  const el = document.querySelector(`[data-tid="${id}"]`);
  if (el && task.completed) {
    el.classList.add('just-checked');
    setTimeout(() => el.classList.remove('just-checked'), 400);
  }

  renderTasks();
  renderDashboard();
}

// ============================================================
// TAREFA CUSTOMIZADA
// ============================================================

function addCustomTask() {
  const nameEl = document.getElementById('custom-name');
  const xpEl   = document.getElementById('custom-xp');
  const name = nameEl.value.trim();
  if (!name) { nameEl.focus(); return; }

  S.tasks.push({
    id: 'custom_' + Date.now(),
    name,
    category: 'Pessoal',
    xp: parseInt(xpEl.value),
    icon: '⭐',
    completed: false,
    isCustom: true,
  });

  save();
  nameEl.value = '';
  hideAddForm();
  renderTasks();
}

function deleteCustomTask(id) {
  S.tasks = S.tasks.filter(t => t.id !== id);
  save();
  renderTasks();
}

function showAddForm() {
  document.getElementById('add-form').classList.remove('hidden');
  document.getElementById('btn-add').classList.add('hidden');
  document.getElementById('custom-name').focus();
}

function hideAddForm() {
  document.getElementById('add-form').classList.add('hidden');
  document.getElementById('btn-add').classList.remove('hidden');
}

// ============================================================
// RENDER — HEADER
// ============================================================

function renderHeader() {
  const lvl = S.level;
  const { inLevel, pct, nextAt } = xpProgress(S.xp, lvl);

  document.getElementById('xp-fill').style.width = pct + '%';
  document.getElementById('xp-cur').textContent  = S.xp + ' XP';
  document.getElementById('xp-nxt').textContent  = '/ ' + nextAt + ' XP';
  document.getElementById('lvl-badge').textContent = 'Nv.' + lvl;
  document.getElementById('lvl-name').textContent  = levelName(lvl);

  const sc = document.getElementById('streak-val');
  sc.textContent = S.streak;
  sc.className = S.streak === 0 ? 'streak-zero' : '';
}

// ============================================================
// RENDER — TAB HOJE
// ============================================================

function renderTasks() {
  const container = document.getElementById('tasks-container');

  // Sumário
  const done  = dailyCompleted();
  const total = S.tasks.length;
  const xpDay = dailyXP();
  const pct   = total > 0 ? Math.round((done / total) * 100) : 0;

  document.getElementById('sum-done').textContent  = done;
  document.getElementById('sum-total').textContent = total;
  document.getElementById('sum-xp').textContent    = xpDay;
  document.getElementById('day-pct-fill').style.width = pct + '%';
  document.getElementById('day-pct-lbl').textContent = `${pct}% concluído`;

  // Agrupar por categoria
  const cats = {};
  S.tasks.forEach(t => {
    if (!cats[t.category]) cats[t.category] = [];
    cats[t.category].push(t);
  });

  const orderedCats = [
    ...CAT_ORDER.filter(c => cats[c]),
    ...Object.keys(cats).filter(c => !CAT_ORDER.includes(c)),
  ];

  container.innerHTML = '';

  orderedCats.forEach(cat => {
    const tasks = cats[cat];
    const sec = document.createElement('div');
    sec.className = 'cat-section';

    const title = document.createElement('div');
    title.className = 'cat-title';
    title.textContent = cat;
    sec.appendChild(title);

    tasks.forEach(task => {
      const item = document.createElement('div');
      item.className = [
        'task-item',
        task.completed ? 'completed' : '',
        task.isCustom  ? 'custom'    : '',
      ].join(' ').trim();
      item.dataset.tid = task.id;
      item.onclick = () => toggleTask(task.id);

      item.innerHTML = `
        <div class="task-check">${task.completed ? '✓' : ''}</div>
        <div class="task-info">
          <div class="task-name">${esc(task.name)}</div>
          <div class="task-cat-icon">${task.icon || ''}</div>
        </div>
        <div class="task-xp">${task.completed ? '✓' : '+'+ task.xp +' XP'}</div>
        ${task.isCustom ? `
          <button class="btn-task-del" onclick="event.stopPropagation();deleteCustomTask('${task.id}')">×</button>
        ` : ''}
      `;
      sec.appendChild(item);
    });

    container.appendChild(sec);
  });
}

// ============================================================
// RENDER — TAB MISSÕES
// ============================================================

function renderMissions() {
  const c = document.getElementById('missions-container');
  c.innerHTML = '';

  S.weeklyMissions.forEach(m => {
    const pct = Math.min((m.progress / m.target) * 100, 100);
    const card = document.createElement('div');
    card.className = 'mission-card' + (m.done ? ' done' : '');
    card.innerHTML = `
      <div class="mission-head">
        <span class="mission-ico">${m.icon}</span>
        <div class="mission-info">
          <div class="mission-name">${m.name}</div>
          <div class="mission-reward">+${m.xpReward} XP de recompensa</div>
        </div>
        ${m.done ? '<span class="mission-done-tag">✓ Feito</span>' : ''}
      </div>
      <div class="mission-prog-bar">
        <div class="mission-prog-fill" style="width:${pct}%"></div>
      </div>
      <div class="mission-prog-txt mono">${m.progress} / ${m.target}</div>
    `;
    c.appendChild(card);
  });
}

// ============================================================
// RENDER — TAB DASHBOARD
// ============================================================

function renderDashboard() {
  // Stats
  document.getElementById('stat-tasks').textContent  = S.totalCompleted || 0;
  document.getElementById('stat-xp').textContent     = S.xp || 0;
  document.getElementById('stat-streak').textContent = S.maxStreak || 0;

  // Taxa semanal: % de dias na semana com >= 3 tarefas
  const last7 = getLast7();
  const daysWithMin = last7.filter(d => d.tasksCompleted >= 3).length;
  const rate = Math.round((daysWithMin / 7) * 100);
  document.getElementById('stat-rate').textContent = rate + '%';

  renderChart(last7);
  renderBadges();
}

function getLast7() {
  const todayStr = today();
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayStr + 'T12:00:00');
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().split('T')[0];

    if (ds === todayStr) {
      result.push({ date: ds, xpEarned: dailyXP(), tasksCompleted: dailyCompleted(), isToday: true });
    } else {
      const hist = S.history.find(h => h.date === ds);
      result.push(hist
        ? { ...hist, isToday: false }
        : { date: ds, xpEarned: 0, tasksCompleted: 0, isToday: false }
      );
    }
  }
  return result;
}

function renderChart(data) {
  const svg    = document.getElementById('xp-chart');
  const labWrap = document.getElementById('chart-labels');
  const W = svg.clientWidth || 320;
  const H = 120;
  const pad = { t: 8, b: 8, l: 8, r: 8 };
  const chartW = W - pad.l - pad.r;
  const chartH = H - pad.t - pad.b;
  const maxXP  = Math.max(...data.map(d => d.xpEarned), 1);
  const gap    = chartW / 7;
  const barW   = Math.max(gap * 0.55, 6);

  svg.innerHTML = '';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  data.forEach((d, i) => {
    const rawH = (d.xpEarned / maxXP) * chartH;
    const barH = d.xpEarned > 0 ? Math.max(rawH, 5) : 2;
    const x    = pad.l + i * gap + (gap - barW) / 2;
    const y    = pad.t + chartH - barH;
    const fill = d.isToday ? '#c8f135' : (d.xpEarned > 0 ? '#5b5be8' : '#2a2a2a');

    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', x.toFixed(1));
    rect.setAttribute('y', y.toFixed(1));
    rect.setAttribute('width',  barW.toFixed(1));
    rect.setAttribute('height', barH.toFixed(1));
    rect.setAttribute('rx', '4');
    rect.setAttribute('ry', '4');
    rect.setAttribute('fill', fill);
    svg.appendChild(rect);

    // Label de valor
    if (d.xpEarned > 0) {
      const txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      txt.setAttribute('x', (x + barW / 2).toFixed(1));
      txt.setAttribute('y', (y - 3).toFixed(1));
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('font-family', 'Space Mono, monospace');
      txt.setAttribute('font-size', '8');
      txt.setAttribute('fill', d.isToday ? '#c8f135' : '#666');
      txt.textContent = d.xpEarned;
      svg.appendChild(txt);
    }
  });

  // Labels de dia
  labWrap.innerHTML = '';
  data.forEach(d => {
    const lbl = document.createElement('span');
    lbl.className = 'chart-lbl' + (d.isToday ? ' today' : '');
    lbl.textContent = getDayLabel(d.date);
    labWrap.appendChild(lbl);
  });
}

function renderBadges() {
  const grid = document.getElementById('badges-grid');
  grid.innerHTML = '';
  ALL_BADGES.forEach(b => {
    const unlocked = S.badges.includes(b.id);
    const item = document.createElement('div');
    item.className = 'badge-item ' + (unlocked ? 'unlocked' : 'locked');
    item.title = b.desc;
    item.innerHTML = `
      <div class="badge-ico-wrap">${b.icon}</div>
      <span class="badge-name">${b.name}</span>
    `;
    grid.appendChild(item);
  });
}

// ============================================================
// NAVEGAÇÃO
// ============================================================

function switchTab(name) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
  document.getElementById('tab-' + name).classList.add('active');
  document.querySelector(`[data-tab="${name}"]`).classList.add('active');
  document.getElementById('app-main').scrollTop = 0;
  if (name === 'dashboard') renderDashboard();
  if (name === 'missoes')   renderMissions();
}

// ============================================================
// ANIMAÇÕES — Toast
// ============================================================

function showToast(msg) {
  const el = document.getElementById('xp-toast');
  const header = document.getElementById('app-header');
  el.style.top = (header.offsetHeight + 12) + 'px';
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ============================================================
// ANIMAÇÕES — Level Up
// ============================================================

function showLevelUp(lvl) {
  document.getElementById('lu-level').textContent = 'Nível ' + lvl;
  document.getElementById('lu-name').textContent  = levelName(lvl);
  document.getElementById('overlay-lu').classList.add('show');
  launchConfetti();
}

function closeLevelUp() {
  document.getElementById('overlay-lu').classList.remove('show');
  clearConfetti();
}

// ============================================================
// ANIMAÇÕES — Badge Modal
// ============================================================

function showBadgeModal(id) {
  const badge = ALL_BADGES.find(b => b.id === id);
  if (!badge) return;
  document.getElementById('bm-icon').textContent = badge.icon;
  document.getElementById('bm-name').textContent = badge.name;
  document.getElementById('bm-desc').textContent = badge.desc;
  document.getElementById('overlay-badge').classList.add('show');
}

function closeBadgeModal() {
  document.getElementById('overlay-badge').classList.remove('show');
}

// ============================================================
// ANIMAÇÕES — Confetti CSS puro
// ============================================================

function launchConfetti() {
  const wrap = document.getElementById('confetti-wrap');
  wrap.innerHTML = '';
  for (let i = 0; i < 70; i++) {
    const p = document.createElement('div');
    p.className = 'confetti-p';
    const size    = 6 + Math.random() * 9;
    const dur     = 1.6 + Math.random() * 2.2;
    const delay   = Math.random() * 0.9;
    const color   = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
    const isCirc  = Math.random() > 0.5;
    p.style.cssText = `
      left: ${Math.random() * 100}%;
      width: ${size}px;
      height: ${size}px;
      background: ${color};
      border-radius: ${isCirc ? '50%' : '2px'};
      animation-duration: ${dur}s;
      animation-delay: ${delay}s;
      transform: rotate(${Math.random() * 360}deg);
    `;
    wrap.appendChild(p);
  }
  setTimeout(clearConfetti, 4500);
}

function clearConfetti() {
  document.getElementById('confetti-wrap').innerHTML = '';
}

// ============================================================
// UTILITÁRIO — escape HTML
// ============================================================

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================
// LAYOUT DINÂMICO — ajusta margin-top conforme header real
// ============================================================

function fitLayout() {
  const h = document.getElementById('app-header').offsetHeight;
  document.getElementById('app-main').style.marginTop = h + 'px';
  document.getElementById('xp-toast').style.top = (h + 12) + 'px';
}

// ============================================================
// TIMER — verifica virada de dia a cada minuto
// ============================================================

function scheduleRolloverCheck() {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const msUntilMidnight = tomorrow - now + 2000; // +2s de margem
  setTimeout(() => {
    checkDayRollover();
    save();
    renderTasks();
    renderMissions();
    renderHeader();
    scheduleRolloverCheck();
  }, msUntilMidnight);
}

// ============================================================
// INICIALIZAÇÃO
// ============================================================

function init() {
  // Carregar ou criar estado
  const saved = load();
  if (saved) {
    S = saved;
    // Garantir campos adicionados em versões futuras
    if (S.maxStreak        === undefined) S.maxStreak        = S.streak || 0;
    if (S.totalCompleted   === undefined) S.totalCompleted   = 0;
    if (S.activeDaysTotal  === undefined) S.activeDaysTotal  = 0;
    if (S.xpThisWeek       === undefined) S.xpThisWeek       = 0;
    if (S.streakDoneToday  === undefined) S.streakDoneToday  = false;
    if (!S.weekStartDate)                 S.weekStartDate    = getMonday(today());
    if (!S.weeklyMissions)                S.weeklyMissions   = makeWeeklyMissions();
  } else {
    S = makeDefaultState();
  }

  // Verificar virada de dia
  checkDayRollover();

  // Sincronizar nível com XP (garante consistência)
  S.level = calcLevel(S.xp);

  save();

  // Atualizar data exibida
  document.getElementById('today-label').textContent = fmtDate(today());
  document.getElementById('missions-week').textContent = weekRange();

  // Renderizar tudo
  renderHeader();
  renderTasks();
  renderMissions();

  // Ajustar layout
  fitLayout();
  window.addEventListener('resize', fitLayout);

  // Registrar Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then(() => console.log('FOCO: SW registrado'))
      .catch(e => console.log('FOCO: SW não registrado —', e.message));
  }

  // Agendar verificação de virada de dia
  scheduleRolloverCheck();

  console.log('🎯 FOCO iniciado — nível', S.level, '| XP', S.xp, '| streak', S.streak);
}

document.addEventListener('DOMContentLoaded', init);
