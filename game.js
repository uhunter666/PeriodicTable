// ============================================================
//  聚变 — 原子建构 game.js  (Phase 5: 内层自动 + 外层挑战 + 元素档案)
// ============================================================

'use strict';

// ── 常量 ─────────────────────────────────────────────────────
const MAX_Z       = 118;
const TOTAL_LIVES = 3;

const STAGE_INFO = {
  1: { name: '恒星聚变',        icon: '⭐', minZ: 1,  maxZ: 26  },
  2: { name: '超新星中子俘获',  icon: '💫', minZ: 27, maxZ: 92  },
  3: { name: '粒子加速器合成',  icon: '⚛️', minZ: 93, maxZ: 118 },
};

const TRANSITION_DATA = {
  '1-2': {
    icon: '💥',
    title: '超新星爆炸！',
    body:
      '铁（Fe）是恒星聚变的终点。铁-56 拥有最高的核结合能，' +
      '继续聚变需要吸收能量而非释放能量。\n\n' +
      '当大质量恒星耗尽燃料，铁核在引力下迅速坍缩，' +
      '引发壮烈的超新星爆炸。在那一瞬间极端的中子通量中，' +
      '快中子俘获过程（r过程）创造了钴以及比铁更重的所有自然元素。',
  },
  '2-3': {
    icon: '⚗️',
    title: '粒子加速器登场！',
    body:
      '铀（U）是自然界中能稳定存在的最重元素。' +
      '比铀更重的超铀元素在自然界中几乎不存在，' +
      '或者半衰期极短无法积累。\n\n' +
      '从 Z=93（镎）开始，所有元素都必须在实验室中人工合成：' +
      '将较轻的原子核在粒子加速器中加速到极高速度，' +
      '轰击重金属靶，使核发生融合，创造出自然界本不存在的新元素。',
  },
};

// ── 游戏状态 ──────────────────────────────────────────────────
const gameState = {
  currentZ:       1,
  solvedCount:    0,
  lives:          TOTAL_LIVES,
  stage:          1,
  isAnimating:    false,
  // 原子建构专属
  shells:         [],     // 所有壳层当前电子数（包括已自动填入的内层）
  targetConfig:   [],     // 当前元素正确的电子分布
  outerShellIdx:  0,      // 外层壳层序号（config.length - 1）
  innerFilled:    false,  // 内层动画是否完成，完成后才允许点击外层
  collectedAtoms: 0,      // 已收集到聚变炉的原子数
  fusionNeeded:   2,      // 触发聚变需要的原子数
};

// ── DOM 缓存 ──────────────────────────────────────────────────
let dom = {};

function cacheDOM() {
  dom = {
    screenTitle:      document.getElementById('screen-title'),
    screenGame:       document.getElementById('screen-game'),
    screenTransition: document.getElementById('screen-transition'),
    screenGameover:   document.getElementById('screen-gameover'),
    screenVictory:    document.getElementById('screen-victory'),

    hudStageName:   document.getElementById('hud-stage-name'),
    hudStageIcon:   document.getElementById('hud-stage-icon'),
    progressFill:   document.getElementById('progress-bar-fill'),
    progressLabel:  document.getElementById('progress-label'),
    heart1: document.getElementById('heart-1'),
    heart2: document.getElementById('heart-2'),
    heart3: document.getElementById('heart-3'),

    // 原子建构 UI
    atomSvg:        document.getElementById('atom-svg'),
    atomZNum:       document.getElementById('atom-z-num'),
    atomSymbolBig:  document.getElementById('atom-symbol-big'),
    atomNameCn:     document.getElementById('atom-name-cn'),
    atomMass:       document.getElementById('atom-mass'),
    atomFact:       document.getElementById('atom-fact'),
    poolSlots:      document.getElementById('pool-slots'),
    poolLabel:      document.getElementById('pool-label'),
    shellInfoRow:   document.getElementById('shell-info-row'),
    btnConfirmAtom: document.getElementById('btn-confirm-atom'),
    atomFeedback:   document.getElementById('atom-feedback'),

    // 元素档案弹出
    factOverlay:       document.getElementById('fact-overlay'),
    factOverlayZ:      document.getElementById('fact-overlay-z'),
    factOverlaySymbol: document.getElementById('fact-overlay-symbol'),
    factOverlayName:   document.getElementById('fact-overlay-name'),
    factOverlayFact:   document.getElementById('fact-overlay-fact'),

    // 过渡页
    transitionIcon:  document.getElementById('transition-icon'),
    transitionTitle: document.getElementById('transition-title'),
    transitionBody:  document.getElementById('transition-body'),
    transFromZ:      document.getElementById('trans-from-z'),
    transFromSymbol: document.getElementById('trans-from-symbol'),
    transFromName:   document.getElementById('trans-from-name'),
    transToZ:        document.getElementById('trans-to-z'),
    transToSymbol:   document.getElementById('trans-to-symbol'),
    transToName:     document.getElementById('trans-to-name'),
    btnContinue:     document.getElementById('btn-continue'),

    // 游戏结束
    goElementZ:  document.getElementById('go-element-z'),
    goZ:         document.getElementById('go-z'),
    goSymbol:    document.getElementById('go-symbol'),
    goName:      document.getElementById('go-name'),
    summaryFill: document.getElementById('summary-bar-fill'),
    summaryPct:  document.getElementById('summary-pct'),

    fireworksContainer: document.getElementById('fireworks-container'),

    btnStart:     document.getElementById('btn-start'),
    btnRestart:   document.getElementById('btn-restart'),
    btnPlayAgain: document.getElementById('btn-play-again'),
  };
}

