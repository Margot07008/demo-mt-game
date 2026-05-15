/* ============================================================
   ИТ на скорости — game.js
   - Навигация между экранами
   - Snake-движок (Canvas), 5 уровней, 3 категории, mystery
   ============================================================ */

(() => {
'use strict';

/* ------------------------------------------------------------ *
 *  1. Configuration                                            *
 * ------------------------------------------------------------ */

const COLS = 15;
const ROWS = 21;
const CELL = 32; // internal px per cell — canvas resolution = 480x672

// Карты уровней: '.' пусто, '#' стена. Каждая строка должна быть длиной COLS.
const MAPS = [
  // Level 1 — open field
  [
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
  ],
  // Level 2 — rush hour: периметр + волны кубиков с TTL
  [
    "###############",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "###############",
  ],
  // Level 3 — night cone: ни стен, ни границ, только тьма и фара. Края — wrap.
  [
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
    "...............",
  ],
  // Level 4 — portals: периметр + центральная перегородка с двумя проходами
  [
    "###############",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "###...###...###",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "###############",
  ],
  // Level 5 — mirror: периметр, двойник-зеркало, кубики парами
  [
    "###############",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "#.............#",
    "###############",
  ],
];

// Скорость: каждый уровень стартует с минимума, ускорение — за каждый собранный кубик.
const BASE_TICK = 180;            // самый медленный темп (старт любого уровня)
const MIN_TICK = 130;             // потолок ускорения (мягче, чтобы игра оставалась читаемой)
const SPEEDUP_PER_PICKUP = 2;     // ms, на сколько уменьшается интервал тика за каждый собранный базовый кубик

// Конфиг каждого уровня: цели + флаг wrap-around + режим + подсказка
const LEVELS = [
  { goals: { code: 5, data: 5, tech: 5 }, wrap: true,  mode: 'open',       hint: "Открытое поле, края телепортируют на другую сторону. Раскатывайся." },
  { goals: { code: 5, data: 5, tech: 5 }, wrap: false, mode: 'rush-hour',  hint: "Час пик в кольце. Стены по периметру; кубики приходят волнами и быстро уходят — успевай хватать." },
  { goals: { code: 5, data: 5, tech: 5 }, wrap: true,  mode: 'night-cone', hint: "Ночь. Стен нет, есть только свет фары. Каждая собранная технология делает луч шире." },
  { goals: { code: 5, data: 5, tech: 5 }, wrap: false, mode: 'portals',    hint: "Service mesh: две пары порталов в случайных местах. Заходишь в один — выходишь из парного." },
  { goals: { code: 5, data: 5, tech: 5 }, wrap: false, mode: 'mirror',     hint: "Зеркало. С тобой едет двойник в противоположной стороне поля. Береги обоих — кубики появляются парами." },
];

function currentTickInterval() {
  const collected = state.collected.code + state.collected.data + state.collected.tech;
  return Math.max(MIN_TICK, BASE_TICK - collected * SPEEDUP_PER_PICKUP);
}

const TRANSPORTS = {
  metro: {
    name: 'Метро',
    bgGrad: ['#1F1248', '#0B0524'],
    accent: '#7B6BFF',            // фиолетовый неон тоннеля
    accent2: '#00F0FF',           // голубой кант
    snakeColor: '#30D158',        // зелёный — как буква М метрополитена
    snakeGlow: 'rgba(48, 209, 88, 0.55)',
    headDetail: '#FFD60A',        // фара
    style: 'metro',
    cornerRadius: 7,              // прямоугольные вагоны
    windowStyle: 'grid',          // несколько маленьких окошек
  },
  tram: {
    name: 'Трамвай',
    bgGrad: ['#1A2D2A', '#0B1716'],
    accent: '#FFC940',             // тёплый свет фонарей/проводов
    accent2: '#F38B2B',
    snakeColor: '#B8BFCC',         // светло-серый
    snakeGlow: 'rgba(184, 191, 204, 0.45)',
    headDetail: '#FFE066',
    style: 'tram',
    cornerRadius: 5,               // более «прямой» силуэт
    windowStyle: 'panorama',       // одно длинное окно
  },
  ebus: {
    name: 'Электробус',
    bgGrad: ['#1F3460', '#0A1428'],
    accent: '#30D158',             // зелёная эко-разметка
    accent2: '#5AC8FA',
    snakeColor: '#0A84FF',         // синий — как московские электробусы
    snakeGlow: 'rgba(10, 132, 255, 0.55)',
    headDetail: '#5AC8FA',
    style: 'ebus',
    cornerRadius: 11,              // плавный округлый корпус
    windowStyle: 'strip',          // тонкая полоса окон
  },
};

const FACTS = [
  "Мы используем ML, чтобы предсказывать загрузку транспорта каждый день.",
  "Наш стек: Go, Python, K8s, ClickHouse, React и ещё ~40 технологий.",
  "Каждую секунду сервисы МТ обрабатывают тысячи событий в реальном времени.",
  "Все мобильные приложения для пассажиров — внутренняя разработка.",
  "В ИТ-команде Московского транспорта работает более 500 специалистов.",
  "Прогнозирование пассажиропотока — точность 97%+.",
  "Распознавание лиц на турникетах работает на нашем софте.",
  "Приоритет общественного транспорта на светофорах — наш сервис.",
  "Каждый день МТ перевозит 19+ млн человек, и за этим стоит наш код.",
  "Мы пишем собственные сервисы — от планирования маршрутов до оплаты.",
];

const MYSTERY_TOAST_BAD = [
  "// keymap glitched · управление инвертировано на 6 сек",
  "// route rerouted · смена направления!",
];
const MYSTERY_TOAST_GOOD = [
  "// HOTFIX merged · +1 жизнь",
  "// shield deployed · 10 сек неуязвимости",
];

const START_LIVES = 3;

/* ------------------------------------------------------------ *
 *  2. App state                                                *
 * ------------------------------------------------------------ */

const state = {
  screen: 'landing',
  transport: null,
  level: 0, // 0..5 (1..6 UI)
  lives: START_LIVES,
  collected: { code: 0, data: 0, tech: 0 },
  totalCollected: 0,
  factIndexUsed: new Set(),
  // game runtime
  snake: [],
  dir: { x: 0, y: -1 },
  pendingDir: null,
  items: [], // {x, y, type: code/data/tech/mystery}
  walls: new Set(), // "x,y"
  portals: [], // [{ ax, ay, bx, by, color }]
  lastTick: 0,
  paused: false,
  running: false,
  armed: false, // false = ждём первый ввод направления, змейка стоит
  pendingInversionMs: 0, // отложенный таймер инверсии — запустится при первом вводе
  effects: {
    invertedUntil: 0,
    shieldedUntil: 0,
    phantomUntil: 0,
    magnetUntil: 0,
  },
  magnetStepAt: 0, // timestamp последнего «шага» кубиков в режиме магнита
  // параллакс-фон: непрерывный сдвиг, накапливается за время движения змейки
  bgOffsetX: 0,
  bgOffsetY: 0,
  bgLastMs: 0,
  onbIndex: 0,
};

/* ------------------------------------------------------------ *
 *  3. DOM refs                                                 *
 * ------------------------------------------------------------ */

const $  = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

const screens = {
  landing:   $('[data-screen="landing"]'),
  onboarding:$('[data-screen="onboarding"]'),
  transport: $('[data-screen="transport"]'),
  briefing:  $('[data-screen="briefing"]'),
  game:      $('[data-screen="game"]'),
  fact:      $('[data-screen="fact"]'),
  victory:   $('[data-screen="victory"]'),
  defeat:    $('[data-screen="defeat"]'),
};

const canvas = $('#game-canvas');
const ctx = canvas.getContext('2d');
canvas.width = COLS * CELL;
canvas.height = ROWS * CELL;
ctx.imageSmoothingEnabled = false;

const gameStage = $('.game__stage');
const toastEl   = $('#game-toast');
const overlayEl = $('#game-overlay');
const overlayText = $('#overlay-text');
const overlayAction = $('#overlay-action');
const globalToast = $('#global-toast');

const chipInvert = $('#chip-invert');
const chipInvertTime = $('#chip-invert-time');
const chipShield = $('#chip-shield');
const chipShieldTime = $('#chip-shield-time');
const chipPhantom = $('#chip-phantom');
const chipPhantomTime = $('#chip-phantom-time');
const chipMagnet = $('#chip-magnet');
const chipMagnetTime = $('#chip-magnet-time');
const startHint = $('#start-hint');

/* ------------------------------------------------------------ *
 *  4. Navigation                                               *
 * ------------------------------------------------------------ */

function goto(name) {
  if (!screens[name]) return;
  Object.values(screens).forEach(s => s.classList.remove('is-active'));
  screens[name].classList.add('is-active');
  state.screen = name;
  window.scrollTo(0, 0);
  updateDevMenu();

  if (name === 'game') {
    startLevel();
  } else {
    stopLoop();
  }
}

document.addEventListener('click', (e) => {
  // DEV: переключение на конкретный уровень
  const devBtn = e.target.closest('[data-dev-level]');
  if (devBtn) {
    const lvl = parseInt(devBtn.dataset.devLevel, 10) - 1;
    if (Number.isFinite(lvl) && lvl >= 0 && lvl < LEVELS.length) {
      jumpToLevel(lvl);
    }
    return;
  }

  const t = e.target.closest('[data-action]');
  if (!t) return;
  const action = t.dataset.action;

  switch (action) {
    case 'goto':
      goto(t.dataset.target);
      break;
    case 'select-transport':
      state.transport = t.dataset.transport;
      goto('briefing');
      updateBriefing();
      break;
    case 'start-level':
      goto('game');
      break;
    case 'continue-to-next-level':
      goto('briefing');
      updateBriefing();
      break;
    case 'reset':
      resetGame();
      goto('transport');
      break;
    case 'open-careers':
      e.preventDefault();
      showGlobalToast('Карьерный портал — заглушка для демо');
      break;
  }
});

/* ------------------------------------------------------------ *
 *  5. Onboarding slides                                        *
 * ------------------------------------------------------------ */

const onbNext = $('#onb-next');
const onbSlides = $$('.onb__slide');
const onbDots = $$('.dot-step');

function setOnbIndex(i) {
  state.onbIndex = i;
  onbSlides.forEach((s, idx) => s.classList.toggle('is-active', idx === i));
  onbDots.forEach((d, idx) => d.classList.toggle('is-active', idx === i));
  onbNext.querySelector('.cta__label').textContent =
    i === onbSlides.length - 1 ? 'Выбрать транспорт' : 'Дальше';
}
onbNext.addEventListener('click', () => {
  if (state.onbIndex < onbSlides.length - 1) {
    setOnbIndex(state.onbIndex + 1);
  } else {
    goto('transport');
  }
});
onbDots.forEach((d, idx) => d.addEventListener('click', () => setOnbIndex(idx)));

/* ------------------------------------------------------------ *
 *  6. Briefing screen update                                   *
 * ------------------------------------------------------------ */

function updateBriefing() {
  const lvl = LEVELS[state.level];
  $('#brief-level').textContent = state.level + 1;
  $('#brief-code').textContent = lvl.goals.code;
  $('#brief-data').textContent = lvl.goals.data;
  $('#brief-tech').textContent = lvl.goals.tech;
  $('#brief-hint').textContent = lvl.hint;
}

/* ------------------------------------------------------------ *
 *  7. Game lifecycle                                           *
 * ------------------------------------------------------------ */

function resetGame() {
  state.level = 0;
  state.lives = START_LIVES;
  state.collected = { code: 0, data: 0, tech: 0 };
  state.totalCollected = 0;
  state.factIndexUsed.clear();
  state.transport = null; // игрок выбирает заново
  // онбординг не показываем второй раз — onbIndex не сбрасываем
}

/* --- DEV: быстрый переход на уровень --- */

function jumpToLevel(idx) {
  state.level = idx;
  state.collected = { code: 0, data: 0, tech: 0 };
  if (!state.transport) state.transport = 'metro'; // на случай, если ещё не выбран
  goto('briefing');
  updateBriefing();
  updateDevMenu();
}

function renderDevMenu() {
  const menu = document.getElementById('dev-menu');
  if (!menu) return;
  // удалить старые кнопки и сгенерировать актуальные по LEVELS.length
  menu.querySelectorAll('[data-dev-level]').forEach(b => b.remove());
  for (let i = 0; i < LEVELS.length; i++) {
    const btn = document.createElement('button');
    btn.className = 'dev-menu__btn';
    btn.dataset.devLevel = String(i + 1);
    btn.textContent = String(i + 1);
    menu.appendChild(btn);
  }
  // восстановить состояние сворачивания
  if (localStorage.getItem('mt-dev-collapsed') === '1') {
    menu.classList.add('is-collapsed');
  }
  // восстановить позицию
  const savedPos = localStorage.getItem('mt-dev-pos');
  if (savedPos) {
    try {
      const { left, top } = JSON.parse(savedPos);
      if (Number.isFinite(left) && Number.isFinite(top)) {
        menu.style.left = left + 'px';
        menu.style.top = top + 'px';
        menu.style.right = 'auto';
      }
    } catch (_) {}
  }

  const handle = document.getElementById('dev-toggle');
  if (handle && !handle.dataset.bound) {
    handle.dataset.bound = '1';
    let dragging = false, moved = false;
    let startX = 0, startY = 0, origLeft = 0, origTop = 0;

    handle.addEventListener('pointerdown', (e) => {
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      const rect = menu.getBoundingClientRect();
      origLeft = rect.left;
      origTop = rect.top;
      handle.setPointerCapture(e.pointerId);
    });

    handle.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      if (!moved) return;
      const rect = menu.getBoundingClientRect();
      let nx = Math.max(0, Math.min(window.innerWidth - rect.width, origLeft + dx));
      let ny = Math.max(0, Math.min(window.innerHeight - rect.height, origTop + dy));
      menu.style.left = nx + 'px';
      menu.style.top = ny + 'px';
      menu.style.right = 'auto';
    });

    const finishDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      try { handle.releasePointerCapture(e.pointerId); } catch (_) {}
      if (moved) {
        // сохранить позицию
        const rect = menu.getBoundingClientRect();
        localStorage.setItem('mt-dev-pos', JSON.stringify({
          left: Math.round(rect.left),
          top: Math.round(rect.top),
        }));
      } else {
        // короткий клик без перемещения — toggle сворачивание
        menu.classList.toggle('is-collapsed');
        localStorage.setItem('mt-dev-collapsed', menu.classList.contains('is-collapsed') ? '1' : '0');
      }
    };
    handle.addEventListener('pointerup', finishDrag);
    handle.addEventListener('pointercancel', finishDrag);
  }
}

