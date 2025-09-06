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

    // Состояние
    this.state = {
      gameMode: 'couples',
      difficulty: 'easy',
      playerCount: 2,
      playerNames: [], // ← массив имён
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
      this.showScreen('welcome-screen');
    });
  }

  showScreen(id) {
    Object.values(this.screens).forEach((el) => el.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  }

  showModal(key) { this.modals[key].style.display = 'block'; }
  closeModal(key) { this.modals[key].style.display = 'none'; }

  async loadChallenges() {
    const files = [
      ['couples', 'assets/challenges-couples.json'],
      ['friends', 'assets/challenges-friends.json'],
      ['alco', 'assets/challenges-alco.json'],
      // spicy файла может не быть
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

  setupEventListeners() {
    // Логотип → экран выбора режима
    this.$('logo-start')?.addEventListener('click', () => {
      this.showScreen('game-mode-screen');
    });

    // Rules
    this.$('rules-btn')?.addEventListener('click', () => this.showModal('rules'));
    this.$('close-rules')?.addEventListener('click', () => this.closeModal('rules'));

    // Навигация между экранами
    this.$('back-to-welcome')?.addEventListener('click', () => this.showScreen('welcome-screen'));
    this.$('next-to-difficulty')?.addEventListener('click', () => this.showScreen('difficulty-screen'));
    this.$('back-to-game-mode')?.addEventListener('click', () => this.showScreen('game-mode-screen'));
    this.$('next-to-players')?.addEventListener('click', () => this.showScreen('players-screen'));
    this.$('back-to-difficulty')?.addEventListener('click', () => this.showScreen('difficulty-screen'));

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
      });
    });

    // Выбор сложности
    document.querySelectorAll('.difficulty-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.difficulty-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.state.difficulty = btn.dataset.difficulty;
      });
    });

    // Кол-во игроков
    const countEl = this.$('player-count');
    this.$('decrease-players')?.addEventListener('click', () => {
      this.state.playerCount = Math.max(1, this.state.playerCount - 1);
      countEl.textContent = this.state.playerCount;
    });
    this.$('increase-players')?.addEventListener('click', () => {
      this.state.playerCount = Math.min(12, this.state.playerCount + 1);
      countEl.textContent = this.state.playerCount;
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

  // Создать поля для имён по количеству игроков
  renderNameInputs() {
    const list = this.$('names-list');
    list.innerHTML = '';
    const n = this.state.playerCount;
    // Если уже были имена — префилл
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

  // Считать имена из полей, провалидировать и сохранить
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
    return true;
  }

  startGame() {
    this.state.currentPlayer = 1;
    this.state.round = 1;
    this.updateHeader();
    this.hideChallenge();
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
    if (this.challengeTypeEl) this.challengeTypeEl.textContent = '';
    this.state.lastType = null;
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
      this.challengeTypeEl.className = ''; // сброс
      this.challengeTypeEl.classList.add(type === 'truth' ? 'truth' : 'dare');
    }
    this.challengeTextEl.textContent = text;
    this.challengeDisplay?.classList.remove('hidden');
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
  }

  endGame() {
    this.showModal('gameOver');
    this.$('final-rounds').textContent = this.state.round;
    this.$('final-players').textContent = this.state.playerCount;
  }

  restart(full = false) {
    this.closeModal('gameOver');
    if (full) {
      this.showScreen('welcome-screen'); // заново
    } else {
      this.startGame();
    }
  }

  // утилита для безопасной подстановки в value
  escapeAttr(str) {
    return String(str).replace(/"/g, '&quot;');
  }
}

document.addEventListener('DOMContentLoaded', () => new TruthOrDareGame());