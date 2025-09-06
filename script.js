class TruthOrDareGame {
  constructor() {
    // Экраны
    this.screens = {
      welcome: document.getElementById('welcome-screen'),
      gameMode: document.getElementById('game-mode-screen'),
      difficulty: document.getElementById('difficulty-screen'),
      players: document.getElementById('players-screen'),
      names: document.getElementById('names-screen'),
      game: document.getElementById('game-screen'),
    };

    // Модалки
    this.modals = {
      rules: document.getElementById('rules-modal'),
      gameOver: document.getElementById('game-over-modal'),
    };

    // Ключ для localStorage
    this.STORAGE_KEY = 'tod-state-v1';

    // Состояние
    this.state = {
      gameMode: 'couples',
      difficulty: 'easy',
      playerCount: 2,
      playerNames: [],
      currentPlayer: 1,
      round: 1,
      lastType: null, // 'truth' | 'dare'
      perPlayer: { completed: [], notCompleted: [] }, // ← счётчики
    };

    // Данные
    this.challenges = {}; // { mode: { difficulty: { truth:[], dare:[] } } }

    // Кэш UI
    this.$ = (id) => document.getElementById(id);
    this.challengeTextEl = this.$('challenge-text');
    this.challengeTypeEl = this.$('challenge-type-text');
    this.challengeDisplay = this.$('challenge-display');

    // Инициализация
    this.setupEventListeners();
    this.loadChallenges().then(() => {
      this.loadState();
      this.applyStateToUI();
      this.showScreen('welcome-screen');
    });
  }

  /* =========================
     LocalStorage
  ========================== */
  saveState() {
    const snapshot = {
      gameMode: this.state.gameMode,
      difficulty: this.state.difficulty,
      playerCount: this.state.playerCount,
      playerNames: this.state.playerNames,
      currentPlayer: this.state.currentPlayer,
      round: this.state.round,
      lastType: this.state.lastType,
      perPlayer: this.state.perPlayer,
    };
    try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(snapshot)); }
    catch (e) { console.warn('Failed to save state', e); }
  }

  loadState() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (s && typeof s === 'object') {
        this.state.gameMode = s.gameMode ?? this.state.gameMode;
        this.state.difficulty = s.difficulty ?? this.state.difficulty;
        this.state.playerCount = Number.isInteger(s.playerCount) ? s.playerCount : this.state.playerCount;
        this.state.playerNames = Array.isArray(s.playerNames) ? s.playerNames : this.state.playerNames;
        this.state.currentPlayer = Number.isInteger(s.currentPlayer) ? s.currentPlayer : this.state.currentPlayer;
        this.state.round = Number.isInteger(s.round) ? s.round : this.state.round;
        this.state.lastType = s.lastType ?? this.state.lastType;
        if (s.perPlayer && s.perPlayer.completed && s.perPlayer.notCompleted) {
          this.state.perPlayer = s.perPlayer;
        }
      }
      this.ensureCountersSized();
    } catch (e) { console.warn('Failed to load state', e); }
  }

  clearState() { try { localStorage.removeItem(this.STORAGE_KEY); } catch {} }

  resetAll() {
    this.clearState();
    this.state.gameMode = 'couples';
    this.state.difficulty = 'easy';
    this.state.playerCount = 2;
    this.state.playerNames = [];
    this.state.currentPlayer = 1;
    this.state.round = 1;
    this.state.lastType = null;
    this.state.perPlayer = { completed: [], notCompleted: [] };
    this.applyStateToUI();
    this.hideChallenge();
    this.closeModal('gameOver');
    this.showScreen('welcome-screen');
  }

  /* =========================
     Экран/модалки
  ========================== */
  showScreen(id) {
    Object.values(this.screens).forEach((el) => el.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  }
  showModal(key) { this.modals[key].style.display = 'block'; }
  closeModal(key) { this.modals[key].style.display = 'none'; }

  /* =========================
     Данные заданий
  ========================== */
  async loadChallenges() {
    const files = [
      ['couples', 'assets/challenges-couples.json'],
      ['friends', 'assets/challenges-friends.json'],
      ['alco', 'assets/challenges-alco.json'],
      // spicy может отсутствовать
    ];
    for (const [mode, path] of files) {
      try {
        const res = await fetch(path);
        const json = await res.json();
        this.challenges[mode] = json[mode];
      } catch (e) { console.warn('Failed to load', path, e); }
    }
  }

  /* =========================
     Навешивание обработчиков
  ========================== */
  setupEventListeners() {
    this.$('logo-start')?.addEventListener('click', () => this.showScreen('game-mode-screen'));

    // Rules
    this.$('rules-btn')?.addEventListener('click', () => this.showModal('rules'));
    this.$('close-rules')?.addEventListener('click', () => this.closeModal('rules'));

    // Навигация
    this.$('back-to-welcome')?.addEventListener('click', () => this.showScreen('welcome-screen'));
    this.$('next-to-difficulty')?.addEventListener('click', () => this.showScreen('difficulty-screen'));
    this.$('back-to-game-mode')?.addEventListener('click', () => this.showScreen('game-mode-screen'));
    this.$('next-to-players')?.addEventListener('click', () => this.showScreen('players-screen'));
    this.$('back-to-difficulty')?.addEventListener('click', () => this.showScreen('difficulty-screen'));

    // Кол-во игроков → экран имён
    this.$('to-names')?.addEventListener('click', () => {
      this.renderNameInputs();
      this.showScreen('names-screen');
    });

    // Экран имён
    this.$('back-to-players')?.addEventListener('click', () => this.showScreen('players-screen'));
    this.$('begin-game')?.addEventListener('click', () => {
      if (this.collectNames()) this.startGame();
    });

    // Режим/сложность/игроки
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.state.gameMode = btn.dataset.mode; this.saveState();
      });
    });
    document.querySelectorAll('.difficulty-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.difficulty-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.state.difficulty = btn.dataset.difficulty; this.saveState();
      });
    });
    const countEl = this.$('player-count');
    this.$('decrease-players')?.addEventListener('click', () => {
      this.state.playerCount = Math.max(1, this.state.playerCount - 1);
      countEl.textContent = this.state.playerCount; this.saveState();
    });
    this.$('increase-players')?.addEventListener('click', () => {
      this.state.playerCount = Math.min(12, this.state.playerCount + 1);
      countEl.textContent = this.state.playerCount; this.saveState();
    });

    // Игровые кнопки
    this.$('truth-btn')?.addEventListener('click', () => this.selectChallenge('truth'));
    this.$('dare-btn')?.addEventListener('click', () => this.selectChallenge('dare'));
    this.$('complete-btn')?.addEventListener('click', () => this.markCompleted());
    this.$('skip-btn')?.addEventListener('click', () => this.skipChallenge());
    this.$('not-completed-btn')?.addEventListener('click', () => this.markNotCompleted());
    this.$('next-turn')?.addEventListener('click', () => this.nextTurn());
    this.$('end-game')?.addEventListener('click', () => this.endGame());
    this.$('play-again')?.addEventListener('click', () => this.restart());
    this.$('new-game')?.addEventListener('click', () => this.newGame());
    this.$('reset-settings')?.addEventListener('click', () => this.resetAll());
  }

  /* =========================
     Имена игроков
  ========================== */
  renderNameInputs() {
  const list = this.$('names-list');
  list.innerHTML = '';
  const n = this.state.playerCount;

  // подгоняем длину массивов имён/счётчиков под n
  this.ensureCountersSized();
  if (!Array.isArray(this.state.playerNames)) this.state.playerNames = [];
  if (this.state.playerNames.length > n) this.state.playerNames.length = n;
  while (this.state.playerNames.length < n) this.state.playerNames.push('');

  for (let i = 0; i < n; i++) {
    const existing = this.state.playerNames[i] || '';
    // если сохранённое имя похоже на "Player N", не префилим — пусть будет пусто с placeholder
    const isDefaultLike = /^player\s+\d+$/i.test(existing);
    const valueForInput = (!isDefaultLike && existing.trim().length > 0) ? existing : '';

    const wrap = document.createElement('div');
    wrap.className = 'name-item';
    wrap.innerHTML = `
      <label for="player-name-${i}">Player ${i + 1}:</label>
      <input id="player-name-${i}" type="text" class="name-input" maxlength="24"
             placeholder="Player ${i + 1}" value="${this.escapeAttr(valueForInput)}">
    `;
    list.appendChild(wrap);
  }
}

  collectNames() {
    const n = this.state.playerCount;
    const names = [];
    for (let i = 0; i < n; i++) {
      const input = this.$(`player-name-${i}`);
      const raw = (input?.value ?? '').trim();
      names.push(raw || `Player ${i + 1}`);
    }
    this.state.playerNames = names;
    this.ensureCountersSized();
    this.saveState();
    return true;
  }

  ensureCountersSized() {
    const n = this.state.playerCount;
    const c = this.state.perPlayer.completed ?? [];
    const nc = this.state.perPlayer.notCompleted ?? [];
    while (c.length < n) c.push(0);
    while (nc.length < n) nc.push(0);
    if (c.length > n) c.length = n;
    if (nc.length > n) nc.length = n;
    this.state.perPlayer.completed = c;
    this.state.perPlayer.notCompleted = nc;
  }

  /* =========================
     Игра
  ========================== */
  startGame() {
    if (!Number.isInteger(this.state.currentPlayer) || this.state.currentPlayer < 1) this.state.currentPlayer = 1;
    if (!Number.isInteger(this.state.round) || this.state.round < 1) this.state.round = 1;
    this.updateHeader();
    this.hideChallenge();
    this.saveState();
    this.showScreen('game-screen');
  }

  updateHeader() {
    const idx = Math.max(0, Math.min(this.state.currentPlayer - 1, this.state.playerNames.length - 1));
    const name = this.state.playerNames[idx] || `Player ${this.state.currentPlayer}`;
    this.$('current-player').textContent = name;
    this.$('round-counter').textContent = `Round ${this.state.round}`;
  }

  hideChallenge() {
    this.challengeDisplay?.classList.add('hidden');
    this.challengeTextEl.textContent = '';
    if (this.challengeTypeEl) { this.challengeTypeEl.textContent = ''; this.challengeTypeEl.className = ''; }
    this.state.lastType = null;
    this.saveState();
    document.querySelectorAll('.choice-btn').forEach(btn =>
  btn.classList.remove('active-glow')
);
  }

  selectChallenge(type) {
  // запомнить последний тип
  this.state.lastType = type;

  // выбрать текст задания из пула по режиму/сложности
  const mode = this.state.gameMode;
  const diff = this.state.difficulty;
  const pool = this.challenges?.[mode]?.[diff]?.[type] || [];

  let text = 'No challenges found for this mode/difficulty.';
  if (Array.isArray(pool) && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    text = pool[idx];
  }

  // отрисовать тип (TRUTH/DARE) и сам текст
  if (this.challengeTypeEl) {
    this.challengeTypeEl.textContent = type.toUpperCase();
    this.challengeTypeEl.className = ''; // сброс старых классов оформления
    this.challengeTypeEl.classList.add(type === 'truth' ? 'truth' : 'dare');
  }
  this.challengeTextEl.textContent = text;
  this.challengeDisplay?.classList.remove('hidden');

  // 🔹 фон: включить мягкую подсветку через body-класс (overlay в index.html)
  document.body.classList.remove('truth-active', 'dare-active');
  if (type === 'truth') {
    document.body.classList.add('truth-active');
  } else if (type === 'dare') {
    document.body.classList.add('dare-active');
  }

  // 🔹 подсветка выбранной кнопки (синяя для Truth, красная для Dare)
  document.querySelectorAll('.choice-btn').forEach(btn => btn.classList.remove('active-glow'));
  if (type === 'truth') {
    this.$('truth-btn')?.classList.add('active-glow');
  } else {
    this.$('dare-btn')?.classList.add('active-glow');
  }

  // сохранить состояние
  this.saveState?.();
}

  markCompleted() {
    const i = this.state.currentPlayer - 1;
    if (i >= 0) {
      this.ensureCountersSized();
      this.state.perPlayer.completed[i] = (this.state.perPlayer.completed[i] || 0) + 1;
    }
    this.saveState();
    this.nextTurn();
  }

  markNotCompleted() {
    const i = this.state.currentPlayer - 1;
    if (i >= 0) {
      this.ensureCountersSized();
      this.state.perPlayer.notCompleted[i] = (this.state.perPlayer.notCompleted[i] || 0) + 1;
    }
    this.saveState();
    this.nextTurn();
  }

  skipChallenge() {
    if (this.state.lastType) this.selectChallenge(this.state.lastType);
  }

  nextTurn() {
    this.state.currentPlayer++;
    if (this.state.currentPlayer > this.state.playerCount) {
      this.state.currentPlayer = 1;
      this.state.round++;
    }
    this.updateHeader();
    this.hideChallenge();
    this.saveState();
    document.querySelectorAll('.choice-btn').forEach(btn =>
  btn.classList.remove('active-glow')
);
  }

  endGame() {
    // заполним суммарные поля
    this.$('final-rounds').textContent = this.state.round;
    this.$('final-players').textContent = this.state.playerCount;

    // отрисуем таблицу по игрокам и лидеров
    this.renderEndStats();

    // показать модалку
    this.showModal('gameOver');
    this.saveState();
  }

  renderEndStats() {
    const list = this.$('players-stats-list');
    if (!list) return;

    // заголовки
    let html = `
      <div class="cell-head">Player</div>
      <div class="cell-head">Completed</div>
      <div class="cell-head">Not completed</div>
    `;

    const n = this.state.playerCount;
    let topC = { name: '—', value: -1 }, topNC = { name: '—', value: -1 };

    for (let i = 0; i < n; i++) {
      const name = this.state.playerNames[i] || `Player ${i + 1}`;
      const c = this.state.perPlayer.completed[i] || 0;
      const nc = this.state.perPlayer.notCompleted[i] || 0;

      html += `
        <div class="cell">${i + 1}. ${this.escapeHtml(name)}</div>
        <div class="cell">${c}</div>
        <div class="cell">${nc}</div>
      `;

      if (c > topC.value) topC = { name, value: c };
      if (nc > topNC.value) topNC = { name, value: nc };
    }

    list.innerHTML = html;

    const topCEl = this.$('top-completed-name');
    const topNCEl = this.$('top-not-completed-name');
    if (topCEl) topCEl.textContent = `${topC.name} (${topC.value})`;
    if (topNCEl) topNCEl.textContent = `${topNC.name} (${topNC.value})`;
  }

  restart(full = false) {
    this.closeModal('gameOver');
    // сбрасываем прогресс хода и счётчики, но оставляем настройки
    this.state.currentPlayer = 1;
    this.state.round = 1;
    this.state.lastType = null;
    // заново обнулим счётчики для новой игры
    this.state.perPlayer.completed = Array.from({ length: this.state.playerCount }, () => 0);
    this.state.perPlayer.notCompleted = Array.from({ length: this.state.playerCount }, () => 0);
    this.saveState();

    if (full) this.showScreen('welcome-screen');
    else this.startGame();
  }
  newGame() {
  // закрыть модалку
  this.closeModal('gameOver');

  // полный сброс состояния к дефолтам
  this.state = {
    gameMode: 'couples',
    difficulty: 'easy',
    playerCount: 2,
    playerNames: [],
    currentPlayer: 1,
    round: 1,
    lastType: null,
    perPlayer: { completed: [], notCompleted: [] },
  };

  // очистить сохранённое состояние
  this.clearState();

  // привести UI к дефолтам и очистить активное задание
  this.applyStateToUI();
  this.hideChallenge();

  // ⬅️ теперь сразу на выбор режима, а не на welcome
  this.showScreen('game-mode-screen');
}

  /* =========================
     UI из сохранения
  ========================== */
  applyStateToUI() {
    document.querySelectorAll('.mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === this.state.gameMode);
    });
    document.querySelectorAll('.difficulty-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.difficulty === this.state.difficulty);
    });
    const countEl = this.$('player-count');
    if (countEl) countEl.textContent = this.state.playerCount;
    this.ensureCountersSized();
  }

  /* =========================
     Утилиты
  ========================== */
  escapeAttr(str) { return String(str).replace(/"/g, '&quot;'); }
  escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

document.addEventListener('DOMContentLoaded', () => new TruthOrDareGame());