function updateDevMenu() {
  document.querySelectorAll('[data-dev-level]').forEach(btn => {
    const n = parseInt(btn.dataset.devLevel, 10) - 1;
    btn.classList.toggle('is-current', n === state.level);
  });
}

function startLevel() {
  // reset per-level state (length resets, lives refill, speed back to minimum)
  state.collected = { code: 0, data: 0, tech: 0 };
  state.lives = START_LIVES;
  state.snake = [{ x: 7, y: 17 }, { x: 7, y: 18 }, { x: 7, y: 19 }];
  state.dir = { x: 0, y: -1 };
  state.pendingDir = null;
  state.items = [];
  state.walls = parseWalls(MAPS[state.level]);
  state.portals = LEVELS[state.level].mode === 'portals' ? placePortals() : [];
  state.effects.invertedUntil = 0;
  state.effects.shieldedUntil = 0;
  state.effects.phantomUntil = 0;
  state.effects.magnetUntil = 0;
  state.pendingInversionMs = 0;
  state.magnetStepAt = 0;
  state.bgOffsetX = 0;
  state.bgOffsetY = 0;
  state.bgLastMs = 0;
  state.paused = false;
  state.running = true;
  state.armed = false; // ждём первый ввод
  state.lastTick = performance.now();

  hideOverlay();
  hideEffectChips();
  showStartHint(true);
  updateHud();
  // spawn initial items
  ensureItems();
  // draw immediately to remove stale frame
  draw();
  // begin loop
  if (!loopActive) {
    loopActive = true;
    requestAnimationFrame(loop);
  }
}

function parseWalls(map) {
  const set = new Set();
  for (let y = 0; y < map.length; y++) {
    const row = map[y];
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '#') set.add(`${x},${y}`);
    }
  }
  return set;
}

function respawnSnake() {
  // Сохраняем длину и счётчики, теряем жизнь, ставим змейку обратно в старт.
  // Все сегменты «стакаем» в стартовой клетке — расправятся при первом движении.
  const len = Math.max(3, state.snake.length);
  state.snake = [];
  for (let i = 0; i < len; i++) state.snake.push({ x: 7, y: 18 });
  state.dir = { x: 0, y: -1 };
  state.pendingDir = null;
  state.effects.invertedUntil = 0;
  state.effects.shieldedUntil = 0;
  state.effects.phantomUntil = 0;
  state.effects.magnetUntil = 0;
  state.pendingInversionMs = 0;
  state.magnetStepAt = 0;
  state.armed = false;
  gameStage.classList.remove('is-inverted', 'is-shielded', 'is-phantom');
  showStartHint(true);
}

function loseLife() {
  if (performance.now() < state.effects.shieldedUntil) return; // immune
  state.lives -= 1;
  updateHud();
  if (state.lives <= 0) {
    state.running = false;
    setTimeout(() => {
      $('#lose-collected').textContent = state.totalCollected;
      $('#lose-level').textContent = state.level + 1;
      goto('defeat');
    }, 250);
    return;
  }
  flashStage('bad');
  respawnSnake();
}

function levelComplete() {
  state.running = false;
  const isLast = state.level >= LEVELS.length - 1;
  if (isLast) {
    setTimeout(() => {
      $('#win-collected').textContent = state.totalCollected;
      $('#win-lives').textContent = state.lives;
      goto('victory');
    }, 350);
    return;
  }
  // показ факта
  const nextFactN = state.level + 1;
  $('#fact-n').textContent = String(nextFactN).padStart(2, '0');
  $('#fact-prev').textContent = state.level + 1;
  $('#fact-body').textContent = pickFact();
  state.level += 1;
  setTimeout(() => goto('fact'), 350);
}

function pickFact() {
  // выбираем неиспользованный
  const remaining = FACTS.map((_, i) => i).filter(i => !state.factIndexUsed.has(i));
  const pool = remaining.length ? remaining : FACTS.map((_, i) => i);
  const idx = pool[Math.floor(Math.random() * pool.length)];
  state.factIndexUsed.add(idx);
  return FACTS[idx];
}

/* ------------------------------------------------------------ *
 *  8. Main loop                                                *
 * ------------------------------------------------------------ */

let loopActive = false;

function stopLoop() {
  state.running = false;
}