// ── 工具函数 ──────────────────────────────────────────────────
function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function appendSVG(parent, tag, attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  parent.appendChild(el);
  return el;
}

// ── 屏幕切换 ──────────────────────────────────────────────────
function showScreen(name) {
  const map = {
    title:      dom.screenTitle,
    game:       dom.screenGame,
    transition: dom.screenTransition,
    gameover:   dom.screenGameover,
    victory:    dom.screenVictory,
  };
  Object.values(map).forEach(s => { s.classList.remove('active'); s.classList.add('hidden'); });
  const t = map[name];
  if (t) {
    t.classList.remove('hidden');
    requestAnimationFrame(() => t.classList.add('active'));
  }
}

// ── 阶段判断 ──────────────────────────────────────────────────
function getStageForZ(z) {
  if (z <= 26)  return 1;
  if (z <= 92)  return 2;
  return 3;
}

// ── 聚变所需原子数（Stage 1 需要2个，后续1个加快节奏） ────────
function getFusionNeeded(z) {
  return z <= 26 ? 2 : 1;
}

// ── 正确电子壳层配置（简化 Bohr 模型） ───────────────────────
function getCorrectConfig(z) {
  if (z <=  2) return [z];
  if (z <= 10) return [2, z - 2];
  if (z <= 18) return [2, 8, z - 10];
  if (z <= 20) return [2, 8, 8, z - 18];
  const caps = [2, 8, 18, 32, 32, 18, 8];
  const cfg = []; let rem = z;
  for (const cap of caps) {
    if (rem <= 0) break;
    cfg.push(Math.min(rem, cap));
    rem -= Math.min(rem, cap);
  }
  return cfg;
}

// ── SVG 原子图构建 ────────────────────────────────────────────
const SHELL_RADII   = [52, 88, 124, 160, 196, 228, 260];
const SHELL_LETTERS = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'];
const SHELL_CAPS    = [2, 8, 18, 32, 32, 18, 8];
const CX = 170, CY = 170;

function buildAtomSVG(z) {
  const svg = dom.atomSvg;
  svg.innerHTML = '';

  const nucleusR = Math.max(22, Math.min(42, 16 + Math.sqrt(z) * 3));
  appendSVG(svg, 'circle', {
    cx: CX, cy: CY, r: nucleusR, class: 'nucleus-circle'
  });
  const zLabel = appendSVG(svg, 'text', {
    x: CX, y: CY,
    class: 'nucleus-z-label',
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
  });
  zLabel.textContent = z;

  const numShells = gameState.targetConfig.length;
  for (let s = 0; s < numShells; s++) {
    const isOuter = (s === numShells - 1);
    const ring = appendSVG(svg, 'circle', {
      cx: CX, cy: CY,
      r: SHELL_RADII[s],
      // 内层：锁定（不可点击）；外层：等待激活
      class: isOuter ? 'shell-ring' : 'shell-ring shell-ring-locked',
      'data-shell': s,
    });
    if (isOuter) {
      (function(shellIdx) {
        ring.addEventListener('click', () => addElectron(shellIdx));
        ring.addEventListener('contextmenu', e => {
          e.preventDefault();
          removeElectron(shellIdx);
        });
      })(s);
    }
  }
}

