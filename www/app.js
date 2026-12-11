(() => {
  'use strict';

  // Deterministic seeded PRNG for Daily Challenge
  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createSeededRng(seedStr) {
    let a = hashString(seedStr) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function loadSettingsStorage() {
    const defaults = {
      musicOn: true,
      sfxOn: true,
      hapticsOn: true,
      paletteKey: 'RYB',
      colorblindMode: false,
      seenCoachmarks: {},
      unlockedAchievements: [],
      playedModes: []
    };
    try {
      const raw = localStorage.getItem('regrid_settings_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            musicOn: parsed.musicOn !== undefined ? Boolean(parsed.musicOn) : true,
            sfxOn: parsed.sfxOn !== undefined ? Boolean(parsed.sfxOn) : true,
            hapticsOn: parsed.hapticsOn !== undefined ? Boolean(parsed.hapticsOn) : true,
            paletteKey: parsed.paletteKey === 'RGB' ? 'RGB' : 'RYB',
            colorblindMode: Boolean(parsed.colorblindMode),
            seenCoachmarks: (parsed.seenCoachmarks && typeof parsed.seenCoachmarks === 'object') ? parsed.seenCoachmarks : {},
            unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
            playedModes: Array.isArray(parsed.playedModes) ? parsed.playedModes : []
          };
        }
      }
    } catch {
      // Ignore storage errors
    }
    return defaults;
  }

  function saveSettingsStorage() {
    try {
      localStorage.setItem('regrid_settings_v1', JSON.stringify({
        musicOn: state.musicOn,
        sfxOn: state.sfxOn,
        hapticsOn: state.hapticsOn,
        paletteKey: state.paletteKey,
        colorblindMode: state.colorblindMode,
        seenCoachmarks: state.seenCoachmarks,
        unlockedAchievements: Array.from(state.unlockedAchievements),
        playedModes: Array.from(state.playedModes)
      }));
    } catch {
      // Ignore storage errors
    }
  }

  function loadDailyStorage() {
    try {
      const raw = localStorage.getItem('regrid_daily_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.completedDates)) {
          return {
            completedDates: parsed.completedDates,
            results: parsed.results || {}
          };
        }
      }
    } catch {
      // Ignore storage errors
    }
    return { completedDates: [], results: {} };
  }

  function saveDailyStorage(data) {
    try {
      localStorage.setItem('regrid_daily_v1', JSON.stringify(data));
    } catch {
      // Ignore storage errors
    }
  }

  function createModeProgress() {
    return {
      level: 1,
      bestLevel: 1,
      score: 0,
      highScore: 0,
      totalFails: 0,
      levelFails: 0,
      runStartTime: null,
      attemptStartTime: null,
      // React persisted sub-state
      reactLives: 3,
      reactGridTier: 0,
      reactHitsInGrid: 0,
      reactTapsInLevel: 0
    };
  }

  function loadModeProgressStorage() {
    const defaults = {
      invasion: createModeProgress(),
      sequence: createModeProgress(),
      pairs: createModeProgress(),
      waldo: createModeProgress(),
      filter: createModeProgress(),
      react: createModeProgress()
    };
    try {
      const raw = localStorage.getItem('regrid_progress_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          Object.keys(defaults).forEach((k) => {
            if (parsed[k] && typeof parsed[k] === 'object') {
              defaults[k] = {
                ...defaults[k],
                level: Number(parsed[k].level) || 1,
                bestLevel: Number(parsed[k].bestLevel) || 1,
                score: Number(parsed[k].score) || 0,
                highScore: Number(parsed[k].highScore) || 0,
                totalFails: Number(parsed[k].totalFails) || 0,
                levelFails: Number(parsed[k].levelFails) || 0,
                reactLives: parsed[k].reactLives !== undefined ? Number(parsed[k].reactLives) : 3,
                reactGridTier: Number(parsed[k].reactGridTier) || 0,
                reactHitsInGrid: Number(parsed[k].reactHitsInGrid) || 0,
                reactTapsInLevel: Number(parsed[k].reactTapsInLevel) || 0
              };
            }
          });
        }
      }
    } catch {
      // Ignore storage errors
    }
    return defaults;
  }

  function saveModeProgress() {
    try {
      const payload = {};
      Object.keys(state.modeProgress).forEach((k) => {
        const p = state.modeProgress[k];
        payload[k] = {
          level: p.level,
          bestLevel: p.bestLevel,
          score: p.score,
          highScore: p.highScore,
          totalFails: p.totalFails,
          levelFails: p.levelFails
        };
        if (k === 'react') {
          payload[k].reactLives = p.reactLives;
          payload[k].reactGridTier = p.reactGridTier;
          payload[k].reactHitsInGrid = p.reactHitsInGrid;
          payload[k].reactTapsInLevel = p.reactTapsInLevel;
        }
      });
      localStorage.setItem('regrid_progress_v1', JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }

  function computeDailyStreak(completedDates) {
    const set = new Set(completedDates);
    const d = new Date();
    const formatDate = (dt) => {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const day = String(dt.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };
    if (!set.has(formatDate(d))) {
      d.setDate(d.getDate() - 1);
    }
    let streak = 0;
    while (set.has(formatDate(d))) {
      streak += 1;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }

  function getDailyModeId(dateKey = getTodayKey()) {
    const candidates = ['invasion', 'sequence', 'pairs', 'waldo', 'filter'];
    const rng = createSeededRng(`daily-mode:${dateKey}`);
    return candidates[Math.floor(rng() * candidates.length)];
  }

  const GAME_MODES = [
    {
      id: 'invasion',
      name: 'Invasion',
      objective: 'Press the new colored square.',
      description: 'Spot and tap the newly colored tile before the timer runs out.',
      timed: true
    },
    {
      id: 'sequence',
      name: 'Sequence',
      objective: 'Replay the colored squares in order.',
      description: 'Tap each tile in sequence',
      timed: false
    },
    {
      id: 'pairs',
      name: 'Pairs',
      objective: 'Match every color and symbol pair.',
      description: 'Memorize the board, then match pairs of identical colors and symbols.',
      timed: false
    },
    {
      id: 'waldo',
      name: 'Waldo',
      objective: 'Tap the changed tiles.',
      description: 'Spot the changing tiles',
      timed: false
    },
    {
      id: 'filter',
      name: 'Filter',
      objective: 'Follow the written rules.',
      description: 'Follow the written rules',
      timed: true
    },
    {
      id: 'react',
      name: 'React',
      objective: 'Tap matching tiles before they vanish.',
      description: 'Tiles pop in and out—react fast to the rule',
      timed: true
    }
  ];

  const COACHMARKS = {
    invasion: 'Memorize the board — tap the NEW colored tile before time runs out.',
    sequence: 'Watch the tiles pulse, then replay them in the exact order.',
    pairs: 'Memorize the pairs, tap "Hide & Start", then match color + symbol.',
    waldo: 'Memorize the colors, tap "Blink Now", then tap the changed tiles.',
    filter: 'Match the WORD (ignore text ink color!). Green 1UP grants +1 life.',
    react: 'Tap tiles matching the rule before they vanish. Ignore text ink color!'
  };

  const ACHIEVEMENTS = [
    { id: 'first_win', title: 'First Spark', desc: 'Clear your first level' },
    { id: 'daily_3', title: '3-Day Habit', desc: '3-day Daily streak' },
    { id: 'invasion_10', title: 'Eagle Eye', desc: 'Reach Invasion Lv. 10' },
    { id: 'waldo_10', title: 'Photographic', desc: 'Reach Waldo Lv. 10' },
    { id: 'react_3k', title: 'Quick Reflex', desc: 'Score 3,000+ in React' },
    { id: 'all_modes', title: 'Grid Master', desc: 'Play all 6 game modes' }
  ];

  const MODE_META_MAP = new Map(GAME_MODES.map((m) => [m.id, m]));
  function getModeMeta(modeId) {
    return MODE_META_MAP.get(modeId) || GAME_MODES[0];
  }

  const INVASION_LEVELS = [
    { level: 1,  cols: 3, rows: 3, timeSec: 8.0 },
    { level: 2,  cols: 3, rows: 3, timeSec: 7.2 },
    { level: 3,  cols: 4, rows: 3, timeSec: 6.5 },
    { level: 4,  cols: 4, rows: 3, timeSec: 5.8 },
    { level: 5,  cols: 4, rows: 4, timeSec: 5.2 },
    { level: 6,  cols: 4, rows: 4, timeSec: 4.6 },
    { level: 7,  cols: 5, rows: 4, timeSec: 4.1 },
    { level: 8,  cols: 5, rows: 4, timeSec: 3.7 },
    { level: 9,  cols: 6, rows: 4, timeSec: 3.4 },
    { level: 10, cols: 6, rows: 4, timeSec: 3.1 },
    { level: 11, cols: 5, rows: 5, timeSec: 2.9 },
    { level: 12, cols: 5, rows: 5, timeSec: 2.7 },
    { level: 13, cols: 6, rows: 5, timeSec: 2.5 },
    { level: 14, cols: 6, rows: 5, timeSec: 2.4 }
  ];

  const SEQUENCE_LEVELS = [
    { level: 1,  cols: 2, rows: 2, timeSec: 0 },
    { level: 2,  cols: 2, rows: 2, timeSec: 0 },
    { level: 3,  cols: 3, rows: 2, timeSec: 0 },
    { level: 4,  cols: 3, rows: 2, timeSec: 0 },
    { level: 5,  cols: 3, rows: 3, timeSec: 0 },
    { level: 6,  cols: 3, rows: 3, timeSec: 0 },
    { level: 7,  cols: 4, rows: 3, timeSec: 0 },
    { level: 8,  cols: 4, rows: 3, timeSec: 0 },
    { level: 9,  cols: 4, rows: 4, timeSec: 0 },
    { level: 10, cols: 4, rows: 4, timeSec: 0 },
    { level: 11, cols: 5, rows: 4, timeSec: 0 },
    { level: 12, cols: 5, rows: 4, timeSec: 0 },
    { level: 13, cols: 6, rows: 4, timeSec: 0 },
    { level: 14, cols: 6, rows: 4, timeSec: 0 }
  ];

  const PAIRS_LEVELS = [
    { level: 1,  cols: 3, rows: 3, timeSec: 0 },
    { level: 2,  cols: 3, rows: 3, timeSec: 0 },
    { level: 3,  cols: 4, rows: 3, timeSec: 0 },
    { level: 4,  cols: 4, rows: 3, timeSec: 0 },
    { level: 5,  cols: 4, rows: 4, timeSec: 0 },
    { level: 6,  cols: 4, rows: 4, timeSec: 0 },
    { level: 7,  cols: 5, rows: 4, timeSec: 0 },
    { level: 8,  cols: 5, rows: 4, timeSec: 0 },
    { level: 9,  cols: 6, rows: 4, timeSec: 0 },
    { level: 10, cols: 6, rows: 4, timeSec: 0 },
    { level: 11, cols: 5, rows: 5, timeSec: 0 },
    { level: 12, cols: 5, rows: 5, timeSec: 0 },
    { level: 13, cols: 6, rows: 5, timeSec: 0 },
    { level: 14, cols: 6, rows: 5, timeSec: 0 }
  ];

  const WALDO_GRIDS = [
    { cols: 3, rows: 3 },
    { cols: 4, rows: 3 },
    { cols: 4, rows: 4 },
    { cols: 5, rows: 4 },
    { cols: 6, rows: 4 },
    { cols: 5, rows: 5 },
    { cols: 6, rows: 5 },
    { cols: 6, rows: 6 }
  ];

  const PRACTICE_PRESETS = {
    invasion: [
      { label: '3×3 (Lv. 1)', level: 1 },
      { label: '4×3 (Lv. 3)', level: 3 },
      { label: '4×4 (Lv. 5)', level: 5 },
      { label: '5×4 (Lv. 7)', level: 7 },
      { label: '6×4 (Lv. 9)', level: 9 },
      { label: '6×6 (Lv. 15)', level: 15 }
    ],
    sequence: [
      { label: '2×2 (Lv. 1)', level: 1 },
      { label: '3×2 (Lv. 3)', level: 3 },
      { label: '3×3 (Lv. 5)', level: 5 },
      { label: '4×3 (Lv. 7)', level: 7 },
      { label: '4×4 (Lv. 9)', level: 9 },
      { label: '5×5 (Lv. 15)', level: 15 }
    ],
    pairs: [
      { label: '3×3 (Lv. 1)', level: 1 },
      { label: '4×3 (Lv. 3)', level: 3 },
      { label: '4×4 (Lv. 5)', level: 5 },
      { label: '5×4 (Lv. 7)', level: 7 },
      { label: '5×5 (Lv. 11)', level: 11 },
      { label: '6×6 (Lv. 15)', level: 15 }
    ],
    waldo: [
      { label: '3×3 (Lv. 1)', level: 1 },
      { label: '4×4 (Lv. 7)', level: 7 },
      { label: '5×4 (Lv. 10)', level: 10 },
      { label: '5×5 (Lv. 16)', level: 16 },
      { label: '6×5 (Lv. 19)', level: 19 },
      { label: '6×6 (Lv. 22)', level: 22 }
    ],
    filter: [
      { label: '3×3 (Lv. 1)', level: 1 },
      { label: '4×4 (Stroop)', level: 5 },
      { label: '5×4 (Lv. 7)', level: 7 },
      { label: '6×4 (Lv. 9)', level: 9 },
      { label: '5×5 (Lv. 11)', level: 11 },
      { label: '6×6 (NOT)', level: 15 }
    ],
    react: [
      { label: '3×3 (Lv. 1)', level: 1 },
      { label: '3×3 (Stroop)', level: 3 },
      { label: '3×3 (NOT)', level: 6 },
      { label: '3×3 (Fast)', level: 12 }
    ]
  };

  function getWaldoChangeCount(lvl) {
    const tier = Math.floor((lvl - 1) / 3);
    const sub = (lvl - 1) % 3;
    if (sub === 0) return 1;
    const bonus = Math.floor(tier / 2);
    if (sub === 1) return 1 + bonus;
    return 2 + bonus;
  }

  function getLevelConfig(lvl, modeId = state.mode) {
    if (modeId === 'sequence') {
      if (lvl <= SEQUENCE_LEVELS.length) return SEQUENCE_LEVELS[lvl - 1];
      return { level: lvl, cols: 5, rows: 5, timeSec: 0 };
    }
    if (modeId === 'pairs') {
      if (lvl <= PAIRS_LEVELS.length) return PAIRS_LEVELS[lvl - 1];
      return { level: lvl, cols: 6, rows: 6, timeSec: 0 };
    }
    if (modeId === 'waldo') {
      const tier = Math.min(WALDO_GRIDS.length - 1, Math.floor((lvl - 1) / 3));
      const g = WALDO_GRIDS[tier];
      return { level: lvl, cols: g.cols, rows: g.rows, timeSec: 0 };
    }
    if (modeId === 'react') {
      const tierIdx = Math.min(WALDO_GRIDS.length - 1, state.reactGridTier);
      const g = WALDO_GRIDS[tierIdx];
      const clamped = Math.min(30, Math.max(1, lvl));
      const logProgress = Math.log(clamped) / Math.log(30);
      const timeSec = Number((6.0 - (6.0 - 1.2) * logProgress).toFixed(1));
      return { level: lvl, cols: g.cols, rows: g.rows, timeSec };
    }
    if (modeId === 'filter') {
      const baseCfg = lvl <= INVASION_LEVELS.length
        ? INVASION_LEVELS[lvl - 1]
        : { level: lvl, cols: 6, rows: 6 };
      const clamped = Math.min(40, Math.max(1, lvl));
      const progress = (clamped - 1) / 39;
      const timeSec = Number((7.0 - 4.0 * progress).toFixed(1));
      return { level: lvl, cols: baseCfg.cols, rows: baseCfg.rows, timeSec };
    }
    if (lvl <= INVASION_LEVELS.length) return INVASION_LEVELS[lvl - 1];
    const extra = lvl - INVASION_LEVELS.length;
    return {
      level: lvl,
      cols: 6,
      rows: 6,
      timeSec: Math.max(1.8, Number((2.4 - extra * 0.1).toFixed(1)))
    };
  }

  function getLevelBaselinePoints(lvl, modeId = state.mode) {
    const levelsPerGrid = modeId === 'waldo' ? 3 : 2;
    const expansionTier = Math.min(7, Math.floor((lvl - 1) / levelsPerGrid));
    return 1000 + expansionTier * 200;
  }

  const PALETTES = {
    RYB: [
      { key: 'R', name: 'Red', hex: '#ef4444', glow: 'rgba(239, 68, 68, 0.42)', freq: 329.63 },
      { key: 'Y', name: 'Yellow', hex: '#facc15', glow: 'rgba(250, 204, 21, 0.42)', freq: 440.0 },
      { key: 'B', name: 'Blue', hex: '#3b82f6', glow: 'rgba(59, 130, 246, 0.42)', freq: 523.25 }
    ],
    RGB: [
      { key: 'R', name: 'Red', hex: '#ef4444', glow: 'rgba(239, 68, 68, 0.42)', freq: 329.63 },
      { key: 'G', name: 'Green', hex: '#22c55e', glow: 'rgba(34, 197, 94, 0.42)', freq: 440.0 },
      { key: 'B', name: 'Blue', hex: '#3b82f6', glow: 'rgba(59, 130, 246, 0.42)', freq: 523.25 }
    ]
  };

  const COLORBLIND_SYMBOL_MAP = {
    R: 'triangle',
    Y: 'circle',
    G: 'circle',
    B: 'square'
  };

  const SYMBOLS = [
    { id: 'triangle', name: 'Triangle' },
    { id: 'square', name: 'Square' },
    { id: 'star', name: 'Star' },
    { id: 'moon', name: 'Moon' },
    { id: 'circle', name: 'Circle' },
    { id: 'x', name: 'X' }
  ];

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const symTileTemplates = new Map();
  function getTileSymbolNode(symbolId) {
    let tpl = symTileTemplates.get(symbolId);
    if (!tpl && typeof document.createElementNS === 'function') {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'tile-icon');
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(SVG_NS, 'use');
      use.setAttribute('href', `#sym-${symbolId}`);
      svg.appendChild(use);
      tpl = svg;
      symTileTemplates.set(symbolId, tpl);
    }
    return tpl ? tpl.cloneNode(true) : null;
  }

  function makeUseSvgHtml(symbolId, extraClass = 'tile-icon') {
    return `<svg class="${extraClass}" aria-hidden="true"><use href="#sym-${symbolId}"></use></svg>`;
  }

  const NOTE_ON_ICON = `
    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>`;
  const NOTE_OFF_ICON = `
    <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
      <line x1="2" y1="2" x2="22" y2="22" stroke="#f43f5e" stroke-width="2.4" />
    </svg>`;
  const NOTE_ON_SVG = `${NOTE_ON_ICON}<span>Music</span>`;
  const NOTE_OFF_SVG = `${NOTE_OFF_ICON}<span>Music</span>`;

  const SFX_ON_SVG = `
    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    </svg><span>SFX</span>`;
  const SFX_OFF_SVG = `
    <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="2" y1="2" x2="22" y2="22" stroke="#f43f5e" stroke-width="2.4" />
    </svg><span>SFX</span>`;

  const TIMER_CLS_BASE = 'h-full w-full rounded-full transition-colors duration-150 origin-left will-change-transform ';
  const TIMER_CLS_GREEN = `${TIMER_CLS_BASE}bg-emerald-400`;
  const TIMER_CLS_AMBER = `${TIMER_CLS_BASE}bg-amber-400`;
  const TIMER_CLS_RED = `${TIMER_CLS_BASE}bg-rose-500`;
  const TILE_BASE_CLASS = 'tile relative w-full h-full min-w-0 min-h-0 overflow-hidden rounded-xl border-2 flex items-center justify-center font-bold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400';
  const TILE_SPACER_CLASS = 'w-full h-full min-w-0 min-h-0 rounded-xl border border-slate-800/50 bg-slate-950/50 cursor-default';

  const savedSettings = loadSettingsStorage();

  const state = {
    screen: 'title',
    mode: 'invasion',
    paletteKey: savedSettings.paletteKey,
    sfxOn: savedSettings.sfxOn,
    musicOn: savedSettings.musicOn,
    hapticsOn: savedSettings.hapticsOn,
    colorblindMode: savedSettings.colorblindMode,
    seenCoachmarks: savedSettings.seenCoachmarks,
    unlockedAchievements: new Set(savedSettings.unlockedAchievements),
    playedModes: new Set(savedSettings.playedModes),
    isMenuOpen: false,
    isSettingsOpen: false,
    modeProgress: loadModeProgressStorage(),
    boardColors: [],
    boardSymbols: [],
    sequence: [],
    revealedCount: 1,
    replayStep: 0,
    // Pairs
    pairsPhase: 'peek',
    pairsFirstIdx: null,
    pairsSecondIdx: null,
    pairsMatched: new Set(),
    pairsLayoutFails: 0,
    // Waldo
    waldoPhase: 'memorize',
    waldoChangedSet: new Set(),
    waldoFoundSet: new Set(),
    // Filter
    filterRule: null,
    filterStreak: 0,
    filterLives: 3,
    filter1UpIdx: -1,
    filter1UpUsedThisLevel: false,
    // React
    reactActiveTiles: new Map(),
    reactTapsInLevel: 0,
    reactTotalTaps: 0,
    reactLives: 3,
    reactGridTier: 0,
    reactHitsInGrid: 0,
    reactSpawnTimer: null,
    reactPruneTimer: null,
    // Practice mode
    isPracticeMode: false,
    practiceModeId: 'invasion',
    practiceLevel: 1,
    practiceScore: 0,
    // Shared
    missedRevealSet: new Set(),
    isFlashing: false,
    pulseTileIdx: -1,
    isGameOver: false,
    isSummaryOpen: false,
    isDailyChallenge: false,
    dailyRng: Math.random,
    dailyStorage: loadDailyStorage(),
    dailyFails: 0,
    dailyStartTime: null,
    flashTimers: [],
    countdownRaf: null,
    countdownDeadline: 0,
    countdownDurationMs: 8000,
    // Background pause tracking
    isAppPaused: false,
    pausedCountdownRemainingMs: null,
    pausedAtMs: 0
  };

  function getModeProgress(modeId = state.mode) {
    return state.modeProgress[modeId];
  }

  function getActiveLevelNumber() {
    if (state.isDailyChallenge) return 5;
    if (state.isPracticeMode) return state.practiceLevel;
    return getModeProgress().level;
  }

  // DOM References
  const titleViewEl = document.getElementById('titleView');
  const titleCanvasEl = document.getElementById('titleCanvas');
  const titleRevealEl = document.getElementById('titleReveal');
  const landingViewEl = document.getElementById('landingView');
  const statsViewEl = document.getElementById('statsView');
  const practiceViewEl = document.getElementById('practiceView');
  const gameViewEl = document.getElementById('gameView');

  const homeSettingsBtn = document.getElementById('homeSettingsBtn');
  const homeSoundToggleBtn = document.getElementById('homeSoundToggleBtn');
  const dailyChallengeBtn = document.getElementById('dailyChallengeBtn');
  const dailyBtnBadgeEl = document.getElementById('dailyBtnBadge');
  const dailyBtnSubEl = document.getElementById('dailyBtnSub');
  const openStatsBtn = document.getElementById('openStatsBtn');
  const closeStatsBtn = document.getElementById('closeStatsBtn');
  const openPracticeBtn = document.getElementById('openPracticeBtn');
  const closePracticeBtn = document.getElementById('closePracticeBtn');
  const practiceModePillsEl = document.getElementById('practiceModePills');
  const practiceGridButtonsEl = document.getElementById('practiceGridButtons');
  const startPracticeBtn = document.getElementById('startPracticeBtn');
  const modeCardsContainerEl = document.getElementById('modeCardsContainer');
  const achievementsContainerEl = document.getElementById('achievementsContainer');
  const statsCardsContainerEl = document.getElementById('statsCardsContainer');

  const settingsOverlayEl = document.getElementById('settingsOverlay');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const settingsMusicBtn = document.getElementById('settingsMusicBtn');
  const settingsSfxBtn = document.getElementById('settingsSfxBtn');
  const settingsHapticsBtn = document.getElementById('settingsHapticsBtn');
  const settingsRybBtn = document.getElementById('settingsRybBtn');
  const settingsRgbBtn = document.getElementById('settingsRgbBtn');
  const settingsColorblindBtn = document.getElementById('settingsColorblindBtn');
  const settingsColorblindBadgeEl = document.getElementById('settingsColorblindBadge');

  const achievementToastEl = document.getElementById('achievementToast');
  const achievementToastTitleEl = document.getElementById('achievementToastTitle');

  const gameModeTitleEl = document.getElementById('gameModeTitle');
  const gameModeSubtitleEl = document.getElementById('gameModeSubtitle');
  const coachmarkBannerEl = document.getElementById('coachmarkBanner');
  const coachmarkTextEl = document.getElementById('coachmarkText');
  const dismissCoachmarkBtn = document.getElementById('dismissCoachmarkBtn');
  const phasePromptSectionEl = document.getElementById('phasePromptSection');
  const phasePromptTextEl = document.getElementById('phasePromptText');
  const phaseReadyBtn = document.getElementById('phaseReadyBtn');
  const gridBoardEl = document.getElementById('gridBoard');
  const scorePopupEl = document.getElementById('scorePopup');

  const levelStatEl = document.getElementById('levelStat');
  const scoreStatEl = document.getElementById('scoreStat');
  const bestLevelStatEl = document.getElementById('bestLevelStat');
  const winOverlayEl = document.getElementById('winOverlay');
  const winTitleEl = document.getElementById('winTitle');
  const winScoreDetailEl = document.getElementById('winScoreDetail');
  const nextLevelBtn = document.getElementById('nextLevelBtn');

  const summaryOverlayEl = document.getElementById('summaryOverlay');
  const summaryHighScoreEl = document.getElementById('summaryHighScore');
  const summaryScoreEl = document.getElementById('summaryScore');
  const summaryFailsEl = document.getElementById('summaryFails');
  const summaryTimeEl = document.getElementById('summaryTime');
  const resumeRunBtn = document.getElementById('resumeRunBtn');
  const confirmRestartBtn = document.getElementById('confirmRestartBtn');

  const dailyCompleteOverlayEl = document.getElementById('dailyCompleteOverlay');
  const dailyModeLabelEl = document.getElementById('dailyModeLabel');
  const dailyStreakValEl = document.getElementById('dailyStreakVal');
  const dailyScoreValEl = document.getElementById('dailyScoreVal');
  const dailyTimeValEl = document.getElementById('dailyTimeVal');
  const dailyCalMonthEl = document.getElementById('dailyCalMonth');
  const dailyCalGridEl = document.getElementById('dailyCalGrid');
  const dailyShareBtn = document.getElementById('dailyShareBtn');
  const dailyMainMenuBtn = document.getElementById('dailyMainMenuBtn');

  const timerSectionEl = document.getElementById('timerSection');
  const timerTextEl = document.getElementById('timerText');
  const timerFillEl = document.getElementById('timerFill');
  const pairsLifeSectionEl = document.getElementById('pairsLifeSection');
  const pairsLivesDotsEl = document.getElementById('pairsLivesDots');
  const filterPromptSectionEl = document.getElementById('filterPromptSection');
  const filterPromptDisplayEl = document.getElementById('filterPromptDisplay');
  const filterStreakDotsEl = document.getElementById('filterStreakDots');

  const menuToggleBtn = document.getElementById('menuToggleBtn');
  const menuDropdownEl = document.getElementById('menuDropdown');
  const homeCometCanvasEl = document.getElementById('homeCometCanvas');
  const homeMusicEl = document.getElementById('homeMusic');
  const gameMusicEl = document.getElementById('gameMusic');
  const sfxToggleBtn = document.getElementById('sfxToggleBtn');
  const musicToggleBtn = document.getElementById('musicToggleBtn');
  const resetAllBtn = document.getElementById('resetAllBtn');
  const mainMenuBtn = document.getElementById('mainMenuBtn');
  const paletteRybBtn = document.getElementById('paletteRybBtn');
  const paletteRgbBtn = document.getElementById('paletteRgbBtn');
  const colorblindToggleBtn = document.getElementById('colorblindToggleBtn');
  const colorblindMenuBadgeEl = document.getElementById('colorblindMenuBadge');

  const renderCache = {
    paletteKey: '',
    colorblindKey: '',
    hudKey: '',
    ruleKey: '',
    dotsKey: '',
    gridDimKey: '',
    homeSoundKey: ''
  };

  // --- Native Haptics Bridge ---
  function triggerHaptic(type = 'light') {
    if (!state.hapticsOn) return;
    const haptics = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
    if (haptics) {
      try {
        if (type === 'error' && haptics.notification) {
          haptics.notification({ type: 'ERROR' });
        } else if (type === 'success' && haptics.notification) {
          haptics.notification({ type: 'SUCCESS' });
        } else if (haptics.impact) {
          haptics.impact({ style: type === 'medium' ? 'MEDIUM' : 'LIGHT' });
        }
        return;
      } catch {
        // Fallback below
      }
    }
    if (navigator.vibrate) {
      if (type === 'error') navigator.vibrate([25, 35, 25]);
      else if (type === 'success') navigator.vibrate(18);
      else navigator.vibrate(8);
    }
  }

  // --- Score Popup & Achievement Toast ---
  let scorePopupTimer = null;
  function showScorePopup(text, tileIdx = null) {
    if (!scorePopupEl) return;
    if (scorePopupTimer) clearTimeout(scorePopupTimer);

    const tileEl = tileIdx !== null && gridBoardEl && gridBoardEl.children ? gridBoardEl.children[tileIdx] : null;
    if (tileEl && tileEl.offsetWidth > 0) {
      scorePopupEl.style.left = `${tileEl.offsetLeft + tileEl.offsetWidth * 0.5}px`;
      scorePopupEl.style.top = `${Math.max(4, tileEl.offsetTop - 10)}px`;
    } else {
      scorePopupEl.style.left = '50%';
      scorePopupEl.style.top = '12px';
    }

    scorePopupEl.textContent = text;
    scorePopupEl.classList.remove('hidden', 'score-popup-anim');
    if (typeof scorePopupEl.getAnimations === 'function') {
      scorePopupEl.getAnimations().forEach((a) => a.cancel());
    }
    if (typeof scorePopupEl.animate === 'function') {
      scorePopupEl.animate(
        [
          { opacity: 0, transform: 'translate(-50%, 6px) scale(0.9)' },
          { opacity: 1, transform: 'translate(-50%, 0px) scale(1.04)', offset: 0.2 },
          { opacity: 1, transform: 'translate(-50%, -18px) scale(1)', offset: 0.8 },
          { opacity: 0, transform: 'translate(-50%, -26px) scale(0.95)' }
        ],
        { duration: 850, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
      );
    } else {
      scorePopupEl.classList.add('score-popup-anim');
    }
    scorePopupTimer = setTimeout(() => {
      scorePopupEl.classList.add('hidden');
    }, 860);
  }

  let toastTimer = null;
  function showAchievementToast(title) {
    if (!achievementToastEl) return;
    if (toastTimer) clearTimeout(toastTimer);
    achievementToastTitleEl.textContent = title;
    achievementToastEl.classList.remove('hidden');
    toastTimer = setTimeout(() => {
      achievementToastEl.classList.add('hidden');
    }, 2800);
  }

  function unlockAchievement(id) {
    if (state.unlockedAchievements.has(id)) return;
    const meta = ACHIEVEMENTS.find((a) => a.id === id);
    if (!meta) return;
    state.unlockedAchievements.add(id);
    saveSettingsStorage();
    showAchievementToast(meta.title);
  }

  function evaluateAchievements(clearedLevel = false) {
    if (clearedLevel) unlockAchievement('first_win');
    if (computeDailyStreak(state.dailyStorage.completedDates) >= 3) unlockAchievement('daily_3');
    if (state.modeProgress.invasion.bestLevel >= 10) unlockAchievement('invasion_10');
    if (state.modeProgress.waldo.bestLevel >= 10) unlockAchievement('waldo_10');
    if (state.modeProgress.react.highScore >= 3000) unlockAchievement('react_3k');
    if (state.playedModes.size >= GAME_MODES.length) unlockAchievement('all_modes');
  }

  // --- Web Audio API SFX + Gapless Dual-Track Music Engine ---
  let audioCtx = null;
  let hasUserGesture = false;
  const canUseWebAudioFetch =
    typeof window !== 'undefined' &&
    window.location &&
    window.location.protocol !== 'file:' &&
    typeof fetch === 'function';

  function getAudioContext(createIfMissing = true) {
    try {
      if (!audioCtx && createIfMissing) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === 'suspended' && hasUserGesture) {
        audioCtx.resume().then(() => {
          homeMusicCh.decodeBytesIfReady();
          gameMusicCh.decodeBytesIfReady();
          syncMusic();
        }).catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function ensureAudio() {
    if (!state.sfxOn) return null;
    return getAudioContext(true);
  }

  function createMusicChannel(url, fallbackEl, baseVolume) {
    const ch = {
      url,
      fallbackEl,
      baseVolume,
      useWebAudio: canUseWebAudioFetch,
      rawBytes: null,
      rawLoading: false,
      buffer: null,
      decoding: false,
      source: null,
      gainNode: null,
      playing: false,
      currentRate: 1.0,
      startedAt: 0,
      pauseOffset: 0,
      fallbackUnavailable: false
    };

    if (fallbackEl) {
      fallbackEl.addEventListener('error', () => {
        ch.fallbackUnavailable = true;
      });
    }

    const decodeBytesIfReady = () => {
      if (!ch.useWebAudio || ch.buffer || ch.decoding || !ch.rawBytes) return;
      const ctx = getAudioContext(false);
      if (!ctx) return;
      ch.decoding = true;
      const copy = ch.rawBytes.slice(0);
      ctx.decodeAudioData(copy)
        .then((decoded) => {
          ch.buffer = decoded;
          ch.rawBytes = null;
          ch.decoding = false;
          syncMusic();
        })
        .catch(() => {
          ch.decoding = false;
          ch.useWebAudio = false;
          syncMusic();
        });
    };

    const preload = () => {
      if (!ch.useWebAudio || ch.buffer || ch.rawBytes || ch.rawLoading) return;
      ch.rawLoading = true;
      fetch(ch.url)
        .then((res) => {
          if (!res.ok) throw new Error('Audio fetch failed');
          return res.arrayBuffer();
        })
        .then((ab) => {
          ch.rawBytes = ab;
          ch.rawLoading = false;
          decodeBytesIfReady();
        })
        .catch(() => {
          ch.rawLoading = false;
          ch.useWebAudio = false;
          syncMusic();
        });
    };

    const stop = () => {
      if (ch.playing && ch.source && audioCtx) {
        if (ch.buffer && ch.buffer.duration > 0) {
          const elapsed = (audioCtx.currentTime - ch.startedAt) * ch.currentRate;
          ch.pauseOffset = (ch.pauseOffset + elapsed) % ch.buffer.duration;
        }
        try {
          ch.source.stop();
          ch.source.disconnect();
        } catch {
          // Ignore already stopped
        }
      }
      ch.source = null;
      ch.playing = false;

      if (ch.fallbackEl && !ch.fallbackEl.paused) {
        ch.fallbackEl.pause();
      }
    };

    const play = (rate = 1.0) => {
      if (ch.useWebAudio) {
        if (ch.fallbackEl && !ch.fallbackEl.paused) ch.fallbackEl.pause();
        const ctx = getAudioContext(false);
        if (!ctx || ctx.state !== 'running') return;
        if (!ch.buffer) {
          if (!ch.rawBytes) preload();
          else decodeBytesIfReady();
          return;
        }
        if (!ch.gainNode) {
          ch.gainNode = ctx.createGain();
          ch.gainNode.gain.value = ch.baseVolume;
          ch.gainNode.connect(ctx.destination);
        }
        if (!ch.playing) {
          const src = ctx.createBufferSource();
          src.buffer = ch.buffer;
          src.loop = true;
          src.playbackRate.value = rate;
          src.connect(ch.gainNode);
          const offset = ch.buffer.duration > 0 ? ch.pauseOffset % ch.buffer.duration : 0;
          src.start(0, offset);
          ch.source = src;
          ch.startedAt = ctx.currentTime;
          ch.currentRate = rate;
          ch.playing = true;
        } else if (ch.source && Math.abs(ch.currentRate - rate) > 0.001) {
          const elapsed = (ctx.currentTime - ch.startedAt) * ch.currentRate;
          if (ch.buffer.duration > 0) {
            ch.pauseOffset = (ch.pauseOffset + elapsed) % ch.buffer.duration;
          }
          ch.startedAt = ctx.currentTime;
          ch.source.playbackRate.setValueAtTime(rate, ctx.currentTime);
          ch.currentRate = rate;
        }
      } else if (ch.fallbackEl && !ch.fallbackUnavailable) {
        ch.fallbackEl.volume = ch.baseVolume;
        ch.fallbackEl.preservesPitch = true;
        if (Math.abs(ch.fallbackEl.playbackRate - rate) > 0.001) {
          ch.fallbackEl.playbackRate = rate;
        }
        if (ch.fallbackEl.paused) {
          ch.fallbackEl.play().catch(() => {});
        }
      }
    };

    return { preload, decodeBytesIfReady, play, stop };
  }

  const homeMusicCh = createMusicChannel('assets/audio/coin-op_comfort.m4a', homeMusicEl, 0.16);
  const gameMusicCh = createMusicChannel('assets/audio/game-music.m4a', gameMusicEl, 0.16);

  function playTone(freq, duration = 0.14, type = 'sine', gainVal = 0.22, delaySec = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startAt = ctx.currentTime + delaySec;
      const attackEnd = startAt + 0.006;
      const stopAt = startAt + duration + 0.015;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(gainVal, attackEnd);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(startAt);
      osc.stop(stopAt);
    } catch {
      // Ignore audio errors
    }
  }

  function playFlashChord() {
    playTone(392.0, 0.18, 'triangle', 0.18, 0);
    playTone(523.25, 0.20, 'triangle', 0.18, 0.055);
  }

  function playMatchSound() {
    playTone(523.25, 0.12, 'triangle', 0.20, 0);
    playTone(659.25, 0.16, 'triangle', 0.20, 0.065);
  }

  function playErrorSound() {
    playTone(170, 0.22, 'sawtooth', 0.18, 0);
  }

  function playWinSound() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      playTone(notes[i], 0.22, 'triangle', 0.20, i * 0.08);
    }
  }

  function getGameMusicRate(lvl) {
    const clamped = Math.min(30, Math.max(1, lvl));
    return Number((1.0 + ((clamped - 1) / 29) * 1.5).toFixed(3));
  }

  function syncMusic() {
    const hidden = state.isAppPaused || document.hidden;
    const shouldPlayHome =
      !hidden &&
      (state.screen === 'title' || state.screen === 'landing' || state.screen === 'practice' || state.screen === 'stats') &&
      state.musicOn;

    const activeLvl = getActiveLevelNumber();
    const rate = getGameMusicRate(activeLvl);
    const shouldPlayGame =
      !hidden &&
      state.screen === 'game' &&
      state.musicOn &&
      !state.isGameOver &&
      !state.isSummaryOpen;

    if (shouldPlayHome) {
      homeMusicCh.play(1.0);
    } else {
      homeMusicCh.stop();
    }

    if (shouldPlayGame) {
      gameMusicCh.play(rate);
    } else {
      gameMusicCh.stop();
    }

    if (homeSoundToggleBtn) {
      const k = state.musicOn ? 'on' : 'off';
      if (renderCache.homeSoundKey !== k) {
        renderCache.homeSoundKey = k;
        homeSoundToggleBtn.innerHTML = state.musicOn ? NOTE_ON_ICON : NOTE_OFF_ICON;
        homeSoundToggleBtn.setAttribute('aria-label', state.musicOn ? 'Mute music' : 'Unmute music');
        homeSoundToggleBtn.title = state.musicOn ? 'Music on (click to mute)' : 'Music muted (click to unmute)';
      }
    }
  }

  // --- Menu, Settings & Navigation ---
  function setMenuOpen(open) {
    state.isMenuOpen = open;
    menuDropdownEl.classList.toggle('hidden', !open);
    menuToggleBtn.setAttribute('aria-expanded', String(open));
  }

  function setSettingsOpen(open) {
    state.isSettingsOpen = open;
    settingsOverlayEl.classList.toggle('hidden', !open);
    if (open) renderSettingsModal();
  }

  function renderSettingsModal() {
    const onCls = 'bg-indigo-600 border-indigo-400 text-white';
    const offCls = 'bg-slate-800 border-slate-700 text-slate-400';

    settingsMusicBtn.className = `py-2.5 px-2 rounded-xl border text-xs font-semibold transition-colors ${state.musicOn ? onCls : offCls}`;
    settingsMusicBtn.textContent = `Music: ${state.musicOn ? 'On' : 'Off'}`;

    settingsSfxBtn.className = `py-2.5 px-2 rounded-xl border text-xs font-semibold transition-colors ${state.sfxOn ? onCls : offCls}`;
    settingsSfxBtn.textContent = `SFX: ${state.sfxOn ? 'On' : 'Off'}`;

    settingsHapticsBtn.className = `py-2.5 px-2 rounded-xl border text-xs font-semibold transition-colors ${state.hapticsOn ? onCls : offCls}`;
    settingsHapticsBtn.textContent = `Haptics: ${state.hapticsOn ? 'On' : 'Off'}`;

    const palActive = 'py-2 px-3 rounded-lg text-xs font-semibold transition-colors bg-indigo-600 text-white shadow-sm';
    const palIdle = 'py-2 px-3 rounded-lg text-xs font-semibold transition-colors text-slate-400 hover:text-slate-200';
    settingsRybBtn.className = state.paletteKey === 'RYB' ? palActive : palIdle;
    settingsRgbBtn.className = state.paletteKey === 'RGB' ? palActive : palIdle;

    settingsColorblindBtn.className = `w-full py-2.5 px-3.5 rounded-xl border text-xs font-semibold transition-colors flex items-center justify-between ${state.colorblindMode ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300' : 'bg-slate-800 border-slate-700 text-slate-200'}`;
    settingsColorblindBadgeEl.textContent = state.colorblindMode ? 'On' : 'Off';
  }

  let titleAnimRaf = null;
  let titleAutoTimer = null;

  function stopTitleAnimation() {
    if (titleAnimRaf !== null) {
      cancelAnimationFrame(titleAnimRaf);
      titleAnimRaf = null;
    }
    if (titleAutoTimer !== null) {
      clearTimeout(titleAutoTimer);
      titleAutoTimer = null;
    }
  }

  function showScreen(screenName) {
    state.screen = screenName;
    setMenuOpen(false);
    setSettingsOpen(false);
    if (screenName !== 'title') {
      stopTitleAnimation();
    }
    titleViewEl.classList.toggle('hidden', screenName !== 'title');
    landingViewEl.classList.toggle('hidden', screenName !== 'landing');
    statsViewEl.classList.toggle('hidden', screenName !== 'stats');
    practiceViewEl.classList.toggle('hidden', screenName !== 'practice');
    gameViewEl.classList.toggle('hidden', screenName !== 'game');

    if (screenName !== 'game') {
      clearTimers();
    } else if (state.musicOn) {
      gameMusicCh.preload();
    }

    if (screenName === 'landing') {
      renderLanding();
      if (state.musicOn) gameMusicCh.preload();
    } else if (screenName === 'stats') {
      renderStats();
    } else if (screenName === 'practice') {
      renderPracticeView();
    }
    syncMusic();
    syncHomeComets();
  }

  // --- Optimized Comet Canvas ---
  let cometRafId = null;
  let comets = [];
  let lastCometTime = 0;
  let cometCtx = null;
  let cometW = 0;
  let cometH = 0;
  const TRAIL_LEN = 9;
  const JITTER_LUT = new Float32Array([
    -0.48, 0.36, -0.18, 0.54, -0.52, 0.22, -0.12, 0.44,
    0.31, -0.42, 0.14, -0.35, 0.49, -0.26, 0.08, -0.57
  ]);
  const cometSprites = { RYB: null, RGB: null };

  function buildCometSprites(paletteKey, dpr) {
    const palette = PALETTES[paletteKey];
    const pad = 12;
    const tileSize = 9.5;
    const logicalBox = tileSize + pad * 2;
    const pxBox = Math.ceil(logicalBox * dpr);

    return palette.map((c) => {
      const off = document.createElement('canvas');
      off.width = pxBox;
      off.height = pxBox;
      const octx = off.getContext('2d');
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);
      octx.globalAlpha = 0.88;
      octx.shadowColor = c.glow;
      octx.shadowBlur = 10;
      octx.fillStyle = c.hex;
      octx.beginPath();
      if (octx.roundRect) {
        octx.roundRect(pad, pad, tileSize, tileSize, 2);
      } else {
        octx.rect(pad, pad, tileSize, tileSize);
      }
      octx.fill();
      return { canvas: off, pad, logicalBox };
    });
  }

  function ensureCometSprites(paletteKey) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (!cometSprites[paletteKey] || cometSprites[paletteKey].dpr !== dpr) {
      cometSprites[paletteKey] = {
        dpr,
        items: buildCometSprites(paletteKey, dpr)
      };
    }
    return cometSprites[paletteKey].items;
  }

  function resizeCometCanvas() {
    if (!homeCometCanvasEl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cometW = window.innerWidth;
    cometH = window.innerHeight;
    homeCometCanvasEl.width = Math.floor(cometW * dpr);
    homeCometCanvasEl.height = Math.floor(cometH * dpr);
    cometCtx = homeCometCanvasEl.getContext('2d');
    if (cometCtx) cometCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ensureCometSprites(state.paletteKey);
  }

  function resetComet(c, w, h, startOnScreen) {
    const sprites = ensureCometSprites(state.paletteKey);
    c.x = Math.random() * w;
    c.y = startOnScreen ? Math.random() * h : -20 - Math.random() * 40;
    c.vx = (Math.random() - 0.5) * 28;
    c.vy = 95 + Math.random() * 110;
    c.spriteIdx = Math.floor(Math.random() * sprites.length);
    c.tHead = 0;
    c.tLen = 0;
    c.jPhase = Math.floor(Math.random() * 16);
    return c;
  }

  function createComet(w, h, startOnScreen) {
    const c = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      spriteIdx: 0,
      jPhase: 0,
      tx: new Float32Array(TRAIL_LEN),
      ty: new Float32Array(TRAIL_LEN),
      tHead: 0,
      tLen: 0
    };
    return resetComet(c, w, h, startOnScreen);
  }

  function stopHomeComets() {
    if (cometRafId !== null) {
      cancelAnimationFrame(cometRafId);
      cometRafId = null;
    }
  }

  function syncHomeComets() {
    if (!homeCometCanvasEl) return;
    const shouldRun = state.screen === 'landing' && !state.isAppPaused && !document.hidden;
    homeCometCanvasEl.classList.toggle('hidden', state.screen !== 'landing');

    if (!shouldRun) {
      stopHomeComets();
      if (state.screen !== 'landing') {
        comets.length = 0;
      }
      return;
    }

    if (cometRafId !== null) return;
    resizeCometCanvas();
    if (comets.length === 0) {
      for (let i = 0; i < 14; i++) {
        comets.push(createComet(cometW, cometH, true));
      }
    }
    lastCometTime = performance.now();

    const step = (now) => {
      if (state.screen !== 'landing' || state.isAppPaused || document.hidden) {
        cometRafId = null;
        return;
      }
      const dt = Math.min(0.05, (now - lastCometTime) / 1000);
      lastCometTime = now;

      if (!cometCtx) return;
      const sprites = ensureCometSprites(state.paletteKey);
      cometCtx.clearRect(0, 0, cometW, cometH);

      if (comets.length < 18 && Math.random() < 0.14) {
        comets.push(createComet(cometW, cometH, false));
      }

      cometCtx.fillStyle = '#ffffff';
      const framePhase = ((now * 0.02) | 0) & 15;
      for (let i = 0; i < comets.length; i++) {
        const c = comets[i];
        c.tHead = (c.tHead - 1 + TRAIL_LEN) % TRAIL_LEN;
        c.tx[c.tHead] = c.x + 4.75;
        c.ty[c.tHead] = c.y + 4.75;
        if (c.tLen < TRAIL_LEN) c.tLen += 1;

        c.x += c.vx * dt;
        c.y += c.vy * dt;

        for (let t = 0; t < c.tLen; t++) {
          const idx = (c.tHead + t) % TRAIL_LEN;
          const ratio = 1 - (t + 1) / (c.tLen + 1);
          const cubeSize = Math.max(2, 5 * ratio);
          const half = cubeSize * 0.5;
          const jitter = JITTER_LUT[(c.jPhase + framePhase + t) & 15];
          cometCtx.globalAlpha = 0.55 * ratio;
          cometCtx.fillRect(
            c.tx[idx] - half + jitter,
            c.ty[idx] - half,
            cubeSize,
            cubeSize
          );
        }

        const sp = sprites[c.spriteIdx % sprites.length];
        cometCtx.globalAlpha = 1;
        cometCtx.drawImage(sp.canvas, c.x - sp.pad, c.y - sp.pad, sp.logicalBox, sp.logicalBox);

        if (c.y > cometH + 40) {
          resetComet(c, cometW, cometH, false);
        }
      }

      cometRafId = requestAnimationFrame(step);
    };

    cometRafId = requestAnimationFrame(step);
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (state.screen !== 'landing') return;
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      if (state.screen === 'landing') resizeCometCanvas();
    }, 100);
  });

  // --- Landing, Stats & Practice ---
  function renderLanding() {
    const todayKey = getTodayKey();
    const dailyModeId = getDailyModeId(todayKey);
    const dailyMeta = getModeMeta(dailyModeId);
    const dailyDone = state.dailyStorage.completedDates.includes(todayKey);
    const dailyStreak = computeDailyStreak(state.dailyStorage.completedDates);

    dailyBtnBadgeEl.textContent = dailyDone ? '✓ Done' : `${dailyMeta.name} · Lv. 5`;
    dailyBtnBadgeEl.className = `text-[11px] font-semibold px-2 py-0.5 rounded-md ${
      dailyDone ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
    }`;
    dailyBtnSubEl.textContent = `Fixed daily Lv. 5 puzzle · 🔥 ${dailyStreak} day streak`;

    const frag = document.createDocumentFragment();
    GAME_MODES.forEach((m) => {
      const mp = getModeProgress(m.id);
      const isCurrent = state.mode === m.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.modeId = m.id;
      btn.className = `w-full text-left p-3.5 rounded-2xl border transition-colors flex items-center justify-between gap-3 ${
        isCurrent
          ? 'bg-slate-900 border-indigo-500/60 hover:bg-slate-800/90'
          : 'bg-slate-900/80 border-slate-800 hover:bg-slate-800/80'
      }`;
      const resumeLabel = mp.level > 1 || mp.score > 0 ? `Resume Lv. ${mp.level}` : `Lv. ${mp.level}`;
      btn.innerHTML = `
        <div>
          <div class="flex items-center gap-2">
            <span class="text-sm font-bold text-white">${m.name}</span>
            <span class="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-800 text-indigo-300">${resumeLabel}</span>
          </div>
          <p class="text-xs text-slate-400 mt-0.5">${m.description}</p>
        </div>`;
      frag.appendChild(btn);
    });
    modeCardsContainerEl.replaceChildren(frag);
  }

  modeCardsContainerEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mode-id]');
    if (!btn) return;
    const modeId = btn.dataset.modeId;
    state.isDailyChallenge = false;
    state.isPracticeMode = false;
    state.mode = modeId;
    if (modeId === 'filter') state.filterLives = 3;
    if (modeId === 'react') {
      const mp = getModeProgress('react');
      state.reactLives = mp.reactLives;
      state.reactGridTier = mp.reactGridTier;
      state.reactHitsInGrid = mp.reactHitsInGrid;
      state.reactTapsInLevel = mp.reactTapsInLevel;
    }
    state.playedModes.add(modeId);
    saveSettingsStorage();
    evaluateAchievements(false);
    showScreen('game');
    initLevel();
  });

  function renderStats() {
    const achFrag = document.createDocumentFragment();
    ACHIEVEMENTS.forEach((a) => {
      const unlocked = state.unlockedAchievements.has(a.id);
      const badge = document.createElement('div');
      badge.className = `rounded-xl p-3 border flex flex-col gap-1 ${
        unlocked
          ? 'bg-amber-500/10 border-amber-400/40 text-white'
          : 'bg-slate-900/80 border-slate-800 text-slate-500'
      }`;
      badge.innerHTML = `
        <div class="flex items-center justify-between gap-1">
          <span class="text-xs font-bold ${unlocked ? 'text-amber-300' : 'text-slate-400'}">${a.title}</span>
          <span class="text-xs">${unlocked ? '🏆' : '🔒'}</span>
        </div>
        <p class="text-[11px] ${unlocked ? 'text-slate-300' : 'text-slate-500'}">${a.desc}</p>`;
      achFrag.appendChild(badge);
    });
    achievementsContainerEl.replaceChildren(achFrag);

    const frag = document.createDocumentFragment();
    GAME_MODES.forEach((m) => {
      const mp = getModeProgress(m.id);
      const card = document.createElement('div');
      card.className = 'bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3';
      card.innerHTML = `
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-base font-bold text-white">${m.name}</h2>
            <p class="text-xs text-slate-400">${m.objective}</p>
          </div>
          <span class="px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-400/30 text-xs font-bold text-indigo-300">
            Lv. ${mp.level}
          </span>
        </div>
        <div class="grid grid-cols-3 gap-2 text-center">
          <div class="bg-slate-950/70 border border-slate-800/80 rounded-xl p-2">
            <div class="text-[11px] text-slate-400">Best Lv.</div>
            <div class="text-sm font-bold text-emerald-400">${mp.bestLevel}</div>
          </div>
          <div class="bg-slate-950/70 border border-slate-800/80 rounded-xl p-2">
            <div class="text-[11px] text-slate-400">High Score</div>
            <div class="text-sm font-bold text-amber-300 tabular-nums">${mp.highScore.toLocaleString()}</div>
          </div>
          <div class="bg-slate-950/70 border border-slate-800/80 rounded-xl p-2">
            <div class="text-[11px] text-slate-400">Run Fails</div>
            <div class="text-sm font-bold text-rose-400 tabular-nums">${mp.totalFails}</div>
          </div>
        </div>`;
      frag.appendChild(card);
    });
    statsCardsContainerEl.replaceChildren(frag);
  }

  function renderPracticeView() {
    const modeFrag = document.createDocumentFragment();
    GAME_MODES.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.practiceMode = m.id;
      const active = state.practiceModeId === m.id;
      btn.className = `py-2 px-2 rounded-xl border text-xs font-bold transition-colors ${
        active
          ? 'bg-indigo-600 border-indigo-400 text-white'
          : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
      }`;
      btn.textContent = m.name;
      modeFrag.appendChild(btn);
    });
    practiceModePillsEl.replaceChildren(modeFrag);

    const presets = PRACTICE_PRESETS[state.practiceModeId] || PRACTICE_PRESETS.invasion;
    if (!presets.some((p) => p.level === state.practiceLevel)) {
      state.practiceLevel = presets[0].level;
    }

    const gridFrag = document.createDocumentFragment();
    presets.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.practiceLevel = String(p.level);
      const active = state.practiceLevel === p.level;
      btn.className = `py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
        active
          ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200'
          : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:bg-slate-800'
      }`;
      btn.textContent = p.label;
      gridFrag.appendChild(btn);
    });
    practiceGridButtonsEl.replaceChildren(gridFrag);
  }

  practiceModePillsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-practice-mode]');
    if (!btn) return;
    state.practiceModeId = btn.dataset.practiceMode;
    renderPracticeView();
  });

  practiceGridButtonsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-practice-level]');
    if (!btn) return;
    state.practiceLevel = Number(btn.dataset.practiceLevel) || 1;
    renderPracticeView();
  });

  startPracticeBtn.addEventListener('click', () => {
    state.isDailyChallenge = false;
    state.isPracticeMode = true;
    state.mode = state.practiceModeId;
    state.practiceScore = 0;
    if (state.mode === 'filter') state.filterLives = 3;
    if (state.mode === 'react') {
      state.reactLives = 3;
      state.reactGridTier = 0;
      state.reactHitsInGrid = 0;
      state.reactTapsInLevel = 0;
    }
    showScreen('game');
    initLevel();
  });

  // --- Utilities & Timers ---
  function shuffle(arr, rng = Math.random) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    if (mins === 0) return `${secs}s`;
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }

  function triggerBoardShake() {
    if (typeof gridBoardEl.animate === 'function') {
      gridBoardEl.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-7px)', offset: 0.2 },
          { transform: 'translateX(7px)', offset: 0.4 },
          { transform: 'translateX(-5px)', offset: 0.6 },
          { transform: 'translateX(5px)', offset: 0.8 },
          { transform: 'translateX(0)' }
        ],
        { duration: 340, easing: 'ease-in-out' }
      );
    }
  }

  function stopReactLoops() {
    if (state.reactSpawnTimer !== null) {
      clearInterval(state.reactSpawnTimer);
      state.reactSpawnTimer = null;
    }
    if (state.reactPruneTimer !== null) {
      clearInterval(state.reactPruneTimer);
      state.reactPruneTimer = null;
    }
  }

  function clearTimers() {
    state.flashTimers.forEach((id) => clearTimeout(id));
    state.flashTimers = [];
    state.pulseTileIdx = -1;
    state.pausedCountdownRemainingMs = null;
    stopCountdown();
    stopReactLoops();
  }

  function stopCountdown() {
    if (state.countdownRaf !== null) {
      cancelAnimationFrame(state.countdownRaf);
      state.countdownRaf = null;
    }
    timerSectionEl.classList.remove('timer-urgent');
  }

  function resetTimerDisplay() {
    const cfg = getLevelConfig(getActiveLevelNumber());
    if (state.mode !== 'invasion' && state.mode !== 'filter' && state.mode !== 'react') {
      timerSectionEl.classList.add('hidden');
      timerSectionEl.classList.remove('timer-urgent');
      return;
    }

    timerSectionEl.classList.remove('hidden', 'timer-urgent');
    timerTextEl.textContent = `${cfg.timeSec.toFixed(1)}s`;
    timerFillEl.style.transform = 'scaleX(1)';
    timerFillEl.className = TIMER_CLS_GREEN;
  }

  function runCountdownLoop() {
    stopCountdown();
    const tick = (now) => {
      if (
        state.isAppPaused ||
        document.hidden ||
        state.screen !== 'game' ||
        state.isFlashing ||
        state.isGameOver ||
        state.isSummaryOpen ||
        (state.mode !== 'invasion' && state.mode !== 'filter' && state.mode !== 'react')
      ) {
        stopCountdown();
        return;
      }

      const remainingMs = Math.max(0, state.countdownDeadline - now);
      const ratio = state.countdownDurationMs > 0 ? remainingMs / state.countdownDurationMs : 0;
      const pct = ratio * 100;

      const nextText = `${(remainingMs / 1000).toFixed(1)}s`;
      if (timerTextEl.textContent !== nextText) {
        timerTextEl.textContent = nextText;
      }
      timerFillEl.style.transform = `scaleX(${ratio.toFixed(4)})`;

      const nextColorClass = pct > 50 ? TIMER_CLS_GREEN : (pct > 25 ? TIMER_CLS_AMBER : TIMER_CLS_RED);
      if (timerFillEl.className !== nextColorClass) {
        timerFillEl.className = nextColorClass;
      }

      const urgent = remainingMs > 0 && remainingMs <= 1500;
      timerSectionEl.classList.toggle('timer-urgent', urgent);

      if (remainingMs <= 0) {
        stopCountdown();
        handleFailure();
        return;
      }

      state.countdownRaf = requestAnimationFrame(tick);
    };

    state.countdownRaf = requestAnimationFrame(tick);
  }

  function startCountdown(customRemainingMs = null) {
    stopCountdown();
    if (
      state.isAppPaused ||
      document.hidden ||
      state.screen !== 'game' ||
      (state.mode !== 'invasion' && state.mode !== 'filter' && state.mode !== 'react') ||
      state.isFlashing ||
      state.isGameOver ||
      state.isSummaryOpen
    ) {
      return;
    }

    if (customRemainingMs !== null) {
      state.countdownDeadline = performance.now() + Math.max(0, customRemainingMs);
    } else {
      const cfg = getLevelConfig(getActiveLevelNumber());
      state.countdownDurationMs = cfg.timeSec * 1000;
      state.countdownDeadline = performance.now() + state.countdownDurationMs;
    }
    state.pausedCountdownRemainingMs = null;
    runCountdownLoop();
  }

  // --- Board Builders ---
  function buildEqualPool(totalTiles, palette, rng = Math.random) {
    const base = Math.floor(totalTiles / 3);
    const remainder = totalTiles % 3;
    const remainderOrder = shuffle([0, 1, 2], rng);
    const counts = {
      [palette[0].key]: base,
      [palette[1].key]: base,
      [palette[2].key]: base
    };

    for (let i = 0; i < remainder; i++) {
      counts[palette[remainderOrder[i]].key] += 1;
    }

    const pool = [];
    palette.forEach((p) => {
      for (let i = 0; i < counts[p.key]; i++) {
        pool.push(p);
      }
    });

    return shuffle(pool, rng);
  }

  function buildPairsBoard(totalTiles, palette, rng = Math.random) {
    const hasCenterSpacer = totalTiles % 2 === 1;
    const playableTiles = hasCenterSpacer ? totalTiles - 1 : totalTiles;
    const numPairs = playableTiles / 2;
    const base = Math.floor(numPairs / 3);
    const remainder = numPairs % 3;
    const colorOrder = shuffle([0, 1, 2], rng);

    const pairsPerColor = [base, base, base];
    for (let i = 0; i < remainder; i++) {
      pairsPerColor[colorOrder[i]] += 1;
    }

    const deck = [];
    palette.forEach((colorObj, cIdx) => {
      const k = pairsPerColor[cIdx];
      const chosenSymbols = shuffle(SYMBOLS, rng).slice(0, k);
      chosenSymbols.forEach((symObj) => {
        deck.push({ color: colorObj, symbol: symObj });
        deck.push({ color: colorObj, symbol: symObj });
      });
    });

    const shuffled = shuffle(deck, rng);
    const colors = new Array(totalTiles).fill(null);
    const symbols = new Array(totalTiles).fill(null);
    const centerIdx = hasCenterSpacer ? Math.floor(totalTiles / 2) : -1;

    let ptr = 0;
    for (let i = 0; i < totalTiles; i++) {
      if (i === centerIdx) continue;
      colors[i] = shuffled[ptr].color;
      symbols[i] = shuffled[ptr].symbol;
      ptr += 1;
    }

    return { colors, symbols };
  }

  function tileMatchesFilter(colorObj, symObj, rule) {
    if (!rule || !colorObj) return false;
    let baseMatch = true;
    if (rule.colorKey && colorObj.key !== rule.colorKey) baseMatch = false;
    if (rule.symbolId && (!symObj || symObj.id !== rule.symbolId)) baseMatch = false;
    return rule.negated ? !baseMatch : baseMatch;
  }

  function buildFilterRule(cols, rows, palette, forceNegated = null, rng = Math.random) {
    const minDim = Math.min(cols, rows);
    const useStroop = minDim >= 4;
    const canNegate = minDim >= 6;

    const targetColor = palette[Math.floor(rng() * palette.length)];
    const targetSymbol = SYMBOLS[Math.floor(rng() * SYMBOLS.length)];
    const negated = canNegate ? (forceNegated !== null ? forceNegated : rng() < 0.45) : false;

    let textColorHex = '#f8fafc';
    if (useStroop) {
      const others = palette.filter((p) => p.key !== targetColor.key);
      textColorHex = others[Math.floor(rng() * others.length)].hex;
    }

    let colorKey = targetColor.key;
    let colorName = targetColor.name.toUpperCase();
    let symbolObj = targetSymbol;

    if (canNegate && negated && rng() < 0.4) {
      if (rng() < 0.5) {
        colorKey = null;
        colorName = '';
      } else {
        symbolObj = null;
      }
    }

    return {
      colorKey,
      colorName,
      symbolId: symbolObj ? symbolObj.id : null,
      symbolObj,
      negated,
      textColorHex
    };
  }

  function pickFilter1UpIdx(totalTiles, rule, colors, symbols, rng = Math.random) {
    const matchingIndices = [];
    for (let i = 0; i < totalTiles; i++) {
      if (tileMatchesFilter(colors[i], symbols[i] || null, rule)) {
        matchingIndices.push(i);
      }
    }
    const candidates = [];
    for (let i = 0; i < totalTiles; i++) {
      if (matchingIndices.length <= 1 && matchingIndices.includes(i)) continue;
      candidates.push(i);
    }
    if (candidates.length === 0) return -1;
    return candidates[Math.floor(rng() * candidates.length)];
  }

  function buildFilterBoard(totalTiles, cols, rows, palette, rule, rng = Math.random) {
    const colors = buildEqualPool(totalTiles, palette, rng);
    const symbols = Array.from({ length: totalTiles }, () => SYMBOLS[Math.floor(rng() * SYMBOLS.length)]);

    const hasMatch = colors.some((c, idx) => tileMatchesFilter(c, symbols[idx] || null, rule));
    if (!hasMatch) {
      const fixIdx = Math.floor(rng() * totalTiles);
      if (!rule.negated) {
        if (rule.colorKey) {
          colors[fixIdx] = palette.find((p) => p.key === rule.colorKey) || colors[fixIdx];
        }
        if (rule.symbolId) {
          symbols[fixIdx] = rule.symbolObj;
        }
      } else {
        if (rule.colorKey) {
          const others = palette.filter((p) => p.key !== rule.colorKey);
          colors[fixIdx] = others[Math.floor(rng() * others.length)];
        }
        if (rule.symbolId) {
          const otherSyms = SYMBOLS.filter((s) => s.id !== rule.symbolId);
          symbols[fixIdx] = otherSyms[Math.floor(rng() * otherSyms.length)];
        }
      }
    }
    return { colors, symbols };
  }

  function buildReactRule(lvl, cols, rows, palette) {
    const useStroop = lvl >= 3;
    const useSymbols = lvl >= 2;
    const canNegate = lvl >= 6;

    const targetColor = palette[Math.floor(Math.random() * palette.length)];
    const targetSymbol = useSymbols ? SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)] : null;
    const negated = canNegate ? Math.random() < 0.35 : false;

    let textColorHex = '#f8fafc';
    if (useStroop) {
      const others = palette.filter((p) => p.key !== targetColor.key);
      textColorHex = others[Math.floor(Math.random() * others.length)].hex;
    }

    let colorKey = targetColor.key;
    let colorName = targetColor.name.toUpperCase();
    let symbolObj = targetSymbol;

    if (useSymbols && negated && Math.random() < 0.45) {
      if (Math.random() < 0.5) {
        colorKey = null;
        colorName = '';
      } else {
        symbolObj = null;
      }
    }

    return {
      colorKey,
      colorName,
      symbolId: symbolObj ? symbolObj.id : null,
      symbolObj,
      negated,
      textColorHex
    };
  }

  function animateReactSpawn(idx) {
    const btn = gridBoardEl.children[idx];
    if (!btn || typeof btn.animate !== 'function') return;
    btn.animate(
      [
        { transform: 'scale(0.72) rotate(-2.5deg)' },
        { transform: 'scale(1.06) rotate(2deg)', offset: 0.45 },
        { transform: 'scale(0.98) rotate(-1deg)', offset: 0.75 },
        { transform: 'scale(1) rotate(0deg)' }
      ],
      { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
  }

  function startReactLoops(skipInitialSpawn = false) {
    stopReactLoops();
    if (state.isAppPaused || document.hidden || state.screen !== 'game' || state.mode !== 'react' || state.isGameOver || state.isSummaryOpen) return;

    const activeLvl = getActiveLevelNumber();
    const cfg = getLevelConfig(activeLvl);
    const totalTiles = cfg.cols * cfg.rows;
    const palette = PALETTES[state.paletteKey];

    const clampedLvl = Math.min(30, Math.max(1, activeLvl));
    const lvlLog = (Math.log(clampedLvl) / Math.log(30)) * 0.5;
    const spawnIntervalMs = Math.round(750 - (750 - 320) * lvlLog);
    const tileLifeMs = Math.round(3200 - (3200 - 1200) * lvlLog);

    const spawnOne = () => {
      if (state.isAppPaused || document.hidden || state.screen !== 'game' || state.mode !== 'react' || state.isGameOver || state.isSummaryOpen) {
        stopReactLoops();
        return;
      }
      const emptyIndices = [];
      for (let i = 0; i < totalTiles; i++) {
        if (!state.reactActiveTiles.has(i)) emptyIndices.push(i);
      }
      if (emptyIndices.length === 0) return;

      const idx = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
      let hasMatchingOnBoard = false;
      for (const t of state.reactActiveTiles.values()) {
        if (tileMatchesFilter(t.color, t.symbol, state.filterRule)) {
          hasMatchingOnBoard = true;
          break;
        }
      }

      let colorObj = palette[Math.floor(Math.random() * palette.length)];
      let symObj = activeLvl >= 2 ? SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)] : null;

      if (state.filterRule) {
        if (!hasMatchingOnBoard) {
          if (!state.filterRule.negated) {
            if (state.filterRule.colorKey) {
              colorObj = palette.find((p) => p.key === state.filterRule.colorKey) || colorObj;
            }
            if (state.filterRule.symbolObj && activeLvl >= 2) {
              symObj = state.filterRule.symbolObj;
            }
          } else {
            if (state.filterRule.colorKey) {
              const others = palette.filter((p) => p.key !== state.filterRule.colorKey);
              colorObj = others[Math.floor(Math.random() * others.length)];
            }
            if (state.filterRule.symbolId && activeLvl >= 2) {
              const otherSyms = SYMBOLS.filter((sym) => sym.id !== state.filterRule.symbolId);
              symObj = otherSyms[Math.floor(Math.random() * otherSyms.length)];
            }
          }
        } else {
          let guard = 0;
          while (tileMatchesFilter(colorObj, symObj, state.filterRule) && guard < 20) {
            colorObj = palette[Math.floor(Math.random() * palette.length)];
            symObj = activeLvl >= 2 ? SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)] : null;
            guard += 1;
          }
          if (tileMatchesFilter(colorObj, symObj, state.filterRule)) {
            return;
          }
        }
      }

      const now = performance.now();
      state.reactActiveTiles.set(idx, {
        color: colorObj,
        symbol: symObj,
        spawnedAt: now,
        expiresAt: now + tileLifeMs
      });
      renderSingleTile(idx, false, null);
      animateReactSpawn(idx);
    };

    if (!skipInitialSpawn) {
      spawnOne();
      spawnOne();
    }

    state.reactSpawnTimer = setInterval(spawnOne, spawnIntervalMs);
    state.reactPruneTimer = setInterval(() => {
      if (state.isAppPaused || document.hidden || state.screen !== 'game' || state.mode !== 'react' || state.isGameOver || state.isSummaryOpen) {
        stopReactLoops();
        return;
      }
      const now = performance.now();
      for (const [k, v] of state.reactActiveTiles.entries()) {
        if (now >= v.expiresAt) {
          state.reactActiveTiles.delete(k);
          renderSingleTile(k, false, null);
        }
      }
    }, 80);
  }

  function updateCoachmarkBanner() {
    const showTip = !state.seenCoachmarks[state.mode] && Boolean(COACHMARKS[state.mode]);
    coachmarkBannerEl.classList.toggle('hidden', !showTip);
    if (showTip) {
      coachmarkTextEl.textContent = COACHMARKS[state.mode];
    }
  }

  function initLevel() {
    clearTimers();
    state.missedRevealSet.clear();
    const mp = getModeProgress();
    const activeLvl = getActiveLevelNumber();
    const cfg = getLevelConfig(activeLvl);
    const totalTiles = cfg.cols * cfg.rows;
    const palette = PALETTES[state.paletteKey];
    const rng = state.isDailyChallenge
      ? createSeededRng(`daily-board:${getTodayKey()}:${state.mode}:${state.paletteKey}`)
      : Math.random;
    state.dailyRng = rng;

    if (state.mode === 'pairs') {
      const pairsData = buildPairsBoard(totalTiles, palette, rng);
      state.boardColors = pairsData.colors;
      state.boardSymbols = pairsData.symbols;
      state.pairsPhase = 'peek';
      state.pairsFirstIdx = null;
      state.pairsSecondIdx = null;
      state.pairsMatched = new Set();
      state.pairsLayoutFails = 0;
    } else if (state.mode === 'waldo') {
      state.boardColors = buildEqualPool(totalTiles, palette, rng);
      state.boardSymbols = [];
      state.waldoPhase = 'memorize';
      state.waldoChangedSet = new Set();
      state.waldoFoundSet = new Set();
    } else if (state.mode === 'filter') {
      state.filterStreak = 0;
      state.filter1UpIdx = -1;
      state.filterRule = buildFilterRule(cfg.cols, cfg.rows, palette, null, rng);
      const fb = buildFilterBoard(totalTiles, cfg.cols, cfg.rows, palette, state.filterRule, rng);
      state.boardColors = fb.colors;
      state.boardSymbols = fb.symbols;
      if (!state.isDailyChallenge && !state.isPracticeMode && activeLvl % 3 === 0 && !state.filter1UpUsedThisLevel) {
        state.filter1UpIdx = pickFilter1UpIdx(totalTiles, state.filterRule, fb.colors, fb.symbols, rng);
        if (state.filter1UpIdx !== -1) state.filter1UpUsedThisLevel = true;
      }
    } else if (state.mode === 'react') {
      state.reactActiveTiles = new Map();
      state.reactTotalTaps = 0;
      if (state.isPracticeMode) {
        state.reactLives = 3;
        state.reactGridTier = 0;
        state.reactHitsInGrid = 0;
        state.reactTapsInLevel = 0;
      }
      state.boardColors = [];
      state.boardSymbols = [];
      state.filterRule = buildReactRule(activeLvl, cfg.cols, cfg.rows, palette);
    } else {
      state.boardColors = buildEqualPool(totalTiles, palette, rng);
      state.boardSymbols = [];
      state.sequence = shuffle(Array.from({ length: totalTiles }, (_, i) => i), rng);
      state.revealedCount = 1;
      state.replayStep = 0;
    }

    state.isFlashing = false;
    state.pulseTileIdx = -1;
    state.isGameOver = false;
    state.isSummaryOpen = false;
    mp.attemptStartTime = null;

    winOverlayEl.classList.add('hidden');
    summaryOverlayEl.classList.add('hidden');
    dailyCompleteOverlayEl.classList.add('hidden');
    updateCoachmarkBanner();
    resetTimerDisplay();
    renderMenuControls();
    render();
    syncMusic();
    if (state.mode === 'filter') {
      startCountdown();
    } else if (state.mode === 'react') {
      startReactLoops();
      startCountdown();
    }
  }

  function startDailyChallenge() {
    const todayKey = getTodayKey();
    state.isDailyChallenge = true;
    state.isPracticeMode = false;
    state.mode = getDailyModeId(todayKey);
    state.dailyFails = 0;
    state.dailyStartTime = null;
    state.playedModes.add(state.mode);
    saveSettingsStorage();
    showScreen('game');

    if (state.dailyStorage.completedDates.includes(todayKey)) {
      initLevel();
      state.isGameOver = true;
      showDailyCompleteScreen(todayKey);
    } else {
      initLevel();
    }
  }

  function showDailyCompleteScreen(todayKey) {
    const meta = getModeMeta(state.mode);
    const res = state.dailyStorage.results[todayKey] || { score: 0, timeMs: 0 };
    const streak = computeDailyStreak(state.dailyStorage.completedDates);

    dailyModeLabelEl.textContent = `${meta.name} · Lv. 5`;
    dailyStreakValEl.textContent = String(streak);
    dailyScoreValEl.textContent = res.score.toLocaleString();
    dailyTimeValEl.textContent = formatDuration(res.timeMs);

    const nowDate = new Date();
    const year = nowDate.getFullYear();
    const month = nowDate.getMonth();
    dailyCalMonthEl.textContent = nowDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });

    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const completedSet = new Set(state.dailyStorage.completedDates);
    const todayNum = nowDate.getDate();

    let calHtml = '';
    for (let i = 0; i < startOffset; i++) {
      calHtml += '<span></span>';
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isDone = completedSet.has(key);
      const isToday = d === todayNum;
      let cls = 'h-7 rounded-lg flex items-center justify-center font-semibold ';
      if (isDone) {
        cls += 'bg-emerald-500 text-slate-950 font-bold';
      } else if (isToday) {
        cls += 'bg-slate-800 border border-indigo-400 text-white';
      } else {
        cls += 'text-slate-400';
      }
      calHtml += `<span class="${cls}">${d}</span>`;
    }
    dailyCalGridEl.innerHTML = calHtml;
    dailyCompleteOverlayEl.classList.remove('hidden');
  }

  function shareDailyResult() {
    const todayKey = getTodayKey();
    const meta = getModeMeta(state.mode);
    const res = state.dailyStorage.results[todayKey] || { score: 0, timeMs: 0 };
    const streak = computeDailyStreak(state.dailyStorage.completedDates);
    const text = `ReGrid Daily (${todayKey})\n${meta.name} · Lv. 5 · 🔥 ${streak} Streak\nScore: ${res.score.toLocaleString()} · Time: ${formatDuration(res.timeMs)}`;

    const capShare = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
    if (capShare && capShare.share) {
      capShare.share({ title: 'ReGrid Daily Challenge', text }).catch(() => {});
      return;
    }
    if (navigator.share) {
      navigator.share({ title: 'ReGrid Daily Challenge', text }).catch(() => {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        dailyShareBtn.textContent = 'Copied!';
        setTimeout(() => { dailyShareBtn.textContent = 'Share Result'; }, 1800);
      }).catch(() => {});
    }
  }

  function completeCurrentLevel(now, tileIdx = null) {
    const mp = getModeProgress();
    stopCountdown();
    state.isGameOver = true;
    triggerHaptic('success');

    if (state.isDailyChallenge) {
      const todayKey = getTodayKey();
      const attemptElapsedSec = mp.attemptStartTime !== null
        ? Math.floor((now - mp.attemptStartTime) / 1000)
        : 0;
      const totalTimeMs = state.dailyStartTime !== null ? now - state.dailyStartTime : 0;
      const baseline = getLevelBaselinePoints(5, state.mode);
      const failPenalty = state.dailyFails * 50;
      const timePenalty = attemptElapsedSec * 10;
      const earnedPoints = Math.max(100, baseline - failPenalty - timePenalty);

      if (!state.dailyStorage.completedDates.includes(todayKey)) {
        state.dailyStorage.completedDates.push(todayKey);
      }
      state.dailyStorage.results[todayKey] = {
        score: earnedPoints,
        timeMs: totalTimeMs,
        modeId: state.mode
      };
      saveDailyStorage(state.dailyStorage);
      evaluateAchievements(true);
      playWinSound();
      showScorePopup(`+${earnedPoints.toLocaleString()}`, tileIdx);
      showDailyCompleteScreen(todayKey);
      render();
      syncMusic();
      return;
    }

    if (state.isPracticeMode) {
      const earnedPoints = getLevelBaselinePoints(state.practiceLevel);
      state.practiceScore += earnedPoints;
      playWinSound();
      showScorePopup(`+${earnedPoints.toLocaleString()}`, tileIdx);
      winTitleEl.textContent = `Practice Lv. ${state.practiceLevel} Clear!`;
      winScoreDetailEl.textContent = `+${earnedPoints.toLocaleString()} pts`;
      nextLevelBtn.textContent = 'Play Again';
      winOverlayEl.classList.remove('hidden');
      render();
      syncMusic();
      return;
    }

    const attemptElapsedSec = mp.attemptStartTime !== null
      ? Math.floor((now - mp.attemptStartTime) / 1000)
      : 0;
    const baseline = getLevelBaselinePoints(mp.level);
    const failPenalty = mp.levelFails * 50;
    const timePenalty = attemptElapsedSec * 10;
    const earnedPoints = Math.max(100, baseline - failPenalty - timePenalty);

    mp.score += earnedPoints;
    if (mp.score > mp.highScore) {
      mp.highScore = mp.score;
    }
    mp.levelFails = 0;
    mp.attemptStartTime = null;

    const nextLvl = mp.level + 1;
    if (nextLvl > mp.bestLevel) {
      mp.bestLevel = nextLvl;
    }
    saveModeProgress();
    evaluateAchievements(true);
    playWinSound();
    showScorePopup(`+${earnedPoints.toLocaleString()}`, tileIdx);
    winTitleEl.textContent = `Level ${mp.level} Complete!`;
    winScoreDetailEl.textContent = `+${earnedPoints.toLocaleString()} pts`;
    nextLevelBtn.textContent = `Start Level ${nextLvl}`;
    winOverlayEl.classList.remove('hidden');
    render();
    syncMusic();
  }

  function handleFailure() {
    stopCountdown();
    stopReactLoops();
    triggerHaptic('error');
    const mp = getModeProgress();

    if (state.mode === 'react') {
      if (!state.isDailyChallenge && !state.isPracticeMode) {
        mp.totalFails += 1;
      }
      state.reactLives = Math.max(0, state.reactLives - 1);
      if (!state.isDailyChallenge && !state.isPracticeMode) {
        mp.reactLives = state.reactLives;
        saveModeProgress();
      }
      playErrorSound();
      triggerBoardShake();

      if (state.reactLives <= 0) {
        if (state.isPracticeMode) {
          state.isFlashing = true;
          render();
          const tp = setTimeout(() => { if (state.screen === 'game') initLevel(); }, 680);
          state.flashTimers.push(tp);
          return;
        }
        state.isGameOver = true;
        render();
        syncMusic();
        const t = setTimeout(() => {
          if (state.screen === 'game') {
            triggerModeGameOver();
          }
        }, 420);
        state.flashTimers.push(t);
      } else {
        state.reactActiveTiles.clear();
        resetTimerDisplay();
        render();
        startReactLoops();
        startCountdown();
      }
      return;
    }

    if (state.isDailyChallenge) {
      state.dailyFails += 1;
    } else if (!state.isPracticeMode) {
      mp.totalFails += 1;
      mp.levelFails += 1;
      saveModeProgress();
    }
    mp.attemptStartTime = null;
    playErrorSound();
    triggerBoardShake();

    // Populate missed tile highlight so players see what they missed before reset
    state.missedRevealSet.clear();
    if (state.mode === 'invasion') {
      const target = state.sequence[state.revealedCount - 1];
      if (target !== undefined) state.missedRevealSet.add(target);
    } else if (state.mode === 'sequence') {
      const target = state.sequence[state.replayStep];
      if (target !== undefined) state.missedRevealSet.add(target);
    } else if (state.mode === 'waldo' && state.waldoPhase === 'find') {
      state.waldoChangedSet.forEach((idx) => {
        if (!state.waldoFoundSet.has(idx)) state.missedRevealSet.add(idx);
      });
    }

    if (state.mode === 'filter' && !state.isDailyChallenge && !state.isPracticeMode) {
      state.filterLives = Math.max(0, state.filterLives - 1);
      if (state.filterLives <= 0) {
        state.isGameOver = true;
        render();
        syncMusic();
        const tGo = setTimeout(() => {
          if (state.screen === 'game') {
            triggerModeGameOver();
          }
        }, 420);
        state.flashTimers.push(tGo);
        return;
      }
    }

    state.isFlashing = true;
    render();

    const t = setTimeout(() => {
      if (state.screen === 'game') {
        initLevel();
      }
    }, 720);
    state.flashTimers.push(t);
  }

  function playSequenceOrder() {
    const order = state.sequence.slice(0, state.revealedCount);
    const stepDelayMs = 340;
    const pulseHoldMs = 260;

    state.isFlashing = true;

    order.forEach((tileIdx, step) => {
      const startTimer = setTimeout(() => {
        if (state.screen !== 'game') return;
        state.pulseTileIdx = tileIdx;
        const c = state.boardColors[tileIdx];
        if (c) playTone(c.freq, 0.16, 'sine', 0.22);
        render(false);
      }, step * stepDelayMs);

      const clearPulseTimer = setTimeout(() => {
        if (state.screen !== 'game') return;
        if (state.pulseTileIdx === tileIdx) {
          state.pulseTileIdx = -1;
          render(false);
        }
      }, step * stepDelayMs + pulseHoldMs);

      state.flashTimers.push(startTimer, clearPulseTimer);
    });

    const doneTimer = setTimeout(() => {
      if (state.screen !== 'game') return;
      state.pulseTileIdx = -1;
      state.isFlashing = false;
      render(false);
    }, order.length * stepDelayMs + 40);

    state.flashTimers.push(doneTimer);
  }

  function triggerGridFlashAndAdvance() {
    stopCountdown();
    state.isFlashing = true;
    playFlashChord();
    render(true);

    const flashMs = Math.max(460, 560 - (getActiveLevelNumber() - 1) * 10);

    const t1 = setTimeout(() => {
      if (state.screen !== 'game') return;
      state.revealedCount += 1;
      state.replayStep = 0;

      if (state.mode === 'sequence') {
        render(false);
        const tSeq = setTimeout(() => {
          if (state.screen === 'game') {
            playSequenceOrder();
          }
        }, 140);
        state.flashTimers.push(tSeq);
      } else {
        state.isFlashing = false;
        render(false);
        startCountdown();
      }
    }, flashMs);

    state.flashTimers.push(t1);
  }

  function startPairsPlayPhase() {
    if (state.mode !== 'pairs' || state.pairsPhase !== 'peek') return;
    state.pairsPhase = 'play';
    state.pairsFirstIdx = null;
    triggerHaptic('light');
    playFlashChord();
    render();
  }

  function startWaldoBlinkPhase() {
    if (state.mode !== 'waldo' || state.waldoPhase !== 'memorize') return;
    const cfg = getLevelConfig(getActiveLevelNumber());
    const totalTiles = cfg.cols * cfg.rows;
    const palette = PALETTES[state.paletteKey];

    state.waldoPhase = 'blank';
    state.isFlashing = true;
    triggerHaptic('light');
    playFlashChord();

    const changeCount = getWaldoChangeCount(getActiveLevelNumber());
    const wRng = state.isDailyChallenge ? createSeededRng(`daily-waldo:${getTodayKey()}:${state.paletteKey}`) : Math.random;
    const chosen = shuffle(Array.from({ length: totalTiles }, (_, i) => i), wRng).slice(0, changeCount);
    state.waldoChangedSet = new Set(chosen);
    state.waldoFoundSet = new Set();

    render();

    const tBlink = setTimeout(() => {
      if (state.screen !== 'game') return;
      chosen.forEach((idx) => {
        const current = state.boardColors[idx];
        const others = palette.filter((p) => p.key !== current.key);
        const cRng = state.isDailyChallenge ? createSeededRng(`daily-waldo-color:${getTodayKey()}:${idx}:${state.paletteKey}`) : Math.random;
        state.boardColors[idx] = others[Math.floor(cRng() * others.length)];
      });
      state.waldoPhase = 'find';
      state.isFlashing = false;
      render();
    }, 380);

    state.flashTimers.push(tBlink);
  }

  function handlePairsTileClick(tileIdx, now) {
    const cfg = getLevelConfig(getActiveLevelNumber());
    const totalTiles = cfg.cols * cfg.rows;
    const playableTiles = totalTiles % 2 === 1 ? totalTiles - 1 : totalTiles;

    if (!state.boardColors[tileIdx] || state.pairsMatched.has(tileIdx)) return;

    if (state.pairsPhase === 'peek') {
      startPairsPlayPhase();
      return;
    }

    if (state.pairsFirstIdx === null) {
      state.pairsFirstIdx = tileIdx;
      triggerHaptic('light');
      playTone(state.boardColors[tileIdx].freq, 0.14, 'sine', 0.22);
      render();
      return;
    }

    if (tileIdx === state.pairsFirstIdx) return;

    const firstIdx = state.pairsFirstIdx;
    state.pairsSecondIdx = tileIdx;

    const c1 = state.boardColors[firstIdx];
    const s1 = state.boardSymbols[firstIdx];
    const c2 = state.boardColors[tileIdx];
    const s2 = state.boardSymbols[tileIdx];

    if (c1.key === c2.key && s1.id === s2.id) {
      state.pairsMatched.add(firstIdx);
      state.pairsMatched.add(tileIdx);
      state.pairsFirstIdx = null;
      state.pairsSecondIdx = null;
      triggerHaptic('medium');
      playMatchSound();

      if (state.pairsMatched.size >= playableTiles) {
        completeCurrentLevel(now, tileIdx);
        return;
      }
      render();
      return;
    }

    const mp = getModeProgress();
    if (state.isDailyChallenge) {
      state.dailyFails += 1;
    } else if (!state.isPracticeMode) {
      mp.totalFails += 1;
      mp.levelFails += 1;
      saveModeProgress();
    }
    state.pairsLayoutFails += 1;
    triggerHaptic('error');
    playErrorSound();
    triggerBoardShake();
    state.isFlashing = true;
    render();

    const tMismatch = setTimeout(() => {
      if (state.screen !== 'game') return;
      state.pairsFirstIdx = null;
      state.pairsSecondIdx = null;
      state.isFlashing = false;

      if (state.pairsLayoutFails >= 3) {
        if (state.isDailyChallenge || state.isPracticeMode) {
          initLevel();
        } else {
          state.isGameOver = true;
          triggerModeGameOver();
        }
      } else {
        render();
      }
    }, 560);

    state.flashTimers.push(tMismatch);
  }

  function handleWaldoTileClick(tileIdx, now) {
    if (state.waldoPhase === 'memorize') {
      startWaldoBlinkPhase();
      return;
    }

    if (state.waldoPhase !== 'find') return;
    if (state.waldoFoundSet.has(tileIdx)) return;

    if (!state.waldoChangedSet.has(tileIdx)) {
      handleFailure();
      return;
    }

    state.waldoFoundSet.add(tileIdx);
    triggerHaptic('light');
    playTone(state.boardColors[tileIdx].freq, 0.14, 'sine', 0.22);

    if (state.waldoFoundSet.size >= state.waldoChangedSet.size) {
      completeCurrentLevel(now, tileIdx);
      return;
    }
    render();
  }

  function handleFilterTileClick(tileIdx, now) {
    const activeLvl = getActiveLevelNumber();
    const cfg = getLevelConfig(activeLvl);
    const totalTiles = cfg.cols * cfg.rows;
    const palette = PALETTES[state.paletteKey];

    const is1Up = tileIdx === state.filter1UpIdx;
    const colorObj = state.boardColors[tileIdx];
    const symObj = state.boardSymbols[tileIdx] || null;

    if (is1Up) {
      state.filterLives += 1;
      state.filter1UpIdx = -1;
      state.filter1UpUsedThisLevel = true;
      triggerHaptic('medium');
      playMatchSound();
      showScorePopup('+1 LIFE', tileIdx);
    } else {
      if (!tileMatchesFilter(colorObj, symObj, state.filterRule)) {
        handleFailure();
        return;
      }
      triggerHaptic('light');
      playTone(colorObj.freq, 0.14, 'sine', 0.22);
    }

    state.filterStreak += 1;
    state.filter1UpIdx = -1;

    if (state.filterStreak >= 3) {
      completeCurrentLevel(now, tileIdx);
      return;
    }

    const fRng = state.isDailyChallenge
      ? createSeededRng(`daily-filter:${getTodayKey()}:${state.filterStreak}:${state.paletteKey}`)
      : Math.random;
    const minDim = Math.min(cfg.cols, cfg.rows);
    if (minDim >= 4 && fRng() < 0.35) {
      const otherColors = palette.filter((p) => p.hex !== state.filterRule.textColorHex);
      const picked = otherColors[Math.floor(fRng() * otherColors.length)];
      state.filterRule = { ...state.filterRule, textColorHex: picked.hex };
    } else {
      let nextRule = buildFilterRule(cfg.cols, cfg.rows, palette, null, fRng);
      let guard = 0;
      while (
        nextRule.colorKey === state.filterRule.colorKey &&
        nextRule.symbolId === state.filterRule.symbolId &&
        nextRule.negated === state.filterRule.negated &&
        guard < 10
      ) {
        nextRule = buildFilterRule(cfg.cols, cfg.rows, palette, null, fRng);
        guard += 1;
      }
      state.filterRule = nextRule;
    }

    const fb = buildFilterBoard(totalTiles, cfg.cols, cfg.rows, palette, state.filterRule, fRng);
    state.boardColors = fb.colors;
    state.boardSymbols = fb.symbols;
    resetTimerDisplay();
    render();
    startCountdown();
  }

  function handleReactTileClick(tileIdx) {
    const active = state.reactActiveTiles.get(tileIdx);
    if (!active) return;

    const mp = getModeProgress();
    const palette = PALETTES[state.paletteKey];

    if (!tileMatchesFilter(active.color, active.symbol, state.filterRule)) {
      handleFailure();
      return;
    }

    state.reactActiveTiles.delete(tileIdx);
    triggerHaptic('light');
    playTone(active.color.freq, 0.14, 'sine', 0.13);
    state.reactTapsInLevel += 1;
    state.reactTotalTaps += 1;

    const activeLvl = getActiveLevelNumber();
    const tapPts = 100 + Math.min(7, Math.floor((activeLvl - 1) / 2)) * 25;
    showScorePopup(`+${tapPts}`, tileIdx);

    if (state.isPracticeMode) {
      state.practiceScore += tapPts;
    } else {
      mp.score += tapPts;
      if (mp.score > mp.highScore) mp.highScore = mp.score;
    }

    let leveledUp = false;
    if (state.reactTapsInLevel >= 3) {
      state.reactTapsInLevel = 0;
      if (state.isPracticeMode) {
        state.practiceLevel += 1;
      } else {
        mp.level += 1;
        if (mp.level > mp.bestLevel) mp.bestLevel = mp.level;
      }
      leveledUp = true;
      playWinSound();
    }

    state.reactHitsInGrid += 1;
    const hitsNeeded = 10 + (state.reactGridTier * (state.reactGridTier + 1)) / 2;
    let expandedGrid = false;
    if (state.reactHitsInGrid >= hitsNeeded) {
      state.reactHitsInGrid = 0;
      state.reactGridTier += 1;
      state.reactLives += 1;
      expandedGrid = true;
      if (!leveledUp) playWinSound();
    }

    const nextLvl = getActiveLevelNumber();
    const cfg = getLevelConfig(nextLvl);
    const changeRuleNow =
      leveledUp ||
      expandedGrid ||
      nextLvl >= 6 ||
      (nextLvl >= 3 && state.reactTotalTaps % 2 === 0);

    if (changeRuleNow) {
      state.filterRule = buildReactRule(nextLvl, cfg.cols, cfg.rows, palette);
      for (const [k, t] of state.reactActiveTiles.entries()) {
        if (tileMatchesFilter(t.color, t.symbol, state.filterRule)) {
          state.reactActiveTiles.delete(k);
        }
      }
    }

    if (expandedGrid) {
      state.reactActiveTiles.clear();
      startReactLoops();
    } else if (leveledUp) {
      startReactLoops();
    }

    if (!state.isPracticeMode) {
      mp.reactLives = state.reactLives;
      mp.reactGridTier = state.reactGridTier;
      mp.reactHitsInGrid = state.reactHitsInGrid;
      mp.reactTapsInLevel = state.reactTapsInLevel;
      saveModeProgress();
      evaluateAchievements(leveledUp);
    }

    syncMusic();
    resetTimerDisplay();
    render();
    startCountdown();
  }

  function handleTileClick(tileIdx) {
    if (state.isFlashing || state.isGameOver || state.isSummaryOpen) return;
    if (state.isMenuOpen) setMenuOpen(false);

    const mp = getModeProgress();
    const now = performance.now();
    if (state.isDailyChallenge) {
      if (state.dailyStartTime === null) state.dailyStartTime = now;
    } else if (!state.isPracticeMode && mp.runStartTime === null) {
      mp.runStartTime = now;
    }
    if (!state.isPracticeMode && mp.attemptStartTime === null) {
      mp.attemptStartTime = now;
    }

    if (state.mode === 'pairs') {
      handlePairsTileClick(tileIdx, now);
      return;
    }
    if (state.mode === 'waldo') {
      handleWaldoTileClick(tileIdx, now);
      return;
    }
    if (state.mode === 'filter') {
      handleFilterTileClick(tileIdx, now);
      return;
    }
    if (state.mode === 'react') {
      handleReactTileClick(tileIdx);
      return;
    }

    const cfg = getLevelConfig(getActiveLevelNumber());
    const totalTiles = cfg.cols * cfg.rows;
    const expectedIdx =
      state.mode === 'invasion'
        ? state.sequence[state.revealedCount - 1]
        : state.sequence[state.replayStep];

    if (tileIdx !== expectedIdx) {
      handleFailure();
      return;
    }

    const tappedColor = state.boardColors[tileIdx];
    triggerHaptic('light');
    playTone(tappedColor.freq, 0.14, 'sine', 0.22);

    if (state.mode === 'sequence' && state.replayStep + 1 < state.revealedCount) {
      state.replayStep += 1;
      render();
      return;
    }

    if (state.revealedCount >= totalTiles) {
      completeCurrentLevel(now, tileIdx);
      return;
    }

    triggerGridFlashAndAdvance();
  }

  function openRunSummary(isGameOver = false, snapshot = null) {
    setMenuOpen(false);
    stopCountdown();
    stopReactLoops();
    state.isSummaryOpen = true;
    const titleEl = summaryOverlayEl.querySelector('h2');
    if (titleEl) titleEl.textContent = isGameOver ? 'Game Over' : 'Run Summary';
    resumeRunBtn.classList.toggle('hidden', isGameOver);
    const mp = getModeProgress();
    const elapsedMs = snapshot
      ? snapshot.elapsedMs
      : (mp.runStartTime !== null ? performance.now() - mp.runStartTime : 0);

    summaryHighScoreEl.textContent = (snapshot ? snapshot.highScore : mp.highScore).toLocaleString();
    summaryScoreEl.textContent = (snapshot ? snapshot.score : (state.isPracticeMode ? state.practiceScore : mp.score)).toLocaleString();
    summaryFailsEl.textContent = String(snapshot ? snapshot.totalFails : mp.totalFails);
    summaryTimeEl.textContent = formatDuration(elapsedMs);
    summaryOverlayEl.classList.remove('hidden');
    render();
    syncMusic();
  }

  function triggerModeGameOver() {
    const mp = getModeProgress();
    const snapshot = {
      highScore: mp.highScore,
      score: mp.score,
      totalFails: mp.totalFails,
      elapsedMs: mp.runStartTime !== null ? performance.now() - mp.runStartTime : 0
    };
    mp.level = 1;
    mp.score = 0;
    mp.totalFails = 0;
    mp.levelFails = 0;
    mp.runStartTime = null;
    mp.attemptStartTime = null;
    mp.reactLives = 3;
    mp.reactGridTier = 0;
    mp.reactHitsInGrid = 0;
    mp.reactTapsInLevel = 0;
    if (state.mode === 'filter') state.filterLives = 3;
    if (state.mode === 'react') {
      state.reactLives = 3;
      state.reactGridTier = 0;
      state.reactHitsInGrid = 0;
      state.reactTapsInLevel = 0;
    }
    saveModeProgress();
    openRunSummary(true, snapshot);
  }

  // --- Menu Controls Renderer ---
  function renderMenuControls() {
    if (renderCache.paletteKey !== state.paletteKey) {
      renderCache.paletteKey = state.paletteKey;
      const activeBtn = 'bg-indigo-600 text-white shadow-sm';
      const idleBtn = 'text-slate-400 hover:text-slate-200';
      paletteRybBtn.className = `py-1.5 px-2 rounded-md text-xs font-semibold transition-colors ${state.paletteKey === 'RYB' ? activeBtn : idleBtn}`;
      paletteRgbBtn.className = `py-1.5 px-2 rounded-md text-xs font-semibold transition-colors ${state.paletteKey === 'RGB' ? activeBtn : idleBtn}`;
    }

    const cbKey = state.colorblindMode ? 'on' : 'off';
    if (renderCache.colorblindKey !== cbKey) {
      renderCache.colorblindKey = cbKey;
      colorblindMenuBadgeEl.textContent = state.colorblindMode ? 'On' : 'Off';
      colorblindMenuBadgeEl.className = `text-[11px] font-bold ${state.colorblindMode ? 'text-emerald-400' : 'text-slate-400'}`;
    }

    const sfxKey = state.sfxOn ? 'on' : 'off';
    if (sfxToggleBtn.dataset.sfxKey !== sfxKey) {
      sfxToggleBtn.dataset.sfxKey = sfxKey;
      sfxToggleBtn.innerHTML = state.sfxOn ? SFX_ON_SVG : SFX_OFF_SVG;
      sfxToggleBtn.setAttribute('aria-label', state.sfxOn ? 'Mute SFX' : 'Unmute SFX');
      sfxToggleBtn.title = state.sfxOn ? 'SFX on (click to mute)' : 'SFX muted (click to unmute)';
    }

    const musicKey = state.musicOn ? 'on' : 'off';
    if (musicToggleBtn.dataset.musicKey !== musicKey) {
      musicToggleBtn.dataset.musicKey = musicKey;
      musicToggleBtn.innerHTML = state.musicOn ? NOTE_ON_SVG : NOTE_OFF_SVG;
      musicToggleBtn.setAttribute('aria-label', state.musicOn ? 'Mute music' : 'Unmute music');
      musicToggleBtn.title = state.musicOn ? 'Music on (click to mute)' : 'Music muted (click to unmute)';
    }
  }

  // --- Differential Tile & Board Renderer ---
  function renderSingleTile(i, flashAll, activeSet) {
    const btn = gridBoardEl.children[i];
    if (!btn) return;

    btn.disabled = state.isFlashing || state.isGameOver || state.isSummaryOpen;

    let isColored = false;
    let colorObj = state.boardColors[i];
    let symObj = state.boardSymbols[i];
    const isMissedReveal = state.missedRevealSet.has(i);

    if (state.mode === 'pairs') {
      isColored =
        state.pairsPhase === 'peek' ||
        state.pairsMatched.has(i) ||
        i === state.pairsFirstIdx ||
        i === state.pairsSecondIdx;
    } else if (state.mode === 'waldo') {
      isColored = state.waldoPhase !== 'blank' || isMissedReveal;
    } else if (state.mode === 'filter') {
      isColored = true;
    } else if (state.mode === 'react') {
      const reactTile = state.reactActiveTiles.get(i);
      if (reactTile) {
        isColored = true;
        colorObj = reactTile.color;
        symObj = reactTile.symbol;
      }
    } else {
      isColored = flashAll || isMissedReveal || (activeSet ? activeSet.has(i) : false);
    }

    const isSpacer = state.mode === 'pairs' && !colorObj;
    if (isSpacer) {
      btn.disabled = true;
      if (btn.dataset.renderKey !== 'spacer') {
        btn.dataset.renderKey = 'spacer';
        btn.style.backgroundColor = '';
        btn.style.borderColor = '';
        btn.style.boxShadow = '';
        btn.replaceChildren();
      }
      if (btn.className !== TILE_SPACER_CLASS) {
        btn.className = TILE_SPACER_CLASS;
      }
      return;
    }

    let classes = TILE_BASE_CLASS;
    if (flashAll) classes += ' tile-flash';
    if (i === state.pulseTileIdx) classes += ' tile-seq-pulse';
    if (isMissedReveal) classes += ' tile-reveal-missed';

    const is1Up = state.mode === 'filter' && i === state.filter1UpIdx;
    const isPairsSelected = state.mode === 'pairs' && (i === state.pairsFirstIdx || i === state.pairsSecondIdx);
    const isWaldoFound = state.mode === 'waldo' && state.waldoFoundSet.has(i);

    let effectiveSymId = '';
    if ((state.mode === 'pairs' || state.mode === 'filter' || state.mode === 'react') && symObj) {
      effectiveSymId = symObj.id;
    } else if (state.colorblindMode && isColored && colorObj && !is1Up && !isWaldoFound) {
      effectiveSymId = COLORBLIND_SYMBOL_MAP[colorObj.key] || '';
    }

    const renderKey = isColored && colorObj
      ? `${colorObj.key}:${effectiveSymId}:${is1Up ? 1 : 0}:${isPairsSelected ? 1 : 0}:${isWaldoFound ? 1 : 0}`
      : 'blank';

    if (btn.dataset.renderKey !== renderKey) {
      btn.dataset.renderKey = renderKey;
      if (isColored && colorObj) {
        btn.style.backgroundColor = colorObj.hex;
        btn.style.borderColor = isPairsSelected ? '#ffffff' : 'rgba(255, 255, 255, 0.35)';
        btn.style.boxShadow = isPairsSelected ? `0 0 12px ${colorObj.glow}` : 'none';
        if (is1Up) {
          btn.style.backgroundColor = '#10b981';
          btn.style.borderColor = '#fde047';
          btn.style.boxShadow = '0 0 20px rgba(16, 185, 129, 0.75)';
          btn.innerHTML = '<span class="text-xs sm:text-sm font-extrabold tracking-tight text-white">1UP</span>';
        } else if (isWaldoFound) {
          btn.style.borderColor = '#ffffff';
          const chkNode = getTileSymbolNode('check');
          if (chkNode) btn.replaceChildren(chkNode);
          else btn.innerHTML = makeUseSvgHtml('check');
        } else if (effectiveSymId) {
          const symNode = getTileSymbolNode(effectiveSymId);
          if (symNode) btn.replaceChildren(symNode);
          else btn.innerHTML = makeUseSvgHtml(effectiveSymId);
        } else {
          btn.replaceChildren();
        }
      } else {
        btn.style.backgroundColor = '#1e293b';
        btn.style.borderColor = '#334155';
        btn.style.boxShadow = 'none';
        btn.replaceChildren();
      }
    }

    if (btn.className !== classes) {
      btn.className = classes;
    }
  }

  function render(flashAll = false) {
    const meta = getModeMeta(state.mode);
    const mp = getModeProgress();
    const activeLvl = getActiveLevelNumber();
    const cfg = getLevelConfig(activeLvl);
    const totalTiles = cfg.cols * cfg.rows;

    let scoreText = '0';
    let bestText = '1';
    if (state.isDailyChallenge) {
      const todayRes = state.dailyStorage.results[getTodayKey()];
      scoreText = todayRes ? todayRes.score.toLocaleString() : '0';
      bestText = String(computeDailyStreak(state.dailyStorage.completedDates));
    } else if (state.isPracticeMode) {
      scoreText = state.practiceScore.toLocaleString();
      bestText = String(mp.bestLevel);
    } else {
      scoreText = mp.score.toLocaleString();
      bestText = state.mode === 'react' ? mp.highScore.toLocaleString() : String(mp.bestLevel);
    }

    const titlePrefix = state.isDailyChallenge ? 'Daily · ' : (state.isPracticeMode ? 'Practice · ' : '');
    const hudKey = `${titlePrefix}|${state.mode}|${activeLvl}|${scoreText}|${bestText}`;
    if (renderCache.hudKey !== hudKey) {
      renderCache.hudKey = hudKey;
      gameModeTitleEl.textContent = `${titlePrefix}${meta.name}`;
      gameModeSubtitleEl.textContent = meta.objective;
      levelStatEl.textContent = String(activeLvl);
      scoreStatEl.textContent = scoreText;
      bestLevelStatEl.textContent = bestText;
    }

    // Explicit Ready / Blink banner for Pairs ('peek') and Waldo ('memorize')
    if (state.mode === 'pairs' && state.pairsPhase === 'peek') {
      phasePromptSectionEl.classList.remove('hidden');
      phasePromptTextEl.textContent = 'Memorize the matching pairs';
      phaseReadyBtn.textContent = 'Hide & Start';
    } else if (state.mode === 'waldo' && state.waldoPhase === 'memorize') {
      phasePromptSectionEl.classList.remove('hidden');
      phasePromptTextEl.textContent = 'Memorize the tile colors';
      phaseReadyBtn.textContent = 'Blink Now';
    } else {
      phasePromptSectionEl.classList.add('hidden');
    }

    // Filter / React prompt card (cached)
    if ((state.mode === 'filter' || state.mode === 'react') && state.filterRule) {
      filterPromptSectionEl.classList.remove('hidden');
      const r = state.filterRule;
      const ruleKey = `${r.negated ? 1 : 0}|${r.colorName}|${r.textColorHex}|${r.symbolId || ''}`;
      if (renderCache.ruleKey !== ruleKey) {
        renderCache.ruleKey = ruleKey;
        const parts = [];
        if (r.negated) parts.push('<span class="text-rose-400">NOT</span>');
        if (r.colorName) parts.push(`<span style="color:${r.textColorHex}">${r.colorName}</span>`);
        const symHtml = r.symbolObj
          ? `<span class="inline-flex w-6 h-6 relative">${makeUseSvgHtml(r.symbolObj.id, 'w-6 h-6 pointer-events-none')}</span>`
          : '';
        filterPromptDisplayEl.innerHTML = `${parts.join(' ')} ${symHtml}`;
      }

      const streakKey = state.mode === 'react'
        ? `react:${Math.max(0, state.reactLives)}`
        : `filter:${state.filterStreak}`;
      if (filterStreakDotsEl.dataset.dotsKey !== streakKey) {
        filterStreakDotsEl.dataset.dotsKey = streakKey;
        if (state.mode === 'react') {
          const lives = Math.max(0, state.reactLives);
          filterStreakDotsEl.innerHTML = Array.from({ length: Math.max(3, lives) }, (_, idx) =>
            `<span class="w-2.5 h-2.5 rounded-full ${idx < lives ? 'bg-rose-400' : 'bg-slate-700'}"></span>`
          ).join('');
        } else {
          filterStreakDotsEl.innerHTML = [0, 1, 2]
            .map((idx) => `<span class="w-2.5 h-2.5 rounded-full ${idx < state.filterStreak ? 'bg-emerald-400' : 'bg-slate-700'}"></span>`)
            .join('');
        }
      }
    } else {
      filterPromptSectionEl.classList.add('hidden');
    }

    // Pairs lives / Filter lives / Waldo changed count (cached)
    const lifeLabelEl = pairsLifeSectionEl.querySelector('span');
    if (state.mode === 'pairs') {
      pairsLifeSectionEl.classList.remove('hidden');
      const remaining = Math.max(0, 3 - state.pairsLayoutFails);
      const dk = `pairs:${remaining}`;
      if (renderCache.dotsKey !== dk) {
        renderCache.dotsKey = dk;
        if (lifeLabelEl) lifeLabelEl.textContent = 'Lives';
        pairsLivesDotsEl.innerHTML = [0, 1, 2]
          .map((idx) => `<span class="w-2.5 h-2.5 rounded-full ${idx < remaining ? 'bg-rose-400' : 'bg-slate-700'}"></span>`)
          .join('');
      }
    } else if (state.mode === 'filter' && !state.isDailyChallenge && !state.isPracticeMode) {
      pairsLifeSectionEl.classList.remove('hidden');
      const lives = Math.max(0, state.filterLives);
      const dk = `filter:${lives}`;
      if (renderCache.dotsKey !== dk) {
        renderCache.dotsKey = dk;
        if (lifeLabelEl) lifeLabelEl.textContent = 'Lives';
        pairsLivesDotsEl.innerHTML = Array.from({ length: Math.max(3, lives) }, (_, idx) =>
          `<span class="w-2.5 h-2.5 rounded-full ${idx < lives ? 'bg-rose-400' : 'bg-slate-700'}"></span>`
        ).join('');
      }
    } else if (state.mode === 'waldo') {
      pairsLifeSectionEl.classList.remove('hidden');
      const totalChanges = getWaldoChangeCount(activeLvl);
      const foundCount = state.waldoFoundSet.size;
      const dk = `waldo:${foundCount}/${totalChanges}`;
      if (renderCache.dotsKey !== dk) {
        renderCache.dotsKey = dk;
        if (lifeLabelEl) lifeLabelEl.textContent = `Changed tiles (${foundCount} / ${totalChanges})`;
        pairsLivesDotsEl.innerHTML = Array.from({ length: totalChanges }, (_, idx) =>
          `<span class="w-2.5 h-2.5 rounded-full ${idx < foundCount ? 'bg-emerald-400' : 'bg-slate-700'}"></span>`
        ).join('');
      }
    } else {
      pairsLifeSectionEl.classList.add('hidden');
      renderCache.dotsKey = '';
    }

    const dimKey = `${cfg.cols}x${cfg.rows}`;
    if (renderCache.gridDimKey !== dimKey) {
      renderCache.gridDimKey = dimKey;
      gridBoardEl.style.gridTemplateColumns = `repeat(${cfg.cols}, minmax(0, 1fr))`;
      gridBoardEl.style.gridTemplateRows = `repeat(${cfg.rows}, minmax(0, 1fr))`;
      gridBoardEl.style.aspectRatio = `${cfg.cols} / ${cfg.rows}`;
    }

    if (gridBoardEl.children.length !== totalTiles) {
      const frag = document.createDocumentFragment();
      for (let i = 0; i < totalTiles; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.idx = String(i);
        btn.setAttribute('role', 'gridcell');
        btn.setAttribute('aria-label', `Tile ${i + 1}`);
        frag.appendChild(btn);
      }
      gridBoardEl.replaceChildren(frag);
    }

    const activeSet =
      state.mode !== 'pairs' && state.mode !== 'waldo' && state.mode !== 'filter' && state.mode !== 'react'
        ? new Set(state.sequence.slice(0, state.revealedCount))
        : null;

    for (let i = 0; i < totalTiles; i++) {
      renderSingleTile(i, flashAll, activeSet);
    }
  }

  // --- Low-Latency Event Delegation on Grid Board ---
  let lastPointerDownTs = 0;

  gridBoardEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const btn = e.target.closest('button[data-idx]');
    if (!btn || btn.disabled) return;
    e.preventDefault();
    lastPointerDownTs = performance.now();
    handleTileClick(Number(btn.dataset.idx));
  });

  gridBoardEl.addEventListener('click', (e) => {
    if (e.detail !== 0 || performance.now() - lastPointerDownTs < 350) return;
    const btn = e.target.closest('button[data-idx]');
    if (!btn || btn.disabled) return;
    handleTileClick(Number(btn.dataset.idx));
  });

  // --- UI Event Bindings ---
  dailyChallengeBtn.addEventListener('click', () => {
    startDailyChallenge();
  });

  openStatsBtn.addEventListener('click', () => {
    showScreen('stats');
  });

  closeStatsBtn.addEventListener('click', () => {
    showScreen('landing');
  });

  openPracticeBtn.addEventListener('click', () => {
    showScreen('practice');
  });

  closePracticeBtn.addEventListener('click', () => {
    showScreen('landing');
  });

  homeSettingsBtn.addEventListener('click', () => {
    setSettingsOpen(true);
  });

  closeSettingsBtn.addEventListener('click', () => {
    setSettingsOpen(false);
  });

  settingsOverlayEl.addEventListener('click', (e) => {
    if (e.target === settingsOverlayEl) setSettingsOpen(false);
  });

  settingsMusicBtn.addEventListener('click', () => {
    state.musicOn = !state.musicOn;
    saveSettingsStorage();
    renderSettingsModal();
    renderMenuControls();
    syncMusic();
  });

  settingsSfxBtn.addEventListener('click', () => {
    state.sfxOn = !state.sfxOn;
    if (state.sfxOn) playTone(523.25, 0.1, 'sine', 0.20);
    saveSettingsStorage();
    renderSettingsModal();
    renderMenuControls();
  });

  settingsHapticsBtn.addEventListener('click', () => {
    state.hapticsOn = !state.hapticsOn;
    if (state.hapticsOn) triggerHaptic('light');
    saveSettingsStorage();
    renderSettingsModal();
  });

  settingsRybBtn.addEventListener('click', () => {
    if (state.paletteKey === 'RYB') return;
    state.paletteKey = 'RYB';
    saveSettingsStorage();
    renderSettingsModal();
    renderMenuControls();
  });

  settingsRgbBtn.addEventListener('click', () => {
    if (state.paletteKey === 'RGB') return;
    state.paletteKey = 'RGB';
    saveSettingsStorage();
    renderSettingsModal();
    renderMenuControls();
  });

  settingsColorblindBtn.addEventListener('click', () => {
    state.colorblindMode = !state.colorblindMode;
    saveSettingsStorage();
    renderSettingsModal();
    renderMenuControls();
  });

  dismissCoachmarkBtn.addEventListener('click', () => {
    state.seenCoachmarks[state.mode] = true;
    saveSettingsStorage();
    coachmarkBannerEl.classList.add('hidden');
  });

  phaseReadyBtn.addEventListener('click', () => {
    if (state.mode === 'pairs' && state.pairsPhase === 'peek') {
      startPairsPlayPhase();
    } else if (state.mode === 'waldo' && state.waldoPhase === 'memorize') {
      startWaldoBlinkPhase();
    }
  });

  dailyShareBtn.addEventListener('click', () => {
    shareDailyResult();
  });

  menuToggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setMenuOpen(!state.isMenuOpen);
  });

  menuDropdownEl.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  document.addEventListener('click', () => {
    if (state.isMenuOpen) setMenuOpen(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.isMenuOpen) setMenuOpen(false);
      if (state.isSettingsOpen) setSettingsOpen(false);
    }
  });

  homeSoundToggleBtn.addEventListener('click', () => {
    state.musicOn = !state.musicOn;
    saveSettingsStorage();
    renderMenuControls();
    syncMusic();
  });

  sfxToggleBtn.addEventListener('click', () => {
    state.sfxOn = !state.sfxOn;
    if (state.sfxOn) playTone(523.25, 0.1, 'sine', 0.20);
    saveSettingsStorage();
    renderMenuControls();
  });

  musicToggleBtn.addEventListener('click', () => {
    state.musicOn = !state.musicOn;
    saveSettingsStorage();
    renderMenuControls();
    syncMusic();
  });

  colorblindToggleBtn.addEventListener('click', () => {
    state.colorblindMode = !state.colorblindMode;
    saveSettingsStorage();
    renderMenuControls();
    render();
  });

  const unlockAudioOnGesture = () => {
    hasUserGesture = true;
    getAudioContext(true);
    homeMusicCh.decodeBytesIfReady();
    gameMusicCh.decodeBytesIfReady();
    if (state.musicOn) syncMusic();
  };
  document.addEventListener('pointerdown', unlockAudioOnGesture, { passive: true });
  document.addEventListener('keydown', unlockAudioOnGesture, { passive: true });

  // --- Background / Foreground Lifecycle ---
  function handleAppBackground() {
    if (state.isAppPaused) return;
    state.isAppPaused = true;
    state.pausedAtMs = performance.now();

    if (state.countdownRaf !== null) {
      state.pausedCountdownRemainingMs = Math.max(0, state.countdownDeadline - state.pausedAtMs);
      stopCountdown();
    }
    stopReactLoops();
    stopHomeComets();
    syncMusic();
  }

  function handleAppForeground() {
    if (!state.isAppPaused) return;
    state.isAppPaused = false;
    const hiddenDelta = performance.now() - state.pausedAtMs;

    if (state.mode === 'react' && state.reactActiveTiles.size > 0) {
      for (const tile of state.reactActiveTiles.values()) {
        tile.expiresAt += hiddenDelta;
      }
    }

    syncMusic();
    syncHomeComets();

    if (state.screen === 'game' && !state.isGameOver && !state.isSummaryOpen && !state.isFlashing) {
      if (state.mode === 'react') {
        startReactLoops(true);
      }
      if (state.pausedCountdownRemainingMs !== null) {
        startCountdown(state.pausedCountdownRemainingMs);
      }
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      handleAppBackground();
    } else {
      handleAppForeground();
    }
  });

  function setupNativeBridge() {
    const cap = window.Capacitor;
    if (!cap || !cap.Plugins) return;

    const AppPlugin = cap.Plugins.App;
    if (AppPlugin && AppPlugin.addListener) {
      AppPlugin.addListener('appStateChange', ({ isActive }) => {
        if (isActive) handleAppForeground();
        else handleAppBackground();
      });

      AppPlugin.addListener('backButton', () => {
        if (state.isSettingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (state.isMenuOpen) {
          setMenuOpen(false);
          return;
        }
        if (state.isSummaryOpen) {
          if (state.isGameOver) {
            showScreen('landing');
          } else {
            resumeRunBtn.click();
          }
          return;
        }
        if (state.screen === 'game' || state.screen === 'stats' || state.screen === 'practice') {
          showScreen('landing');
          return;
        }
        if (AppPlugin.exitApp) {
          AppPlugin.exitApp();
        }
      });
    }

    const StatusBarPlugin = cap.Plugins.StatusBar;
    if (StatusBarPlugin && StatusBarPlugin.setStyle) {
      try {
        StatusBarPlugin.setStyle({ style: 'DARK' });
        if (StatusBarPlugin.setBackgroundColor) {
          StatusBarPlugin.setBackgroundColor({ color: '#0b1120' });
        }
      } catch {
        // Ignore on unsupported platforms
      }
    }

    const SplashPlugin = cap.Plugins.SplashScreen;
    if (SplashPlugin && SplashPlugin.hide) {
      SplashPlugin.hide().catch(() => {});
    }
  }

  resetAllBtn.addEventListener('click', () => {
    openRunSummary();
  });

  mainMenuBtn.addEventListener('click', () => {
    showScreen('landing');
  });

  dailyMainMenuBtn.addEventListener('click', () => {
    showScreen('landing');
  });

  resumeRunBtn.addEventListener('click', () => {
    state.isSummaryOpen = false;
    summaryOverlayEl.classList.add('hidden');
    render();
    syncMusic();
    if (state.mode === 'invasion' && state.revealedCount > 1 && !state.isGameOver) {
      startCountdown();
    } else if (state.mode === 'filter' && !state.isGameOver) {
      startCountdown();
    } else if (state.mode === 'react' && !state.isGameOver) {
      startReactLoops();
      startCountdown();
    }
  });

  confirmRestartBtn.addEventListener('click', () => {
    if (state.isPracticeMode) {
      state.practiceScore = 0;
      initLevel();
      return;
    }
    const mp = getModeProgress();
    mp.level = 1;
    mp.score = 0;
    mp.totalFails = 0;
    mp.levelFails = 0;
    mp.runStartTime = null;
    mp.attemptStartTime = null;
    mp.reactLives = 3;
    mp.reactGridTier = 0;
    mp.reactHitsInGrid = 0;
    mp.reactTapsInLevel = 0;
    if (state.mode === 'filter') state.filterLives = 3;
    if (state.mode === 'react') {
      state.reactLives = 3;
      state.reactGridTier = 0;
      state.reactHitsInGrid = 0;
      state.reactTapsInLevel = 0;
    }
    saveModeProgress();
    initLevel();
  });

  nextLevelBtn.addEventListener('click', () => {
    if (state.isPracticeMode) {
      initLevel();
      return;
    }
    const mp = getModeProgress();
    mp.level += 1;
    mp.levelFails = 0;
    state.filter1UpUsedThisLevel = false;
    saveModeProgress();
    initLevel();
  });

  paletteRybBtn.addEventListener('click', () => {
    setMenuOpen(false);
    if (state.paletteKey === 'RYB') return;
    state.paletteKey = 'RYB';
    saveSettingsStorage();
    initLevel();
  });

  paletteRgbBtn.addEventListener('click', () => {
    setMenuOpen(false);
    if (state.paletteKey === 'RGB') return;
    state.paletteKey = 'RGB';
    saveSettingsStorage();
    initLevel();
  });

  // --- Title Animation ---
  function startTitleAnimation() {
    stopTitleAnimation();
    if (!titleCanvasEl) {
      showScreen('landing');
      return;
    }
    const ctx = titleCanvasEl.getContext('2d');
    const W = titleCanvasEl.width;
    const H = titleCanvasEl.height;
    const cx = W / 2;
    const cy = H / 2;
    const radius = 52;
    const tileColors = ['#ef4444', '#facc15', '#3b82f6'];

    const tiles = [];
    const latSteps = 10;
    for (let i = 1; i < latSteps; i++) {
      const phi = (i / latSteps) * Math.PI;
      const sinPhi = Math.sin(phi);
      const cosPhi = Math.cos(phi);
      const lonSteps = Math.max(6, Math.round(18 * sinPhi));
      for (let j = 0; j < lonSteps; j++) {
        const theta = (j / lonSteps) * Math.PI * 2;
        tiles.push({
          sinPhi,
          cosPhi,
          cosTheta: Math.cos(theta),
          sinTheta: Math.sin(theta),
          color: tileColors[(i + j) % tileColors.length],
          vx: 0,
          vy: 0,
          px: 0,
          py: 0
        });
      }
    }

    const startTs = performance.now();
    const ROTATE_MS = 2100;
    const EXPLODE_MS = 1050;
    let exploded = false;
    let revealed = false;

    titleRevealEl.classList.add('opacity-0', 'scale-90');
    titleRevealEl.classList.remove('opacity-100', 'scale-100');

    const visible = [];
    const frame = (now) => {
      if (state.screen !== 'title') return;
      const elapsed = now - startTs;
      ctx.clearRect(0, 0, W, H);

      if (elapsed < ROTATE_MS) {
        const angle = (elapsed / 1000) * 2.2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        visible.length = 0;
        for (let i = 0; i < tiles.length; i++) {
          const t = tiles[i];
          const cosSum = t.cosTheta * cosA - t.sinTheta * sinA;
          const sinSum = t.sinTheta * cosA + t.cosTheta * sinA;
          const z3 = t.sinPhi * sinSum;
          if (z3 > -0.15) {
            const x3 = t.sinPhi * cosSum;
            const y3 = t.cosPhi;
            const sx = Math.round((cx + x3 * radius) / 2) * 2;
            const sy = Math.round((cy - y3 * radius) / 2) * 2;
            visible.push({ sx, sy, z3, color: t.color });
          }
        }
        visible.sort((a, b) => a.z3 - b.z3);
        for (let i = 0; i < visible.length; i++) {
          const v = visible[i];
          const sz = v.z3 > 0.55 ? 8 : 6;
          ctx.fillStyle = v.color;
          ctx.fillRect(v.sx - sz / 2, v.sy - sz / 2, sz, sz);
          if (v.z3 > 0.72) {
            ctx.fillStyle = 'rgba(255,255,255,0.55)';
            ctx.fillRect(v.sx - sz / 2, v.sy - sz / 2, 2, 2);
          }
        }
      } else {
        if (!exploded) {
          exploded = true;
          const angle = (ROTATE_MS / 1000) * 2.2;
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          for (let i = 0; i < tiles.length; i++) {
            const t = tiles[i];
            const x3 = t.sinPhi * (t.cosTheta * cosA - t.sinTheta * sinA);
            const y3 = t.cosPhi;
            t.px = cx + x3 * radius;
            t.py = cy - y3 * radius;
            const dist = Math.hypot(t.px - cx, t.py - cy) || 1;
            const speed = 1.6 + Math.random() * 2.6;
            t.vx = ((t.px - cx) / dist) * speed + (Math.random() - 0.5) * 0.9;
            t.vy = ((t.py - cy) / dist) * speed + (Math.random() - 0.5) * 0.9;
          }
        }

        const expProgress = (elapsed - ROTATE_MS) / EXPLODE_MS;
        if (!revealed && expProgress > 0.25) {
          revealed = true;
          titleRevealEl.classList.remove('opacity-0', 'scale-90');
          titleRevealEl.classList.add('opacity-100', 'scale-100');
        }

        ctx.globalAlpha = Math.max(0, 1 - expProgress);
        for (let i = 0; i < tiles.length; i++) {
          const t = tiles[i];
          t.px += t.vx;
          t.py += t.vy;
          t.vy += 0.04;
          const qx = Math.round(t.px / 2) * 2;
          const qy = Math.round(t.py / 2) * 2;
          ctx.fillStyle = t.color;
          ctx.fillRect(qx - 3, qy - 3, 6, 6);
        }
        ctx.globalAlpha = 1;
      }

      if (elapsed < ROTATE_MS + EXPLODE_MS + 1600) {
        titleAnimRaf = requestAnimationFrame(frame);
      }
    };

    titleAnimRaf = requestAnimationFrame(frame);
    titleAutoTimer = setTimeout(() => {
      if (state.screen === 'title') {
        showScreen('landing');
      }
    }, ROTATE_MS + EXPLODE_MS + 1500);
  }

  titleViewEl.addEventListener('click', () => {
    hasUserGesture = true;
    getAudioContext(true);
    homeMusicCh.decodeBytesIfReady();
    showScreen('landing');
  });

  function boot() {
    setupNativeBridge();
    renderMenuControls();
    if (state.musicOn) homeMusicCh.preload();
    showScreen('title');
    startTitleAnimation();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