function loop(t) {
  if (state.screen !== 'game') {
    loopActive = false;
    return;
  }
  if (!state.paused && state.running) {
    // параллакс-сдвиг: реальное время, направление от снейка
    if (state.bgLastMs > 0 && state.armed) {
      const dtMs = t - state.bgLastMs;
      if (dtMs > 0 && dtMs < 200) {
        const PX_PER_SEC = 40;
        state.bgOffsetX -= state.dir.x * PX_PER_SEC * dtMs / 1000;
        state.bgOffsetY -= state.dir.y * PX_PER_SEC * dtMs / 1000;
      }
    }
    state.bgLastMs = t;

    if (state.armed) {
      const interval = currentTickInterval();
      if (t - state.lastTick >= interval) {
        state.lastTick = t;
        tick();
      }
    } else {
      // не двигаемся, но lastTick подтягиваем — чтобы после старта не было прыжка
      state.lastTick = t;
    }
    // tick() мог объявить уровень пройденным (running=false, level++);
    // в этом случае не перерисовываем сцену уже под новый уровень
    if (state.running) {
      updateEffects();
      // удаляем истёкшие кубики (актуально для rush-hour)
      expireItems();
      // если поле очистилось — спавним новую волну
      if (LEVELS[state.level].mode === 'rush-hour') ensureItems();
      updateEffectChips();
      draw();
    }
  } else {
    state.bgLastMs = t; // когда пауза — не накапливаем dt
  }
  requestAnimationFrame(loop);
}

function updateEffects() {
  const now = performance.now();
  if (state.effects.invertedUntil && now > state.effects.invertedUntil) {
    state.effects.invertedUntil = 0;
    gameStage.classList.remove('is-inverted');
  }
  if (state.effects.shieldedUntil && now > state.effects.shieldedUntil) {
    state.effects.shieldedUntil = 0;
    gameStage.classList.remove('is-shielded');
  }
  if (state.effects.phantomUntil && now > state.effects.phantomUntil) {
    state.effects.phantomUntil = 0;
    gameStage.classList.remove('is-phantom');
  }
  if (state.effects.magnetUntil && now > state.effects.magnetUntil) {
    state.effects.magnetUntil = 0;
  }

  // magnet: каждые ~260мс шагаем кубиками к голове
  if (state.effects.magnetUntil > now && now - state.magnetStepAt > 260) {
    state.magnetStepAt = now;
    stepMagnetItems();
  }
}

function updateEffectChips() {
  const now = performance.now();
  const setChip = (chip, time, deadline) => {
    const ms = deadline - now;
    if (ms > 0) { chip.hidden = false; time.textContent = Math.ceil(ms / 1000) + 's'; }
    else        { chip.hidden = true; }
  };
  setChip(chipInvert,  chipInvertTime,  state.effects.invertedUntil);
  setChip(chipShield,  chipShieldTime,  state.effects.shieldedUntil);
  setChip(chipPhantom, chipPhantomTime, state.effects.phantomUntil);
  setChip(chipMagnet,  chipMagnetTime,  state.effects.magnetUntil);
}

function hideEffectChips() {
  chipInvert.hidden = true;
  chipShield.hidden = true;
  chipPhantom.hidden = true;
  chipMagnet.hidden = true;
}

/* --- magnet: шаг кубиков к голове --- */

function stepMagnetItems() {
  const head = state.snake[0];
  if (!head) return;
  const wrap = LEVELS[state.level].wrap;
  state.items = state.items.map(item => {
    if (item.type === 'mystery') return item; // mystery не магнитим
    return tryStepItem(item, head, wrap);
  });
}

function tryStepItem(item, head, wrap) {
  // wrap-aware distance
  const wrapDelta = (a, b, span) => {
    if (!wrap) return b - a;
    const direct = b - a;
    const around = direct > 0 ? direct - span : direct + span;
    return Math.abs(direct) <= Math.abs(around) ? direct : around;
  };
  const dx = wrapDelta(item.x, head.x, COLS);
  const dy = wrapDelta(item.y, head.y, ROWS);

  let stepX = 0, stepY = 0;
  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) stepX = Math.sign(dx);
  else if (dy !== 0)                            stepY = Math.sign(dy);

  let nx = item.x + stepX;
  let ny = item.y + stepY;
  if (wrap) { nx = (nx + COLS) % COLS; ny = (ny + ROWS) % ROWS; }
  // нельзя в стены, на змейку или на другие кубики
  if (state.walls.has(`${nx},${ny}`)) return item;
  if (state.snake.some(s => s.x === nx && s.y === ny)) return item;
  if (state.items.some(it => it !== item && it.x === nx && it.y === ny)) return item;
  if (!wrap && (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS)) return item;
  return { ...item, x: nx, y: ny };
}

function showStartHint(show) {
  startHint.hidden = !show;
}

function tick() {
  // apply pending direction (avoid 180° flip)
  if (state.pendingDir) {
    const head = state.snake[0];
    const nx = head.x + state.pendingDir.x;
    const ny = head.y + state.pendingDir.y;
    const cur = state.snake[1];
    if (!cur || (nx !== cur.x || ny !== cur.y)) {
      state.dir = state.pendingDir;
    }
    state.pendingDir = null;
  }

  const head = state.snake[0];
  const newHead = { x: head.x + state.dir.x, y: head.y + state.dir.y };
  const wrap = LEVELS[state.level].wrap;

  if (wrap) {
    // edges teleport
    newHead.x = (newHead.x + COLS) % COLS;
    newHead.y = (newHead.y + ROWS) % ROWS;
  }

  // collisions
  const outOfBounds = !wrap && (newHead.x < 0 || newHead.x >= COLS || newHead.y < 0 || newHead.y >= ROWS);
  const hitWall = state.walls.has(`${newHead.x},${newHead.y}`);
  // phantom-режим пропускает self-collision (и twin-collision тоже — полный призрак)
  const phantomActive = performance.now() < state.effects.phantomUntil;
  const hitSelf = !phantomActive && state.snake.some((s, i) =>
    i > 0 && i < state.snake.length - 1 &&
    s.x === newHead.x && s.y === newHead.y &&
    !(s.x === state.snake[0].x && s.y === state.snake[0].y && i === 1)
  );
  // mirror: голова попадает в зеркальное тело (то же тело, но отражённое)
  // или лобовое — игрок и twin приходят в одну клетку (центр поля)
  let hitTwin = false;
  if (!phantomActive && LEVELS[state.level].mode === 'mirror') {
    const tx = COLS - 1 - newHead.x;
    const ty = ROWS - 1 - newHead.y;
    // лобовое (newHead === mirror(newHead)) — центральная клетка
    if (tx === newHead.x && ty === newHead.y) hitTwin = true;
    else {
      // в любую клетку зеркального тела игрока
      hitTwin = state.snake.some((s, i) =>
        i < state.snake.length - 1 &&
        s.x === tx && s.y === ty
      );
    }
  }

  if (outOfBounds || hitWall || hitSelf || hitTwin) {
    loseLife();
    return;
  }

  state.snake.unshift(newHead);

  // телепорт: если голова встала на портал, перебрасываем её на парную точку
  const tp = teleportThroughPortal(newHead);
  if (tp) {
    state.snake[0] = { x: tp.x, y: tp.y };
  }

  // pickup: проверяем игрока и (если mirror-режим) twin'a
  const isMirror = LEVELS[state.level].mode === 'mirror';
  const playerEaten = consumeItemAt(state.snake[0]);
  let twinEaten = null;
  if (isMirror) {
    const twinHead = mirrorPoint(state.snake[0]);
    twinEaten = consumeItemAt(twinHead);
    if (twinEaten) handlePickup(twinEaten);
  }
  if (playerEaten) handlePickup(playerEaten);

  // рост змейки: оба съели → +2 длины, один → +1, никто → -tail
  // мистери не считается для роста — это бонусный кубик, не базовый
  const playerGrows = playerEaten && playerEaten.type !== 'mystery';
  const twinGrows = twinEaten && twinEaten.type !== 'mystery';
  if (playerGrows && twinGrows) {
    // дублируем последний сегмент, чтобы прибавить ещё 1 длины
    state.snake.push({ ...state.snake[state.snake.length - 1] });
  } else if (!playerGrows && !twinGrows) {
    state.snake.pop();
  }

  ensureItems();

  // check level complete
  const lvl = LEVELS[state.level];
  if (
    state.collected.code >= lvl.goals.code &&
    state.collected.data >= lvl.goals.data &&
    state.collected.tech >= lvl.goals.tech
  ) {
    levelComplete();
  }
}

function handlePickup(item) {
  if (item.type === 'mystery') {
    fireMystery();
    return;
  }
  state.collected[item.type] += 1;
  state.totalCollected += 1;
  updateHud();
}

function fireMystery() {
  // 50/50: бонус или подстава
  if (Math.random() < 0.5) {
    // bonus — тост, игра продолжается. 4 равновероятных эффекта.
    const bonus = Math.floor(Math.random() * 4);
    if (bonus === 0) {
      // +1 жизнь
      if (state.lives < 3) state.lives += 1;
      showToast('// HOTFIX merged · +1 жизнь', 'good');
    } else if (bonus === 1) {
      // щит
      state.effects.shieldedUntil = performance.now() + 10000;
      gameStage.classList.add('is-shielded');
      showToast('// shield deployed · 10 сек неуязвимости', 'good');
    } else if (bonus === 2) {
      // phantom — проход сквозь себя
      state.effects.phantomUntil = performance.now() + 8000;
      gameStage.classList.add('is-phantom');
      showToast('// ghost mode · 8 сек проход сквозь себя', 'good');
    } else {
      // magnet — кубики тянутся к голове
      state.effects.magnetUntil = performance.now() + 6000;
      state.magnetStepAt = performance.now();
      showToast('// magnet on · 6 сек кубики идут к тебе', 'good');
    }
    updateHud();
  } else {
    // penalty — модалка с пояснением, эффект применяется после клика
    const penalty = Math.random() < 0.5 ? 'invert' : 'flip';
    if (penalty === 'invert') {
      showPenaltyModal(
        'Управление инвертировано',
        'Стрелки/свайпы будут работать наоборот в течение 6 секунд. Таймер пойдёт, как только нажмёшь направление.',
        () => {
          // Не запускаем таймер сейчас — только отмечаем «отложенную» инверсию.
          // Реальный deadline установится в queueDir при первом вводе игрока.
          state.pendingInversionMs = 6000;
          gameStage.classList.add('is-inverted');
        }
      );
    } else {
      showPenaltyModal(
        'Маршрут переключён',
        'Сейчас транспорт развернётся на 180°. Хвост станет головой — посмотри на новое направление и нажми клавишу, чтобы поехать.',
        () => {
          state.dir = { x: -state.dir.x, y: -state.dir.y };
          state.snake.reverse();
        }
      );
    }
  }
}