// ── 内层壳层动画（自动逐颗填入） ─────────────────────────────
async function animateInnerShells(config) {
  const innerCount = config.length - 1;

  // 如果只有1层（H、He），无内层动画，直接激活
  if (innerCount === 0) {
    gameState.innerFilled = true;
    activateOuterRing();
    updateShellInfoRow();
    return;
  }

  for (let s = 0; s < innerCount; s++) {
    for (let i = 0; i < config[s]; i++) {
      if (!gameState.isAnimating) {
        // 如果用户在内层动画中触发了游戏结束/重置，停止动画
        // （通过检查 currentZ 是否改变来判断）
      }
      gameState.shells[s] = i + 1;
      renderElectrons();
      await sleep(52);
    }
    await sleep(110);
  }

  gameState.innerFilled = true;
  activateOuterRing();
  updateShellInfoRow();
}

// ── 激活外层壳层 ──────────────────────────────────────────────
function activateOuterRing() {
  const rings = dom.atomSvg.querySelectorAll('.shell-ring');
  if (rings.length === 0) return;
  const outerRing = rings[rings.length - 1];
  outerRing.classList.add('outer-ring-active');
}

// ── 电子点渲染 ────────────────────────────────────────────────
function renderElectrons() {
  dom.atomSvg.querySelectorAll('.electron-dot').forEach(e => e.remove());

  gameState.shells.forEach((count, s) => {
    if (count === 0) return;
    const r = SHELL_RADII[s];
    for (let i = 0; i < count; i++) {
      const angle = (2 * Math.PI / count) * i - Math.PI / 2;
      // 内层（已填）用旧样式（无 new-electron 动画），外层用动画
      const isOuter = (s === gameState.outerShellIdx);
      appendSVG(dom.atomSvg, 'circle', {
        cx: CX + r * Math.cos(angle),
        cy: CY + r * Math.sin(angle),
        r: 6,
        class: isOuter ? 'electron-dot new-electron' : 'electron-dot inner-electron',
      });
    }
  });

  if (gameState.innerFilled) {
    updateShellInfoRow();
  }
}

// ── 壳层状态条 ────────────────────────────────────────────────
function updateShellInfoRow() {
  const row = dom.shellInfoRow;
  row.innerHTML = '';

  const numShells = gameState.shells.length;
  const outerIdx  = gameState.outerShellIdx;

  for (let s = 0; s < numShells; s++) {
    const chip = document.createElement('div');
    const isOuter = (s === outerIdx);
    const n   = gameState.shells[s];
    const cap = SHELL_CAPS[s];
    chip.dataset.shell = s;

    if (!isOuter) {
      chip.className = 'shell-chip shell-chip-done';
      chip.innerHTML = `<b>${SHELL_LETTERS[s]}</b>\u00a0${n}/${cap}\u00a0✓`;
    } else {
      chip.className = 'shell-chip shell-chip-outer';
      chip.innerHTML = `<b>${SHELL_LETTERS[s]}</b>\u00a0${n}/${cap}`;
    }
    row.appendChild(chip);
  }

  // 剩余电子提示
  if (gameState.innerFilled) {
    const outerPlaced  = gameState.shells[outerIdx] || 0;
    const outerCorrect = gameState.targetConfig[outerIdx];
    const remaining    = outerCorrect - outerPlaced;
    const counter = document.createElement('div');
    counter.className = 'electron-total';
    if (remaining > 0) {
      counter.textContent = `还剩 ${remaining} 个`;
    } else if (remaining === 0) {
      counter.textContent = '可以确认了！';
      counter.style.color = 'var(--success)';
    } else {
      counter.textContent = `多放了 ${-remaining} 个`;
      counter.style.color = 'var(--danger)';
    }
    row.appendChild(counter);
  }
}

// ── 添加 / 移除外层电子 ───────────────────────────────────────
function addElectron(shellIndex) {
  if (gameState.isAnimating || !gameState.innerFilled) return;
  if (gameState.shells[shellIndex] >= SHELL_CAPS[shellIndex]) return;
  gameState.shells[shellIndex]++;
  renderElectrons();
}

function removeElectron(shellIndex) {
  if (gameState.isAnimating || !gameState.innerFilled) return;
  if (gameState.shells[shellIndex] <= 0) return;
  gameState.shells[shellIndex]--;
  renderElectrons();
}

