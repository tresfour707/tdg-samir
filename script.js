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
      // Восстановим состояние из localStorage (если есть), затем отрисуем UI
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
    };
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(snapshot));
    } catch (e) {
      console.warn('Failed to save state', e);
    }
  }

  loadState() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      // простая валидация
      if (s && typeof s === 'object') {
        this.state.gameMode = s.gameMode ?? this.state.gameMode;
        this.state.difficulty = s.difficulty ?? this.state.difficulty;
        this.state.playerCount = Number.isInteger(s.playerCount) ? s.playerCount : this.state.playerCount;
        this.state.playerNames = Array.isArray(s.playerNames) ? s.playerNames : this.state.playerNames;
        this.state.currentPlayer = Number.isInteger(s.currentPlayer) ? s.currentPlayer : this.state.currentPlayer;
        this.state.round = Number.isInteger(s.round) ? s.round : this.state.round;
        this.state.lastType = s.lastType ?? this.state.lastType;
      }
    } catch (e) {
      console.warn('Failed to load state', e);
    }
  }

  clearState() {
    try { localStorage.removeItem(this.STORAGE_KEY); } catch {}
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
      } catch (e) {
        console.warn('Failed to load', path, e);
      }
    }
  }

  /* =========================
     Навешивание обработчиков
  ========================== */
  setupEventListeners() {
    // Логотип → экран выбора режима
    this.$('logo-start')?.addEventListener('click', () => {
      this.showScreen('game-mode-screen');
    });

    // Rules
    this.$('rules-btn')?.addEventListener('click', () => this.showModal('rules'));
    this.$('close-rules')?.addEventListener('click', () => this.closeModal('rules'));

    // Навигация
    this.$('back-to-welcome')?.addEventListener('click', () => this.showScreen('welcome-screen'));
    this.$('next-to-difficulty')?.addEventListener('click', () => this.showScreen('difficulty-screen'));
    this.$('back-to-game-mode')?.addEventListener('click', () => this.showScreen('game-mode-screen'));
    this.$('next-to-players')?.addEventListener('click', () => this.showScreen('players-screen'));
    this.$('back-to-difficulty')?.addEventListener('click', () => this.showScreen('difficulty-screen'));
    this.$('reset-settings')?.addEventListener('click', () => this.resetAll());

    // Переход с экрана количества игроков → экран имён
    this.$('to-names')?.addEventListener('click', () => {
      this.renderNameInputs();
      this.showScreen('names-screen');
    });

    // Кнопки на экране имён
    this.$('back-to-players')?.addEventListener('click', () => this.showScreen('players-screen'));
    this.$('begin-game')?.addEventListener('click', () => {
      if (this.collectNames()) {
        this.startGame();
      }
    });

    // Выбор режима
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.state.gameMode = btn.dataset.mode;
        this.saveState();
      });
    });

    // Выбор сложности
    document.querySelectorAll('.difficulty-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.difficulty-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.state.difficulty = btn.dataset.difficulty;
        this.saveState();
      });
    });

    // Кол-во игроков
    const countEl = this.$('player-count');
    this.$('decrease-players')?.addEventListener('click', () => {
      this.state.playerCount = Math.max(1, this.state.playerCount - 1);
      countEl.textContent = this.state.playerCount;
      this.saveState();
    });
    this.$('increase-players')?.addEventListener('click', () => {
      this.state.playerCount = Math.min(12, this.state.playerCount + 1);
      countEl.textContent = this.state.playerCount;
      this.saveState();
    });

    // Игровые кнопки
    this.$('truth-btn')?.addEventListener('click', () => this.selectChallenge('truth'));
    this.$('dare-btn')?.addEventListener('click', () => this.selectChallenge('dare'));
    this.$('complete-btn')?.addEventListener('click', () => this.completeChallenge());
    this.$('skip-btn')?.addEventListener('click', () => this.skipChallenge());
    this.$('not-completed-btn')?.addEventListener('click', () => this.nextTurn());
    this.$('next-turn')?.addEventListener('click', () => this.nextTurn());
    this.$('end-game')?.addEventListener('click', () => this.endGame());
    this.$('play-again')?.addEventListener('click', () => this.restart());
    this.$('new-game')?.addEventListener('click', () => this.restart(true));
  }

  /* =========================
     Имена игроков
  ========================== */
  renderNameInputs() {
    const list = this.$('names-list');
    list.innerHTML = '';
    const n = this.state.playerCount;

    if (!this.state.playerNames || this.state.playerNames.length !== n) {
      this.state.playerNames = Array.from({ length: n }, (_, i) => `Player ${i + 1}`);
    }

    for (let i = 0; i < n; i++) {
      const wrap = document.createElement('div');
      wrap.className = 'name-item';
      wrap.innerHTML = `
        <label for="player-name-${i}">Player ${i + 1}:</label>
        <input id="player-name-${i}" type="text" class="name-input" maxlength="24"
               placeholder="Enter name" value="${this.escapeAttr(this.state.playerNames[i])}">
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
      const name = raw || `Player ${i + 1}`;
      names.push(name);
    }
    this.state.playerNames = names;
    this.saveState();
    return true;
  }

  /* =========================
     Игра
  ========================== */
  startGame() {
    // если currentPlayer/round были в сохранении — оставляем, иначе сбрасываем
    if (!Number.isInteger(this.state.currentPlayer) || this.state.currentPlayer < 1) {
      this.state.currentPlayer = 1;
    }
    if (!Number.isInteger(this.state.round) || this.state.round < 1) {
      this.state.round = 1;
    }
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
    if (this.challengeTypeEl) {
      this.challengeTypeEl.textContent = '';
      this.challengeTypeEl.className = '';
    }
    this.state.lastType = null;
    this.saveState();
  }
  clearState() {
  try { localStorage.removeItem(this.STORAGE_KEY); } catch {}
}
resetAll() {
  // очистить хранилище
  this.clearState();

  // мягко сбросить текущее состояние (не меняем ссылки на объекты)
  this.state.gameMode = 'couples';
  this.state.difficulty = 'easy';
  this.state.playerCount = 2;
  this.state.playerNames = [];
  this.state.currentPlayer = 1;
  this.state.round = 1;
  this.state.lastType = null;

  // обновить UI и закрыть модалку
  this.applyStateToUI();
  this.hideChallenge();
  this.closeModal('gameOver');
  this.showScreen('welcome-screen');
}
  selectChallenge(type) {
    this.state.lastType = type;
    const mode = this.state.gameMode;
    const diff = this.state.difficulty;
    const pool = this.challenges?.[mode]?.[diff]?.[type] || [];
    let text;
    if (!pool || pool.length === 0) {
      text = 'No challenges found for this mode/difficulty.';
    } else {
      const idx = Math.floor(Math.random() * pool.length);
      text = pool[idx];
    }
    if (this.challengeTypeEl) {
      this.challengeTypeEl.textContent = type.toUpperCase();
      this.challengeTypeEl.className = '';
      this.challengeTypeEl.classList.add(type === 'truth' ? 'truth' : 'dare');
    }
    this.challengeTextEl.textContent = text;
    this.challengeDisplay?.classList.remove('hidden');
    this.saveState();
  }

  completeChallenge() {
    this.nextTurn();
  }

  skipChallenge() {
    if (this.state.lastType) {
      this.selectChallenge(this.state.lastType);
    }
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
  }

  endGame() {
    this.showModal('gameOver');
    this.$('final-rounds').textContent = this.state.round;
    this.$('final-players').textContent = this.state.playerCount;
    this.saveState();
  }

  restart(full = false) {
    this.closeModal('gameOver');
    if (full) {
      // Полный рестарт: оставим настройки, но сбросим прогресс хода
      this.state.currentPlayer = 1;
      this.state.round = 1;
      this.state.lastType = null;
      this.saveState();
      this.showScreen('welcome-screen');
    } else {
      // С теми же настройками
      this.state.currentPlayer = 1;
      this.state.round = 1;
      this.state.lastType = null;
      this.saveState();
      this.startGame();
    }
  }

  /* =========================
     UI из сохранения
  ========================== */
  applyStateToUI() {
    // режим
    document.querySelectorAll('.mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === this.state.gameMode);
    });
    // сложность
    document.querySelectorAll('.difficulty-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.difficulty === this.state.difficulty);
    });
    // кол-во игроков
    const countEl = this.$('player-count');
    if (countEl) countEl.textContent = this.state.playerCount;

    // имена — ничего не рисуем здесь; они подхватятся при открытии names-screen
  }

  /* =========================
     Утилиты
  ========================== */
  escapeAttr(str) {
    return String(str).replace(/"/g, '&quot;');
  }
}

document.addEventListener('DOMContentLoaded', () => new TruthOrDareGame());