function showPenaltyModal(title, text, applyEffect) {
  state.paused = true;
  state.armed = false;
  overlayEl.hidden = false;
  overlayEl.classList.add('is-penalty');
  overlayEl.dataset.title = title;
  overlayText.textContent = text;
  overlayAction.textContent = 'Готов';
  overlayAction.onclick = () => {
    // применяем эффект подставы только сейчас — таймер начнёт идти после клика
    if (applyEffect) applyEffect();
    overlayEl.classList.remove('is-penalty');
    overlayEl.removeAttribute('data-title');
    hideOverlay();
    state.paused = false;
    state.lastTick = performance.now();
    showStartHint(true);
  };
}

/* ------------------------------------------------------------ *
 *  9. Items & spawn                                            *
 * ------------------------------------------------------------ */

const RUSH_TTL_MS = 6000; // время жизни кубика на L2 (час пик) до телепорта в новую точку

function ensureItems() {
  const lvl = LEVELS[state.level];

  if (lvl.mode === 'rush-hour') {
    ensureItemsRushHour(lvl);
  } else if (lvl.mode === 'mirror') {
    ensureItemsMirror(lvl);
  } else {
    // классический режим — на поле всегда по одному кубику каждой нужной категории
    const needed = [];
    if (state.collected.code < lvl.goals.code && !state.items.some(i => i.type === 'code')) needed.push('code');
    if (state.collected.data < lvl.goals.data && !state.items.some(i => i.type === 'data')) needed.push('data');
    if (state.collected.tech < lvl.goals.tech && !state.items.some(i => i.type === 'tech')) needed.push('tech');
    needed.forEach(t => spawnItem(t));
  }

  // mystery: маленький шанс спавна, если ещё нет на поле
  const hasMystery = state.items.some(i => i.type === 'mystery');
  if (!hasMystery && Math.random() < 0.06) {
    if (lvl.mode === 'mirror') spawnItemPairMirror('mystery');
    else spawnItem('mystery');
  }
}

// mirror-режим: кубики всегда появляются парами (оригинал + зеркало)
function ensureItemsMirror(lvl) {
  const needed = [];
  if (state.collected.code < lvl.goals.code && !state.items.some(i => i.type === 'code')) needed.push('code');
  if (state.collected.data < lvl.goals.data && !state.items.some(i => i.type === 'data')) needed.push('data');
  if (state.collected.tech < lvl.goals.tech && !state.items.some(i => i.type === 'tech')) needed.push('tech');
  needed.forEach(t => spawnItemPairMirror(t));
}

function spawnItemPairMirror(type) {
  for (let i = 0; i < 200; i++) {
    const cell = findEmptyCell();
    if (!cell) return;
    const mp = mirrorPoint(cell);
    // центральная клетка зеркальна сама себе — пары не получится, пробуем ещё
    if (mp.x === cell.x && mp.y === cell.y) continue;
    if (state.walls.has(`${mp.x},${mp.y}`)) continue;
    if (state.snake.some(s => s.x === mp.x && s.y === mp.y)) continue;
    if (state.items.some(it => it.x === mp.x && it.y === mp.y)) continue;
    state.items.push({ x: cell.x, y: cell.y, type });
    state.items.push({ x: mp.x, y: mp.y, type });
    return;
  }
}

// rush-hour: спавним пачкой одновременно (по одному каждой ещё-не-добранной категории) с TTL
function ensureItemsRushHour(lvl) {
  const baseOnField = state.items.some(i => i.type !== 'mystery');
  if (baseOnField) return; // ждём, пока текущая волна не уйдёт (соберётся или истечёт)

  const wave = [];
  if (state.collected.code < lvl.goals.code) wave.push('code');
  if (state.collected.data < lvl.goals.data) wave.push('data');
  if (state.collected.tech < lvl.goals.tech) wave.push('tech');
  wave.forEach(type => spawnItem(type, RUSH_TTL_MS));
}

function spawnItem(type, ttlMs) {
  const cell = findEmptyCell();
  if (!cell) return;
  const item = { x: cell.x, y: cell.y, type };
  if (ttlMs) item.expireAt = performance.now() + ttlMs;
  state.items.push(item);
}

function expireItems() {
  const now = performance.now();
  const isRush = LEVELS[state.level].mode === 'rush-hour';

  if (isRush) {
    // В rush-hour истёкшие базовые кубики не исчезают, а перепрыгивают в новую
    // случайную пустую клетку с новым TTL — кубики не дают игроку «отсидеться».
    const survivors = [];
    for (const it of state.items) {
      if (!it.expireAt || it.expireAt > now) { survivors.push(it); continue; }
      if (it.type === 'mystery') { /* mystery — обычное удаление */ continue; }
      const cell = findEmptyCell();
      if (!cell) continue; // если места нет — кубик исчезает
      it.x = cell.x;
      it.y = cell.y;
      it.expireAt = now + RUSH_TTL_MS;
      survivors.push(it);
    }
    state.items = survivors;
    return;
  }

  state.items = state.items.filter(it => !it.expireAt || it.expireAt > now);
}

function findEmptyCell() {
  // try up to 200 random cells, then bail
  for (let i = 0; i < 200; i++) {
    const x = Math.floor(Math.random() * COLS);
    const y = Math.floor(Math.random() * ROWS);
    if (state.walls.has(`${x},${y}`)) continue;
    if (state.snake.some(s => s.x === x && s.y === y)) continue;
    if (state.items.some(it => it.x === x && it.y === y)) continue;
    if (cellHasPortal(x, y)) continue;
    return { x, y };
  }
  return null;
}

function cellHasPortal(x, y) {
  return state.portals.some(p =>
    (p.ax === x && p.ay === y) || (p.bx === x && p.by === y)
  );
}

/* --- portals: размещение, телепортация, рендер --- */

function placePortals() {
  const PALETTE = [
    { name: 'cyan',    color: '#00F0FF' },
    { name: 'magenta', color: '#BF5AF2' },
  ];
  const portals = [];
  for (const c of PALETTE) {
    let a = null, b = null;
    for (let attempt = 0; attempt < 200; attempt++) {
      const c1 = pickPortalCell(portals, []);
      const c2 = pickPortalCell(portals, [c1]);
      if (!c1 || !c2) break;
      const dist = Math.abs(c1.x - c2.x) + Math.abs(c1.y - c2.y);
      if (dist < 7) continue; // минимальная полезная дистанция
      a = c1; b = c2;
      break;
    }
    if (a && b) portals.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, color: c.color });
  }
  return portals;
}

function pickPortalCell(existing, excluded) {
  for (let i = 0; i < 200; i++) {
    const x = Math.floor(Math.random() * COLS);
    const y = Math.floor(Math.random() * ROWS);
    if (state.walls.has(`${x},${y}`)) continue;
    // не на стартовых сегментах змейки и не рядом с ними
    if (state.snake.some(s => Math.abs(s.x - x) + Math.abs(s.y - y) < 3)) continue;
    // не на уже размещённых порталах
    if (existing.some(p =>
      (p.ax === x && p.ay === y) || (p.bx === x && p.by === y))) continue;
    if (excluded.some(c => c && c.x === x && c.y === y)) continue;
    return { x, y };
  }
  return null;
}

function teleportThroughPortal(head) {
  for (const p of state.portals) {
    if (p.ax === head.x && p.ay === head.y) return { x: p.bx, y: p.by };
    if (p.bx === head.x && p.by === head.y) return { x: p.ax, y: p.ay };
  }
  return null;
}

/* --- mirror helpers --- */

function mirrorPoint(p) {
  return { x: COLS - 1 - p.x, y: ROWS - 1 - p.y };
}

function consumeItemAt(point) {
  const idx = state.items.findIndex(it => it.x === point.x && it.y === point.y);
  if (idx < 0) return null;
  const item = state.items[idx];
  state.items.splice(idx, 1);
  return item;
}

/* ------------------------------------------------------------ *
 *  10. Rendering                                               *
 * ------------------------------------------------------------ */

function draw() {
  const t = TRANSPORTS[state.transport] || TRANSPORTS.metro;
  const mode = LEVELS[state.level]?.mode;

  // 1. фон + grid — рисуются всегда полностью (даже в ночном режиме фон чуть просвечивает)
  drawBackdrop(t);
  drawGridLines();

  if (mode === 'night-cone') {
    drawNightScene(t);
  } else {
    drawWallsLayer();
    drawPortalsLayer();
    drawItemsLayer();
    drawSnake(t);
  }
}

function drawPortalsLayer() {
  if (!state.portals.length) return;
  const tm = performance.now();
  state.portals.forEach(p => {
    drawPortal(p.ax, p.ay, p.color, tm, 0);
    drawPortal(p.bx, p.by, p.color, tm, 0.5);
  });
}