// ── 聚变炉显示 ────────────────────────────────────────────────
function updateFusionPool() {
  const slots = dom.poolSlots;
  slots.innerHTML = '';

  const el    = ELEMENTS[gameState.currentZ - 1];
  const total = gameState.currentZ === MAX_Z ? 1 : gameState.fusionNeeded;

  for (let i = 0; i < total; i++) {
    const slot = document.createElement('div');
    slot.className = 'pool-slot' + (i < gameState.collectedAtoms ? ' filled' : '');
    slot.textContent = i < gameState.collectedAtoms ? el.symbol : '';
    slots.appendChild(slot);
  }

  const rem = total - gameState.collectedAtoms;
  dom.poolLabel.textContent = rem > 0
    ? (total === 1 ? '完成即聚变' : `再收集 ${rem} 个`)
    : '聚变中…';
}

// ── HUD 更新 ──────────────────────────────────────────────────
function updateHUD() {
  const pct = (gameState.solvedCount / MAX_Z * 100).toFixed(1);
  dom.progressFill.style.width = pct + '%';
  dom.progressLabel.textContent = `${gameState.solvedCount} / ${MAX_Z}`;

  const info = STAGE_INFO[gameState.stage];
  dom.hudStageName.textContent = info.name;
  dom.hudStageIcon.textContent = info.icon;
  dom.screenGame.dataset.stage = String(gameState.stage);
}

function updateHearts() {
  const hearts = [dom.heart1, dom.heart2, dom.heart3];
  hearts.forEach((h, i) => {
    const idx = i + 1;
    if (idx > gameState.lives) {
      if (!h.classList.contains('lost') && !h.classList.contains('breaking')) {
        h.classList.add('breaking');
        setTimeout(() => { h.classList.remove('breaking'); h.classList.add('lost'); }, 450);
      }
    } else {
      h.classList.remove('lost', 'breaking');
    }
  });
}

// ── 反馈 ──────────────────────────────────────────────────────
function showAtomFeedback(type, msg) {
  dom.atomFeedback.textContent = msg;
  dom.atomFeedback.className   = `atom-feedback ${type}`;
}

function hideAtomFeedback() {
  dom.atomFeedback.className = 'atom-feedback hidden';
}

// ── 屏幕抖动 ──────────────────────────────────────────────────
function shakeScreen() {
  dom.screenGame.classList.remove('screen-shake');
  void dom.screenGame.offsetWidth;
  dom.screenGame.classList.add('screen-shake');
  setTimeout(() => dom.screenGame.classList.remove('screen-shake'), 500);
}

// ── 元素档案弹出（3秒后自动消失） ────────────────────────────
function showElementFact() {
  return new Promise(resolve => {
    dom.factOverlay.classList.remove('hidden');
    // 强制重排以触发 CSS 动画
    void dom.factOverlay.offsetWidth;
    dom.factOverlay.classList.add('visible');

    // 重置 fact-bar 动画
    const bar = dom.factOverlay.querySelector('.fact-bar');
    if (bar) {
      bar.style.animation = 'none';
      void bar.offsetWidth;
      bar.style.animation = '';
    }

    setTimeout(() => {
      dom.factOverlay.classList.remove('visible');
      dom.factOverlay.classList.add('hidden');
      resolve();
    }, 3000);
  });
}

// ── 阶段过渡动画 ──────────────────────────────────────────────
function playTransitionCutscene(fromStage, toStage) {
  return new Promise(resolve => {
    const key  = `${fromStage}-${toStage}`;
    const data = TRANSITION_DATA[key];

    dom.transitionIcon.textContent  = data.icon;
    dom.transitionTitle.textContent = data.title;
    dom.transitionBody.textContent  = data.body;

    const fromEl = ELEMENTS[STAGE_INFO[fromStage].maxZ - 1];
    const toEl   = ELEMENTS[STAGE_INFO[toStage].minZ - 1];

    dom.transFromZ.textContent      = fromEl.z;
    dom.transFromSymbol.textContent = fromEl.symbol;
    dom.transFromName.textContent   = fromEl.nameCn;
    dom.transToZ.textContent        = toEl.z;
    dom.transToSymbol.textContent   = toEl.symbol;
    dom.transToName.textContent     = toEl.nameCn;

    dom.screenTransition.dataset.transition = key;
    const bgLayer = dom.screenTransition.querySelector('.transition-bg-layer');
    bgLayer.style.animation = 'none';
    void bgLayer.offsetWidth;
    bgLayer.style.animation = '';

    showScreen('transition');

    dom.btnContinue.onclick = () => {
      showScreen('game');
      resolve();
    };
  });
}