function drawPortal(x, y, color, tm, phase) {
  const cx = x * CELL + CELL / 2;
  const cy = y * CELL + CELL / 2;
  const pulse = (Math.sin(tm / 280 + phase * Math.PI) + 1) / 2; // 0..1
  const rot = (tm / 700 + phase * Math.PI) % (Math.PI * 2);

  ctx.save();
  ctx.translate(cx, cy);

  // мягкое внешнее свечение
  const outerR = CELL * 0.55;
  const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, outerR);
  gr.addColorStop(0, hexToRgba(color, 0.45 + pulse * 0.2));
  gr.addColorStop(0.6, hexToRgba(color, 0.18));
  gr.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.fill();

  // обводка-кольцо
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = hexToRgba(color, 0.85);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, CELL * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  // внутренняя «звёздочка» (4 короткие черты по кругу, вращаются)
  ctx.rotate(rot);
  ctx.strokeStyle = hexToRgba(color, 0.7);
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const r1 = CELL * 0.12;
    const r2 = CELL * 0.22;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGridLines() {
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(x * CELL + 0.5, 0);
    ctx.lineTo(x * CELL + 0.5, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * CELL + 0.5);
    ctx.lineTo(canvas.width, y * CELL + 0.5);
    ctx.stroke();
  }
}

function drawWallsLayer() {
  state.walls.forEach(key => {
    const [x, y] = key.split(',').map(Number);
    drawWall(x, y);
  });
}

function drawItemsLayer() {
  state.items.forEach(drawItem);
}

/* --- night-cone mode: фара по направлению + силуэты вне света ---- */

function drawNightScene(t) {
  const head = state.snake[0];

  // 1. почти полностью чёрный слой поверх фона
  ctx.fillStyle = 'rgba(0, 0, 0, 0.99)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 2. еле-различимые плоские силуэты вне света (без glow/shadow,
  //    иначе shadowBlur «прожигает» темноту и кубики горят)
  drawFieldSilhouettes(t);

  if (!head) return;

  // 3. зона света: clip по ореолу и перерисовываем сцену полно
  ctx.save();
  buildLightPath(head, t);
  ctx.clip();
  drawLightWash(head);      // яркий жёлтый wash в зоне фары
  drawWallsLayer();
  drawItemsLayer();
  drawSnake(t);
  ctx.restore();

  // 4. кромка света — чёткий жёлтый кант
  drawLightHaloEdge(head);
}

function drawFieldSilhouettes(t) {
  // Плоский рендер без shadowBlur: кубики и змейка просто заливка с низкой alpha.
  // Иначе shadow в их обычных draw-функциях «прожигает» темноту.
  ctx.save();
  ctx.globalAlpha = 0.08;

  // walls — без shadow (drawWall его и так не использует)
  state.walls.forEach(key => {
    const [x, y] = key.split(',').map(Number);
    drawWall(x, y);
  });

  // кубики плоско
  state.items.forEach(it => {
    const px = it.x * CELL;
    const py = it.y * CELL;
    const pad = 4;
    let color = '#fff';
    if (it.type === 'code') color = '#00F0FF';
    else if (it.type === 'data') color = '#BF5AF2';
    else if (it.type === 'tech') color = '#FF9F0A';
    else if (it.type === 'mystery') color = '#FFD60A';
    ctx.fillStyle = color;
    roundRect(ctx, px + pad, py + pad, CELL - pad * 2, CELL - pad * 2, 6);
    ctx.fill();
  });

  // змейка плоско
  ctx.fillStyle = t.snakeColor;
  for (let i = state.snake.length - 1; i >= 0; i--) {
    const s = state.snake[i];
    const px = s.x * CELL;
    const py = s.y * CELL;
    const pad = 2;
    roundRect(ctx, px + pad, py + pad, CELL - pad * 2, CELL - pad * 2, t.cornerRadius);
    ctx.fill();
  }
  ctx.restore();
}

function getLightGeometry(head) {
  // pendingDir, если есть, чтобы фара поворачивалась сразу после свайпа
  const dir = state.pendingDir || state.dir;
  const cx = head.x * CELL + CELL / 2;
  const cy = head.y * CELL + CELL / 2;

  // tech bonus: каждый технологический кубик заметно расширяет ореол
  const tech = Math.min(state.collected.tech, 9);
  const haloR = CELL * (2.6 + tech * 0.22); // от 2.6 до ~4.6 клеток

  return { cx, cy, dir, haloR };
}

function buildLightPath(head) {
  const g = getLightGeometry(head);
  ctx.beginPath();
  ctx.arc(g.cx, g.cy, g.haloR, 0, Math.PI * 2);
}

// Свет фары на L3 — всегда жёлтый и круглый, независимо от типа транспорта.
const NIGHT_LIGHT_COLOR = '#FFD60A';