// ── 提交验证（只验证外层） ────────────────────────────────────
async function handleConfirmAtom() {
  if (gameState.isAnimating || !gameState.innerFilled) return;
  if (gameState.lives <= 0) return;

  const outerIdx     = gameState.outerShellIdx;
  const correctOuter = gameState.targetConfig[outerIdx];
  const playerOuter  = gameState.shells[outerIdx] || 0;

  if (playerOuter === correctOuter) {
    await onAtomCorrect();
  } else {
    onAtomWrong(correctOuter, playerOuter);
  }
}

// ── 原子建构正确 ──────────────────────────────────────────────
async function onAtomCorrect() {
  gameState.isAnimating = true;
  dom.atomSvg.classList.add('atom-pulse-correct');
  await sleep(650);
  dom.atomSvg.classList.remove('atom-pulse-correct');

  // 元素档案弹出 3 秒
  await showElementFact();

  gameState.collectedAtoms++;
  updateFusionPool();

  // 最后一个元素 Og，只需1个原子即胜利
  if (gameState.currentZ === MAX_Z) {
    gameState.solvedCount++;
    endGame(true);
    return;
  }

  if (gameState.collectedAtoms >= gameState.fusionNeeded) {
    await doFusion();
  } else {
    // Z≤26：重置外层，继续建第2个原子（内层保持显示，动画重播）
    const outerIdx = gameState.outerShellIdx;
    gameState.shells[outerIdx] = 0;
    gameState.innerFilled = false;
    // 重建内层动画（给玩家第2次看内层填充）
    const el = ELEMENTS[gameState.currentZ - 1];
    showAtomFeedback('correct',
      `✓ 第1个${el.nameCn}送入聚变炉！再建一个触发聚变`);
    // 重置外层高亮
    dom.atomSvg.querySelectorAll('.outer-ring-active').forEach(r =>
      r.classList.remove('outer-ring-active'));
    // 清除外层电子再重播内层动画
    gameState.shells = new Array(gameState.targetConfig.length).fill(0);
    renderElectrons();
    gameState.isAnimating = false;
    await animateInnerShells(gameState.targetConfig);
  }
}

// ── 聚变（凑齐所需数量） ──────────────────────────────────────
async function doFusion() {
  dom.atomSvg.classList.add('atom-fusion-flash');
  await sleep(850);
  dom.atomSvg.classList.remove('atom-fusion-flash');

  gameState.solvedCount++;

  if (gameState.solvedCount >= MAX_Z) {
    endGame(true);
    return;
  }

  const oldStage = getStageForZ(gameState.currentZ);
  const nextZ    = gameState.currentZ + 1;
  const newStage = getStageForZ(nextZ);

  gameState.currentZ = nextZ;
  gameState.stage    = newStage;

  if (oldStage !== newStage) {
    await playTransitionCutscene(oldStage, newStage);
  }

  gameState.isAnimating = false;
  startRound(gameState.currentZ);
}

// ── 原子配置错误（只提示外层） ───────────────────────────────
function onAtomWrong(correctOuter, playerOuter) {
  gameState.lives--;
  updateHearts();
  shakeScreen();

  const el      = ELEMENTS[gameState.currentZ - 1];
  const outerIdx = gameState.outerShellIdx;
  const letter   = SHELL_LETTERS[outerIdx];

  if (gameState.lives <= 0) {
    showAtomFeedback('wrong',
      `✗ ${el.nameCn}（Z=${el.z}）的${letter}壳应有 ${correctOuter} 个电子`);
    setTimeout(() => endGame(false), 2000);
  } else {
    showAtomFeedback('wrong',
      `✗ ${letter}壳应有 ${correctOuter} 个，你放了 ${playerOuter} 个。还剩 ${gameState.lives} 命`);
    // 只重置外层，内层保持不变
    setTimeout(() => {
      gameState.shells[outerIdx] = 0;
      renderElectrons();
      hideAtomFeedback();
    }, 1300);
  }
}