function drawLightWash(head) {
  const g = getLightGeometry(head);
  // Чёткий круглый «фонарь»: насыщенный жёлтый центр, быстро падающий
  // в темноту к периметру (раньше gradient был слишком размытый и казался овалом).
  const grad = ctx.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.haloR);
  grad.addColorStop(0,    hexToRgba(NIGHT_LIGHT_COLOR, 0.70));
  grad.addColorStop(0.55, hexToRgba(NIGHT_LIGHT_COLOR, 0.35));
  grad.addColorStop(0.90, hexToRgba(NIGHT_LIGHT_COLOR, 0.10));
  grad.addColorStop(1,    hexToRgba(NIGHT_LIGHT_COLOR, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawLightHaloEdge(head) {
  const g = getLightGeometry(head);
  ctx.save();
  ctx.strokeStyle = hexToRgba(NIGHT_LIGHT_COLOR, 0.7);
  ctx.lineWidth = 2;
  ctx.shadowColor = NIGHT_LIGHT_COLOR;
  ctx.shadowBlur = 16; // меньше blur → чётче «круг», меньше эффекта «размытой кляксы»
  ctx.beginPath();
  ctx.arc(g.cx, g.cy, g.haloR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function hexToRgba(hex, alpha) {
  // принимает #RRGGBB
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/* --- backdrops ---------------------------------------------- */

// wrap-помощник: возвращает y/x смещение в пределах [0, period)
function bgWrap(offset, period) {
  return ((offset % period) + period) % period;
}

function drawBackdrop(t) {
  const w = canvas.width;
  const h = canvas.height;
  const mode = LEVELS[state.level]?.mode;

  // base gradient — всегда
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, t.bgGrad[0]);
  grad.addColorStop(1, t.bgGrad[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // на ночном уровне — детали фона не рисуем, чтобы не мешать восприятию темноты
  if (mode === 'night-cone') return;

  if (t.style === 'metro') drawBackdropMetro(t, w, h);
  else if (t.style === 'tram') drawBackdropTram(t, w, h);
  else if (t.style === 'ebus') drawBackdropEbus(t, w, h);
}

function drawBackdropMetro(t, w, h) {
  // tunnel walls (тёмные «лопасти» по краям + неоновые канты)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(0, 0, 18, h);
  ctx.fillRect(w - 18, 0, 18, h);

  // верхний/нижний неоновые канты (cyan) — статичные
  ctx.fillStyle = 'rgba(0, 240, 255, 0.35)';
  ctx.fillRect(18, 0, 2, h);
  ctx.fillRect(w - 20, 0, 2, h);

  // тонкая фиолетовая подсветка-vignette — статичная
  const vg = ctx.createRadialGradient(w/2, h/2, 80, w/2, h/2, Math.max(w, h));
  vg.addColorStop(0, 'rgba(123, 107, 255, 0.0)');
  vg.addColorStop(1, 'rgba(123, 107, 255, 0.18)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // ПАРАЛЛАКС: арки тоннеля — поперечные линии, прокручиваются по вертикали
  const archPeriod = 64;
  const archOffset = bgWrap(state.bgOffsetY, archPeriod);
  ctx.strokeStyle = 'rgba(123, 107, 255, 0.16)';
  ctx.lineWidth = 1.5;
  for (let y = archOffset - archPeriod; y < h; y += archPeriod) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(w - 20, y);
    ctx.stroke();
  }
  // в каждой арке — две точечные «лампы» по краям
  ctx.fillStyle = 'rgba(0, 240, 255, 0.4)';
  for (let y = archOffset - archPeriod; y < h; y += archPeriod) {
    ctx.fillRect(22, y - 1, 3, 3);
    ctx.fillRect(w - 25, y - 1, 3, 3);
  }

  // ПАРАЛЛАКС: маркеры на полу (центральная пунктирная линия) — быстрее, иллюзия скорости
  const dotPeriod = 28;
  const dotOffset = bgWrap(state.bgOffsetY * 1.6, dotPeriod);
  ctx.fillStyle = 'rgba(0, 240, 255, 0.18)';
  for (let y = dotOffset - dotPeriod; y < h; y += dotPeriod) {
    ctx.fillRect(w / 2 - 1, y, 2, 10);
  }
}

function drawBackdropTram(t, w, h) {
  // провода сверху — 3 тонких параллельных линии, статичные
  ctx.strokeStyle = 'rgba(255, 201, 64, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 8 + i * 5);
    ctx.lineTo(w, 8 + i * 5);
    ctx.stroke();
  }

  // ПАРАЛЛАКС: подвесы — короткие вертикальные «висячие» столбики, едут вбок при горизонтальном движении
  const stubPeriod = 84;
  const stubOffset = bgWrap(state.bgOffsetX, stubPeriod);
  ctx.fillStyle = 'rgba(255, 201, 64, 0.22)';
  for (let x = stubOffset - stubPeriod; x < w; x += stubPeriod) {
    ctx.fillRect(x, 0, 1.5, 26);
    // на каждом 2-м — фонарь
    ctx.fillStyle = 'rgba(255, 224, 102, 0.5)';
    ctx.beginPath(); ctx.arc(x + 0.75, 26, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 201, 64, 0.22)';
  }

  // ПАРАЛЛАКС: полосы тротуара — горизонтальные тёмные линии, по вертикали
  const stripePeriod = 60;
  const stripeOffset = bgWrap(state.bgOffsetY, stripePeriod);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let y = stripeOffset - stripePeriod; y < h; y += stripePeriod) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // рельсы — две параллельные линии в центре, статичные
  ctx.strokeStyle = 'rgba(243, 139, 43, 0.20)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 18, 0);
  ctx.lineTo(w / 2 - 18, h);
  ctx.moveTo(w / 2 + 18, 0);
  ctx.lineTo(w / 2 + 18, h);
  ctx.stroke();

  // ПАРАЛЛАКС: шпалы между рельсами — короткие штрихи, по вертикали
  const sleeperPeriod = 32;
  const sleeperOffset = bgWrap(state.bgOffsetY, sleeperPeriod);
  ctx.fillStyle = 'rgba(243, 139, 43, 0.10)';
  for (let y = sleeperOffset - sleeperPeriod; y < h; y += sleeperPeriod) {
    ctx.fillRect(w / 2 - 22, y, 44, 2);
  }

  // мягкая верхняя «улица» — vignette
  const vg = ctx.createLinearGradient(0, 0, 0, h);
  vg.addColorStop(0, 'rgba(255, 201, 64, 0.04)');
  vg.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

function drawBackdropEbus(t, w, h) {
  // ПАРАЛЛАКС: дорожная разметка по центру — пунктирная линия
  const dashLen = 18, dashGap = 14;
  const dashPeriod = dashLen + dashGap;
  const dashOffset = bgWrap(state.bgOffsetY, dashPeriod);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (let y = dashOffset - dashPeriod; y < h; y += dashPeriod) {
    ctx.fillRect(w / 2 - 1.5, y, 3, dashLen);
  }

  // боковые «обочины» — тонкие зелёные эко-полосы, статичные
  ctx.fillStyle = 'rgba(48, 209, 88, 0.28)';
  ctx.fillRect(14, 0, 2, h);
  ctx.fillRect(w - 16, 0, 2, h);

  // ПАРАЛЛАКС: диагональные cyan-штрихи по сторонам (как электро-разряд) — медленные
  const bandPeriod = 70;
  const bandOffset = bgWrap(state.bgOffsetY * 0.6, bandPeriod);
  ctx.strokeStyle = 'rgba(90, 200, 250, 0.18)';
  ctx.lineWidth = 1.2;
  for (let y = bandOffset - bandPeriod; y < h; y += bandPeriod) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(36, y + 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w - 20, y);
    ctx.lineTo(w - 36, y + 14);
    ctx.stroke();
  }

  // «зарядные» вспышки сверху — статичные
  ctx.fillStyle = 'rgba(90, 200, 250, 0.18)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(20 + i * (w - 40) / 4, 4, 10, 1.5);
  }

  // ПАРАЛЛАКС: горизонтальные полосы дороги — мягкие, по вертикали
  const roadPeriod = 40;
  const roadOffset = bgWrap(state.bgOffsetY, roadPeriod);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let y = roadOffset - roadPeriod; y < h; y += roadPeriod) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // лёгкий cyan glow по всему полю — статичный
  const vg = ctx.createRadialGradient(w/2, h*0.7, 60, w/2, h*0.7, Math.max(w, h));
  vg.addColorStop(0, 'rgba(48, 209, 88, 0.10)');
  vg.addColorStop(1, 'rgba(48, 209, 88, 0.0)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

function drawWall(x, y) {
  const px = x * CELL;
  const py = y * CELL;
  // base
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(px, py, CELL, CELL);
  // diagonal hash
  ctx.strokeStyle = 'rgba(255, 45, 85, 0.25)';
  ctx.lineWidth = 1;
  for (let i = -CELL; i < CELL; i += 6) {
    ctx.beginPath();
    ctx.moveTo(px + i, py);
    ctx.lineTo(px + i + CELL, py + CELL);
    ctx.stroke();
  }
  // border
  ctx.strokeStyle = 'rgba(255, 45, 85, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
}

function drawItem(item) {
  const px = item.x * CELL;
  const py = item.y * CELL;
  const pad = 4;
  let color = '#fff';
  let glyph = '';
  switch (item.type) {
    case 'code':    color = '#00F0FF'; glyph = '</>'; break;
    case 'data':    color = '#BF5AF2'; glyph = '[ ]'; break;
    case 'tech':    color = '#FF9F0A'; glyph = '{ }'; break;
    case 'mystery': color = '#FFD60A'; glyph = '?'; break;
  }

  // TTL-логика: мигание в последние 3 сек + прогрессбар снизу
  let itemAlpha = 1;
  let timeLeft = Infinity;
  if (item.expireAt) {
    timeLeft = item.expireAt - performance.now();
    if (timeLeft < 3000) {
      // частота мигания растёт по мере приближения к концу
      const freq = timeLeft < 1000 ? 110 : (timeLeft < 2000 ? 170 : 240);
      const blink = Math.floor(performance.now() / freq) % 2;
      itemAlpha = blink ? 1 : 0.35;
    }
  }

  ctx.save();
  ctx.globalAlpha = itemAlpha;

  // pulsing glow
  const pulse = (Math.sin(performance.now() / 250) + 1) / 2;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8 + pulse * 8;
  // body
  ctx.fillStyle = color;
  roundRect(ctx, px + pad, py + pad, CELL - pad * 2, CELL - pad * 2, 6);
  ctx.fill();

  // inner dark slot
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  const innerPad = pad + 4;
  roundRect(ctx, px + innerPad, py + innerPad, CELL - innerPad * 2, CELL - innerPad * 2, 4);
  ctx.fill();

  // glyph
  ctx.fillStyle = color;
  ctx.font = `bold ${item.type === 'mystery' ? 16 : 10}px JetBrains Mono, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, px + CELL / 2, py + CELL / 2 + 1);

  // progress bar TTL (внизу клетки)
  if (item.expireAt && timeLeft > 0) {
    const totalTtl = RUSH_TTL_MS;
    const ratio = Math.max(0, Math.min(1, timeLeft / totalTtl));
    const barW = (CELL - pad * 2) * ratio;
    ctx.globalAlpha = itemAlpha * 0.9;
    ctx.fillStyle = timeLeft < 3000 ? '#FF453A' : color;
    ctx.fillRect(px + pad, py + CELL - pad - 2, barW, 2);
  }

  ctx.restore();
}

function drawSnake(t) {
  const now = performance.now();
  const shielded = now < state.effects.shieldedUntil;
  const phantom  = now < state.effects.phantomUntil;
  const magnet   = now < state.effects.magnetUntil;
  const isMirror = LEVELS[state.level].mode === 'mirror';
  const codeC = state.collected.code;
  const dataC = state.collected.data;
  const techC = state.collected.tech;

  // магнитные нити рисуем снизу — под змейкой
  if (magnet) drawMagnetLines();

  // twin рисуем ПЕРВЫМ (под игроком), чтобы голова игрока была сверху
  if (isMirror && state.snake.length) drawTwinSnake(t);

  const baseColor = shielded ? '#30D158' : (phantom ? '#5AC8FA' : t.snakeColor);
  const glowColor = shielded ? '#30D158' : (phantom ? '#5AC8FA' : t.snakeColor);
  const baseGlow  = 10 + codeC * 1.6;

  // phantom: змейка полупрозрачная + дрожит по альфе
  ctx.save();
  if (phantom) {
    const flick = 0.45 + Math.sin(now / 80) * 0.1;
    ctx.globalAlpha = flick;
  }

  // рисуем хвост → голова, чтобы голова была сверху
  for (let i = state.snake.length - 1; i >= 0; i--) {
    const seg = state.snake[i];
    const isHead = i === 0;
    drawTransportSegment(seg, i, isHead, t, baseColor, glowColor, baseGlow, codeC);
  }

  // апгрейды поверх головы (детали техно/данных)
  const head = state.snake[0];
  if (head) drawHeadUpgrades(head, t, dataC, techC);
  ctx.restore();
}

function drawTwinSnake(t) {
  const twinColor = '#E6EAF5';
  const twinGlow  = 'rgba(230, 234, 245, 0.35)';
  const twinDir   = { x: -state.dir.x, y: -state.dir.y };

  ctx.save();
  ctx.globalAlpha = 0.75;
  for (let i = state.snake.length - 1; i >= 0; i--) {
    const m = mirrorPoint(state.snake[i]);
    const isHead = i === 0;
    drawTwinSegment(m, isHead, t, twinColor, twinGlow, twinDir);
  }
  ctx.restore();
}

function drawTwinSegment(seg, isHead, t, color, glow, dir) {
  const px = seg.x * CELL;
  const py = seg.y * CELL;
  const pad = 2;
  const r = t.cornerRadius;

  ctx.save();
  if (isHead) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 8;
  }
  ctx.fillStyle = color;
  if (!isHead) ctx.globalAlpha = 0.78;
  roundRect(ctx, px + pad, py + pad, CELL - pad * 2, CELL - pad * 2, isHead ? r : Math.max(2, r - 2));
  ctx.fill();
  ctx.restore();

  // фара twin'a — в направлении его движения
  if (isHead) {
    ctx.save();
    ctx.fillStyle = '#0F1430';
    const cx = px + CELL / 2;
    const cy = py + CELL / 2;
    const lx = cx + dir.x * (CELL / 2 - 6) - 2;
    const ly = cy + dir.y * (CELL / 2 - 6) - 2;
    ctx.fillRect(lx, ly, 4, 4);
    // окошко-полоса
    ctx.fillStyle = 'rgba(15, 20, 48, 0.35)';
    if (dir.x !== 0) ctx.fillRect(px + 8, py + CELL / 2 - 2, CELL - 16, 1);
    else             ctx.fillRect(px + CELL / 2 - 2, py + 8, 1, CELL - 16);
    ctx.restore();
  }
}

function drawMagnetLines() {
  const head = state.snake[0];
  if (!head) return;
  const hcx = head.x * CELL + CELL / 2;
  const hcy = head.y * CELL + CELL / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(191, 90, 242, 0.45)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  ctx.shadowColor = '#BF5AF2';
  ctx.shadowBlur = 6;
  state.items.forEach(item => {
    if (item.type === 'mystery') return;
    const icx = item.x * CELL + CELL / 2;
    const icy = item.y * CELL + CELL / 2;
    // не рисуем нить если кубик далеко после wrap (визуальный разрыв)
    const dx = Math.abs(icx - hcx), dy = Math.abs(icy - hcy);
    if (dx > canvas.width / 2 || dy > canvas.height / 2) return;
    ctx.beginPath();
    ctx.moveTo(hcx, hcy);
    ctx.lineTo(icx, icy);
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.restore();
}

function drawTransportSegment(seg, i, isHead, t, baseColor, glowColor, baseGlow, codeUpgrade) {
  const px = seg.x * CELL;
  const py = seg.y * CELL;
  const pad = 2;
  const r = t.cornerRadius;
  const isHoriz = state.dir.x !== 0;

  // тело сегмента
  ctx.save();
  if (isHead) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = baseGlow;
  } else if (codeUpgrade > 0) {
    // вагоны слегка светятся при апгрейде кода
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = Math.min(baseGlow * 0.4, 6);
  }
  ctx.fillStyle = baseColor;
  if (isHead) {
    roundRect(ctx, px + pad, py + pad, CELL - pad * 2, CELL - pad * 2, r);
    ctx.fill();
  } else {
    const dim = 1 - Math.min(i / state.snake.length, 0.55);
    ctx.globalAlpha = 0.55 + 0.45 * dim;
    roundRect(ctx, px + pad + 1, py + pad + 1, CELL - pad * 2 - 2, CELL - pad * 2 - 2, Math.max(2, r - 2));
    ctx.fill();
  }
  ctx.restore();

  // окна и детали корпуса — зависит от типа транспорта
  drawSegmentWindows(seg, isHead, t, isHoriz);

  // голова: фара
  if (isHead) drawHeadlight(seg, t);

  // сцепка между вагонами (тонкая линия к следующему сегменту)
  if (!isHead && i < state.snake.length) {
    const prev = state.snake[i - 1];
    if (prev) drawCoupling(seg, prev, t);
  }

  // scanline от кода — лёгкие горизонтальные штрихи поверх вагона
  if (codeUpgrade > 0) drawCodeScanlines(seg, codeUpgrade);
}

function drawSegmentWindows(seg, isHead, t, isHoriz) {
  const px = seg.x * CELL;
  const py = seg.y * CELL;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';

  if (t.windowStyle === 'grid') {
    // метро: 4 маленьких окошка (2×2)
    const size = 4;
    if (isHoriz) {
      ctx.fillRect(px + 8,        py + 9,        size, size);
      ctx.fillRect(px + CELL - 12, py + 9,        size, size);
      ctx.fillRect(px + 8,        py + CELL - 13, size, size);
      ctx.fillRect(px + CELL - 12, py + CELL - 13, size, size);
    } else {
      ctx.fillRect(px + 9,         py + 8,         size, size);
      ctx.fillRect(px + CELL - 13, py + 8,         size, size);
      ctx.fillRect(px + 9,         py + CELL - 12, size, size);
      ctx.fillRect(px + CELL - 13, py + CELL - 12, size, size);
    }
  } else if (t.windowStyle === 'panorama') {
    // трамвай: одно длинное окно по центру
    if (isHoriz) {
      ctx.fillRect(px + 6, py + CELL / 2 - 4, CELL - 12, 8);
      // полоса-«крыша» вверху
      ctx.fillStyle = 'rgba(255, 201, 64, 0.4)';
      ctx.fillRect(px + 4, py + 4, CELL - 8, 2);
    } else {
      ctx.fillRect(px + CELL / 2 - 4, py + 6, 8, CELL - 12);
      ctx.fillStyle = 'rgba(255, 201, 64, 0.4)';
      ctx.fillRect(px + 4, py + 4, 2, CELL - 8);
    }
  } else if (t.windowStyle === 'strip') {
    // электробус: тонкая полоса окон по центру + 2 «двери»-линии
    if (isHoriz) {
      ctx.fillRect(px + 4, py + CELL / 2 - 2, CELL - 8, 4);
      ctx.fillStyle = 'rgba(48, 209, 88, 0.4)';
      ctx.fillRect(px + CELL / 2 - 1, py + CELL - 8, 2, 4);
    } else {
      ctx.fillRect(px + CELL / 2 - 2, py + 4, 4, CELL - 8);
      ctx.fillStyle = 'rgba(48, 209, 88, 0.4)';
      ctx.fillRect(px + CELL - 8, py + CELL / 2 - 1, 4, 2);
    }
  }
  ctx.restore();
}

function drawHeadlight(seg, t) {
  const px = seg.x * CELL;
  const py = seg.y * CELL;
  const cx = px + CELL / 2;
  const cy = py + CELL / 2;
  const dx = state.dir.x;
  const dy = state.dir.y;

  ctx.save();
  ctx.fillStyle = t.headDetail;
  ctx.shadowColor = t.headDetail;
  ctx.shadowBlur = 8;

  if (t.style === 'ebus') {
    // 2 круглых LED-фары
    if (Math.abs(dx) > 0) {
      const fx = cx + dx * (CELL / 2 - 5);
      ctx.beginPath(); ctx.arc(fx, cy - 5, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(fx, cy + 5, 2.2, 0, Math.PI * 2); ctx.fill();
    } else {
      const fy = cy + dy * (CELL / 2 - 5);
      ctx.beginPath(); ctx.arc(cx - 5, fy, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 5, fy, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (t.style === 'tram') {
    // одна продолговатая фара
    if (Math.abs(dx) > 0) {
      const fx = cx + dx * (CELL / 2 - 4) - 2;
      ctx.fillRect(fx, cy - 4, 4, 8);
    } else {
      const fy = cy + dy * (CELL / 2 - 4) - 2;
      ctx.fillRect(cx - 4, fy, 8, 4);
    }
  } else {
    // метро — квадратная фара
    const lx = cx + dx * (CELL / 2 - 6) - 2;
    const ly = cy + dy * (CELL / 2 - 6) - 2;
    ctx.fillRect(lx, ly, 4, 4);
  }
  ctx.restore();
}

function drawCoupling(seg, prev, t) {
  // тонкая линия между центрами двух соседних сегментов
  const x1 = seg.x * CELL + CELL / 2;
  const y1 = seg.y * CELL + CELL / 2;
  const x2 = prev.x * CELL + CELL / 2;
  const y2 = prev.y * CELL + CELL / 2;
  // не рисуем если расстояние слишком большое (wrap-around)
  if (Math.abs(seg.x - prev.x) > 1 || Math.abs(seg.y - prev.y) > 1) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawCodeScanlines(seg, codeUpgrade) {
  if (codeUpgrade <= 0) return;
  const px = seg.x * CELL;
  const py = seg.y * CELL;
  const t = performance.now() / 400;
  // 1–3 «бегущие» горизонтальные штрихи (количество растёт со сбором)
  const lines = Math.min(3, Math.ceil(codeUpgrade / 2));
  ctx.save();
  ctx.fillStyle = 'rgba(0, 240, 255, 0.20)';
  for (let i = 0; i < lines; i++) {
    const offset = ((t + i * 0.33) % 1) * CELL;
    ctx.fillRect(px + 2, py + offset, CELL - 4, 1);
  }
  ctx.restore();
}

function drawHeadUpgrades(head, t, dataC, techC) {
  const px = head.x * CELL;
  const py = head.y * CELL;
  const cx = px + CELL / 2;
  const cy = py + CELL / 2;

  // tech: деталь сзади головы (антенна / пантограф / зарядный порт)
  if (techC > 0) drawTechAddon(cx, cy, t, techC);

  // data: вращающиеся точки данных вокруг головы
  if (dataC > 0) drawDataOrbits(cx, cy, dataC);
}

function drawTechAddon(cx, cy, t, level) {
  ctx.save();
  ctx.strokeStyle = t.headDetail;
  ctx.fillStyle = t.headDetail;
  ctx.lineWidth = 1.5;
  ctx.shadowColor = t.headDetail;
  ctx.shadowBlur = 6;

  // точка крепления — сзади головы (противоположно направлению движения)
  const back = CELL / 2 - 2;
  const ax = cx - state.dir.x * back;
  const ay = cy - state.dir.y * back;
  // вектор «наружу» (вверх перпендикулярно движению, для атрибута сверху)
  // для упрощения — рисуем над клеткой
  const ux = state.dir.y;  // perpendicular x
  const uy = -state.dir.x; // perpendicular y
  // antenna направлена вверх относительно экрана: использовать «back» в направлении против dir
  // но мы используем «outward» = противоположное движение

  if (t.style === 'tram') {
    // пантограф (зигзаг)
    const len = 6;
    const x0 = ax - state.dir.x * 2;
    const y0 = ay - state.dir.y * 2;
    ctx.beginPath();
    ctx.moveTo(x0 - ux * 4, y0 - uy * 4);
    ctx.lineTo(x0 - state.dir.x * len, y0 - state.dir.y * len);
    ctx.lineTo(x0 + ux * 4, y0 + uy * 4);
    ctx.stroke();
    if (level >= 2) {
      // верхняя планка
      ctx.beginPath();
      ctx.moveTo(x0 - state.dir.x * len - ux * 5, y0 - state.dir.y * len - uy * 5);
      ctx.lineTo(x0 - state.dir.x * len + ux * 5, y0 - state.dir.y * len + uy * 5);
      ctx.stroke();
    }
    if (level >= 3) {
      // искра на конце
      ctx.beginPath();
      ctx.arc(x0 - state.dir.x * (len + 3), y0 - state.dir.y * (len + 3), 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (t.style === 'metro') {
    // штанга-антенна
    const len = 6 + Math.min(level - 1, 2) * 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax - state.dir.x * len, ay - state.dir.y * len);
    ctx.stroke();
    // шарик на конце
    ctx.beginPath();
    ctx.arc(ax - state.dir.x * (len + 1), ay - state.dir.y * (len + 1), 1.6, 0, Math.PI * 2);
    ctx.fill();
    if (level >= 2) {
      // поперечина
      const mx = ax - state.dir.x * (len - 3);
      const my = ay - state.dir.y * (len - 3);
      ctx.beginPath();
      ctx.moveTo(mx - ux * 4, my - uy * 4);
      ctx.lineTo(mx + ux * 4, my + uy * 4);
      ctx.stroke();
    }
    if (level >= 3) {
      // вторая поперечина повыше
      const mx = ax - state.dir.x * (len - 6);
      const my = ay - state.dir.y * (len - 6);
      ctx.beginPath();
      ctx.moveTo(mx - ux * 3, my - uy * 3);
      ctx.lineTo(mx + ux * 3, my + uy * 3);
      ctx.stroke();
    }
  } else if (t.style === 'ebus') {
    // «зарядный порт» — квадратики на корме
    ctx.fillRect(ax - 2, ay - 2, 4, 4);
    if (level >= 2) {
      ctx.fillRect(ax - 6 * ux - 2, ay - 6 * uy - 2, 4, 4);
      ctx.fillRect(ax + 6 * ux - 2, ay + 6 * uy - 2, 4, 4);
    }
    if (level >= 3) {
      // световая дуга
      ctx.beginPath();
      ctx.arc(ax - state.dir.x * 6, ay - state.dir.y * 6, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawDataOrbits(cx, cy, level) {
  ctx.save();
  ctx.fillStyle = '#BF5AF2';
  ctx.shadowColor = '#BF5AF2';
  ctx.shadowBlur = 6;
  const count = Math.min(level, 5);
  const tm = performance.now() / 700;
  const radius = CELL / 2 + 3;
  for (let i = 0; i < count; i++) {
    const a = tm + (i / count) * Math.PI * 2;
    const ox = Math.cos(a) * radius;
    const oy = Math.sin(a) * radius;
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  if (w <= 0 || h <= 0) return;
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/* ------------------------------------------------------------ *
 *  11. HUD                                                     *
 * ------------------------------------------------------------ */

function updateHud() {
  const lvl = LEVELS[state.level];
  $('#hud-level').textContent = state.level + 1;
  $('#hud-code').textContent = state.collected.code;
  $('#hud-data').textContent = state.collected.data;
  $('#hud-tech').textContent = state.collected.tech;
  $('#hud-code-max').textContent = lvl.goals.code;
  $('#hud-data-max').textContent = lvl.goals.data;
  $('#hud-tech-max').textContent = lvl.goals.tech;
  $('#hud-lives').textContent = '♥'.repeat(Math.max(0, state.lives));

  // mark done counters
  document.querySelectorAll('.hud__counter').forEach(el => el.classList.remove('is-done'));
  if (state.collected.code >= lvl.goals.code) document.querySelector('.hud__counter--code').classList.add('is-done');
  if (state.collected.data >= lvl.goals.data) document.querySelector('.hud__counter--data').classList.add('is-done');
  if (state.collected.tech >= lvl.goals.tech) document.querySelector('.hud__counter--tech').classList.add('is-done');
}

/* ------------------------------------------------------------ *
 *  12. Toast & overlay                                         *
 * ------------------------------------------------------------ */

let toastTimer = null;
function showToast(text, kind = 'info', ttl = 2200) {
  toastEl.textContent = text;
  toastEl.className = 'game__toast is-shown';
  if (kind === 'good') toastEl.classList.add('is-good');
  if (kind === 'bad')  toastEl.classList.add('is-bad');
  if (kind === 'info') toastEl.classList.add('is-info');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-shown');
  }, ttl);
}

function flashStage(kind) {
  gameStage.style.transition = 'none';
  gameStage.style.boxShadow = `inset 0 0 0 4px ${kind === 'bad' ? '#FF453A' : '#30D158'}`;
  setTimeout(() => {
    gameStage.style.transition = '';
    gameStage.style.boxShadow = '';
  }, 180);
}

function showOverlay(text, btnLabel, onClick) {
  overlayEl.hidden = false;
  overlayText.textContent = text;
  overlayAction.textContent = btnLabel;
  overlayAction.onclick = onClick;
}
function hideOverlay() {
  overlayEl.hidden = true;
}

function showGlobalToast(text) {
  globalToast.textContent = text;
  globalToast.hidden = false;
  requestAnimationFrame(() => globalToast.classList.add('is-shown'));
  setTimeout(() => {
    globalToast.classList.remove('is-shown');
    setTimeout(() => { globalToast.hidden = true; }, 300);
  }, 2400);
}

/* ------------------------------------------------------------ *
 *  13. Input                                                   *
 * ------------------------------------------------------------ */

function queueDir(dx, dy) {
  if (state.screen !== 'game' || state.paused || !state.running) return;
  let d = { x: dx, y: dy };

  // Активируем отложенную инверсию: таймер стартует с первого ввода,
  // а не с момента клика «Готов» в модалке.
  if (!state.armed && state.pendingInversionMs > 0) {
    state.effects.invertedUntil = performance.now() + state.pendingInversionMs;
    state.pendingInversionMs = 0;
  }

  // invert handling
  if (performance.now() < state.effects.invertedUntil) {
    d = { x: -d.x, y: -d.y };
  }
  // первый ввод — запускаем уровень.
  // ВАЖНО: если у змейки уже есть распрямлённое тело (например, после penalty-flip),
  // запрет на 180° тоже должен сработать — иначе змейка моментально врезается сама в себя.
  if (!state.armed) {
    const head = state.snake[0];
    const next = state.snake[1];
    const hasStraightBody = next && (next.x !== head.x || next.y !== head.y);
    if (hasStraightBody && d.x === -state.dir.x && d.y === -state.dir.y) {
      return; // блокируем разворот в собственное тело
    }
    state.armed = true;
    state.dir = d;
    state.pendingDir = null;
    state.lastTick = performance.now();
    showStartHint(false);
    return;
  }
  // ignore reverse direction
  if (d.x === -state.dir.x && d.y === -state.dir.y) return;
  state.pendingDir = d;
}

document.addEventListener('keydown', (e) => {
  if (state.screen !== 'game') return;
  switch (e.key) {
    case 'ArrowUp':    case 'w': case 'W': case 'ц': case 'Ц': queueDir(0, -1); break;
    case 'ArrowDown':  case 's': case 'S': case 'ы': case 'Ы': queueDir(0,  1); break;
    case 'ArrowLeft':  case 'a': case 'A': case 'ф': case 'Ф': queueDir(-1, 0); break;
    case 'ArrowRight': case 'd': case 'D': case 'в': case 'В': queueDir( 1, 0); break;
    case ' ': case 'Escape': togglePause(); break;
  }
});

// D-pad
$$('.dpad__btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const dir = btn.dataset.dir;
    if (dir === 'up') queueDir(0, -1);
    if (dir === 'down') queueDir(0, 1);
    if (dir === 'left') queueDir(-1, 0);
    if (dir === 'right') queueDir(1, 0);
  });
});

$('#btn-pause').addEventListener('click', togglePause);

function togglePause() {
  if (state.screen !== 'game' || !state.running) return;
  // не трогаем штрафную модалку — её закрывает только своя кнопка
  if (overlayEl.classList.contains('is-penalty')) return;
  state.paused = !state.paused;
  if (state.paused) {
    showOverlay('// paused', 'Продолжить', () => {
      togglePause();
    });
  } else {
    hideOverlay();
    state.lastTick = performance.now();
  }
}

// Swipe on canvas
let touchStart = null;
canvas.addEventListener('pointerdown', (e) => {
  touchStart = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', (e) => {
  if (!touchStart) return;
  const dx = e.clientX - touchStart.x;
  const dy = e.clientY - touchStart.y;
  const adx = Math.abs(dx), ady = Math.abs(dy);
  if (Math.max(adx, ady) < 20) { touchStart = null; return; }
  if (adx > ady) queueDir(dx > 0 ? 1 : -1, 0);
  else queueDir(0, dy > 0 ? 1 : -1);
  touchStart = null;
});
canvas.addEventListener('pointercancel', () => { touchStart = null; });

/* ------------------------------------------------------------ *
 *  14. Forms                                                   *
 * ------------------------------------------------------------ */

$$('[data-form]').forEach(form => {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    showGlobalToast('Спасибо! Мы свяжемся с тобой.');
    form.reset();
  });
});

/* ------------------------------------------------------------ *
 *  15. Init                                                    *
 * ------------------------------------------------------------ */

setOnbIndex(0);
updateBriefing();
renderDevMenu();
updateDevMenu();
// первый рендер canvas, чтобы он не был чёрным до старта игры
state.walls = parseWalls(MAPS[0]);
state.snake = [{ x: 7, y: 18 }, { x: 7, y: 19 }, { x: 7, y: 20 }];
draw();

})();