// ── 游戏结束 ──────────────────────────────────────────────────
function endGame(won) {
  if (won) {
    startFireworks();
    showScreen('victory');
  } else {
    const reached = gameState.solvedCount;
    dom.goElementZ.textContent = reached;

    const displayZ = Math.max(1, gameState.currentZ);
    const el = ELEMENTS[displayZ - 1];
    dom.goZ.textContent      = el.z;
    dom.goSymbol.textContent = el.symbol;
    dom.goName.textContent   = el.nameCn;

    const pct = Math.round(reached / MAX_Z * 100);
    setTimeout(() => { dom.summaryFill.style.width = pct + '%'; }, 300);
    dom.summaryPct.textContent = `完成了 ${pct}%（建构了 ${reached} / ${MAX_Z} 种元素）`;

    showScreen('gameover');
  }
}

// ── 烟花 ──────────────────────────────────────────────────────
function startFireworks() {
  const container = dom.fireworksContainer;
  container.innerHTML = '';
  const colors = ['#FF8C00', '#FFD700', '#00BFFF', '#00FF88', '#FF00FF', '#FF3B3B', '#FFFFFF', '#9B59B6'];
  for (let i = 0; i < 80; i++) {
    const p = document.createElement('div');
    p.className = 'confetti-particle';
    const x        = Math.random() * 100;
    const delay    = Math.random() * 2.0;
    const duration = 1.8 + Math.random() * 2.5;
    const color    = colors[Math.floor(Math.random() * colors.length)];
    const size     = 5 + Math.random() * 10;
    const rotate   = Math.random() * 360;
    const dx       = (Math.random() - 0.5) * 80;
    p.style.cssText = [
      `left:${x}%`, `background:${color}`,
      `width:${size}px`, `height:${size * 0.4}px`,
      `animation-delay:${delay}s`, `animation-duration:${duration}s`,
      `transform:rotate(${rotate}deg) translateX(${dx}px)`,
    ].join(';');
    container.appendChild(p);
  }
}

// ── 开始新一轮 ────────────────────────────────────────────────
function startRound(z) {
  const el     = ELEMENTS[z - 1];
  const config = getCorrectConfig(z);

  gameState.targetConfig   = config;
  gameState.shells         = new Array(config.length).fill(0);
  gameState.outerShellIdx  = config.length - 1;
  gameState.innerFilled    = false;
  gameState.collectedAtoms = 0;
  gameState.fusionNeeded   = getFusionNeeded(z);

  // 元素信息面板
  dom.atomZNum.textContent      = el.z;
  dom.atomSymbolBig.textContent = el.symbol;
  dom.atomNameCn.textContent    = el.nameCn;
  dom.atomMass.textContent      = el.mass;
  dom.atomFact.textContent      = el.fact;

  // 元素档案卡片内容
  dom.factOverlayZ.textContent      = el.z;
  dom.factOverlaySymbol.textContent = el.symbol;
  dom.factOverlayName.textContent   = el.nameCn;
  dom.factOverlayFact.textContent   = el.fact;
  // 确保档案隐藏
  dom.factOverlay.classList.remove('visible');
  dom.factOverlay.classList.add('hidden');

  buildAtomSVG(z);
  renderElectrons();
  updateFusionPool();
  updateHUD();
  hideAtomFeedback();

  // 播放内层自动填充动画（不等待它完成，继续下方代码）
  animateInnerShells(config);
}

// ── 开始游戏（完整重置） ──────────────────────────────────────
function startGame() {
  gameState.currentZ       = 1;
  gameState.solvedCount    = 0;
  gameState.lives          = TOTAL_LIVES;
  gameState.stage          = 1;
  gameState.isAnimating    = false;
  gameState.shells         = [];
  gameState.targetConfig   = [];
  gameState.outerShellIdx  = 0;
  gameState.innerFilled    = false;
  gameState.collectedAtoms = 0;
  gameState.fusionNeeded   = 2;

  [dom.heart1, dom.heart2, dom.heart3].forEach(h => h.classList.remove('lost', 'breaking'));

  dom.progressFill.style.transition = 'none';
  dom.progressFill.style.width = '0%';
  void dom.progressFill.offsetWidth;
  dom.progressFill.style.transition = '';

  dom.screenGame.dataset.stage = '1';

  showScreen('game');
  startRound(1);
}

// ── 初始化 ────────────────────────────────────────────────────
function init() {
  cacheDOM();

  dom.btnStart.addEventListener('click', startGame);
  dom.btnRestart.addEventListener('click', startGame);
  dom.btnPlayAgain.addEventListener('click', startGame);
  dom.btnConfirmAtom.addEventListener('click', handleConfirmAtom);

  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !gameState.isAnimating) handleConfirmAtom();
  });
}

document.addEventListener('DOMContentLoaded', init);
