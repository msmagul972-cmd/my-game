const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const ui = {
  hpText: document.getElementById("hpText"),
  hpFill: document.getElementById("hpFill"),
  wave: document.getElementById("wave"),
  enemies: document.getElementById("enemies"),
  kills: document.getElementById("kills"),
  score: document.getElementById("score"),
  damageText: document.getElementById("damageText"),
  speedText: document.getElementById("speedText"),
  rangeText: document.getElementById("rangeText"),
  log: document.getElementById("log"),
  centerBanner: document.getElementById("centerBanner"),
  startGame: document.getElementById("startGame"),
  attackButton: document.getElementById("attackButton"),
  dashButton: document.getElementById("dashButton"),
  restart: document.getElementById("restart"),
  upgradePanel: document.getElementById("upgradePanel"),
  upgradeChoices: document.getElementById("upgradeChoices"),
  touchAttack: document.getElementById("touchAttack"),
};

const W = canvas.width;
const H = canvas.height;
const ARENA = { x: 28, y: 136, w: W - 56, h: H - 314 };
const keys = new Set();
const touchDirs = new Set();
const stick = { active: false, id: null, x: 0, y: 0 };
const sprites = {};
const spriteSources = {
  hero: "assets/units/hero_fantasy_sheet.png",
  monster: "assets/units/monster_sheet.png",
  grass: "assets/tiles/grass.png",
  grass2: "assets/tiles/grass2.png",
  tree: "assets/resources/tree.png",
  stone: "assets/resources/stone.png",
};
const spriteMeta = {
  hero: { frameWidth: 72, frameHeight: 96, frames: 4 },
  monster: { frameWidth: 68, frameHeight: 84, frames: 4 },
};

let game;
let lastTime = performance.now();
let pointer = { x: W / 2, y: H / 2 };
let enemyId = 1;

function createGame() {
  enemyId = 1;
  return {
    mode: "ready",
    time: 0,
    wave: 0,
    waveActive: false,
    spawnLeft: 0,
    spawnTimer: 0,
    kills: 0,
    score: 0,
    hero: {
      x: W / 2,
      y: H / 2 + 38,
      r: 22,
      hp: 140,
      maxHp: 140,
      speed: 260,
      damage: 28,
      range: 96,
      attackArc: Math.PI * 0.85,
      cooldown: 0,
      cooldownMax: 0.48,
      attackTimer: 0,
      attackDuration: 0.26,
      attackHits: new Set(),
      facing: -Math.PI / 2,
      swingSide: 1,
      swordArm: 0,
      walking: false,
      dashCooldown: 0,
      invulnerable: 0,
    },
    enemies: [],
    particles: [],
    props: seedProps(),
    upgradesTaken: 0,
  };
}

function seedProps() {
  const props = [];
  const blocked = { x: W / 2 - 135, y: H / 2 - 105, w: 270, h: 240 };
  for (let i = 0; i < 44; i += 1) {
    const roll = Math.random();
    const type = roll < 0.34 ? "reeds" : roll < 0.56 ? "tree" : roll < 0.78 ? "bogRock" : "mireGlow";
    let x = 0;
    let y = 0;
    let attempts = 0;
    do {
      x = random(ARENA.x + 20, ARENA.x + ARENA.w - 20);
      y = random(ARENA.y + 20, ARENA.y + ARENA.h - 20);
      attempts += 1;
    } while (attempts < 30 && x > blocked.x && x < blocked.x + blocked.w && y > blocked.y && y < blocked.y + blocked.h);
    props.push({ type, x, y, scale: random(0.7, 1.18), shade: Math.random(), sway: random(0, Math.PI * 2) });
  }
  return props;
}

function initSprites() {
  const fallback = {
    grass: svgSprite(80, 80, '<rect width="80" height="80" fill="#2f6b37"/><path d="M8 70C30 50 45 54 72 30M0 38c24-14 44-10 80-28" stroke="#3e8345" stroke-width="9" opacity=".55"/><path d="M12 24l8-15M36 70l11-19M62 48l8-16" stroke="#75b76b" stroke-width="4"/>'),
    grass2: svgSprite(80, 80, '<rect width="80" height="80" fill="#285c34"/><path d="M-10 62C20 38 48 52 90 16" stroke="#367642" stroke-width="10" opacity=".42"/><circle cx="19" cy="19" r="3" fill="#81b969" opacity=".5"/><circle cx="58" cy="55" r="2" fill="#81b969" opacity=".45"/>'),
    tree: svgSprite(64, 82, '<ellipse cx="32" cy="74" rx="20" ry="6" fill="#000" opacity=".25"/><path d="M26 73l5-34h9l4 34z" fill="#6a3f22"/><circle cx="22" cy="34" r="18" fill="#2f6f39"/><circle cx="43" cy="33" r="17" fill="#3b8544"/><circle cx="32" cy="18" r="20" fill="#367a40"/><circle cx="25" cy="14" r="7" fill="#78b863" opacity=".35"/>'),
    stone: svgSprite(66, 48, '<ellipse cx="34" cy="41" rx="24" ry="6" fill="#000" opacity=".25"/><path d="M9 39 22 13 39 6 58 36z" fill="#69736d"/><path d="M13 38 24 14 31 38z" fill="#a3aaa3"/><path d="M38 8 58 36 32 38z" fill="#4b5550"/>'),
    hero: svgSprite(58, 82, '<ellipse cx="29" cy="75" rx="17" ry="6" fill="#000" opacity=".25"/><rect x="20" y="34" width="18" height="26" rx="5" fill="#879199"/><circle cx="29" cy="24" r="12" fill="#d0b892"/><path d="M16 38 29 31 42 38 29 49z" fill="#2e67ad"/><path d="M41 39 55 15" stroke="#d9d0b8" stroke-width="4" stroke-linecap="round"/>'),
    monster: svgSprite(68, 84, '<ellipse cx="34" cy="75" rx="22" ry="7" fill="#000" opacity=".28"/><rect x="21" y="38" width="26" height="22" rx="8" fill="#793432"/><circle cx="34" cy="27" r="17" fill="#a84f42"/><circle cx="27" cy="26" r="3" fill="#1b0f0e"/><circle cx="42" cy="26" r="3" fill="#1b0f0e"/><path d="M20 17 8 5l5 23M48 17 60 5l-5 23" fill="#d9c09d"/>'),
  };

  for (const [name, source] of Object.entries(spriteSources)) {
    const img = new Image();
    img.onerror = () => {
      img.onerror = null;
      img.src = fallback[name];
    };
    img.src = source;
    sprites[name] = img;
  }
}

function svgSprite(width, height, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function startRun() {
  game = createGame();
  game.mode = "running";
  ui.centerBanner.classList.add("hidden");
  ui.upgradePanel.classList.add("hidden");
  addLog("The Warden enters the arena.");
  startNextWave();
}

function startNextWave() {
  game.mode = "running";
  game.wave += 1;
  game.waveActive = true;
  game.spawnLeft = 3 + game.wave * 3;
  game.spawnTimer = 1.0;
  ui.upgradePanel.classList.add("hidden");
  addLog(`Wave ${game.wave} approaches.`);
  updateUi();
}

function completeWave() {
  game.waveActive = false;
  game.mode = "upgrade";
  game.hero.hp = Math.min(game.hero.maxHp, game.hero.hp + 12 + game.wave * 2);
  addLog(`Wave ${game.wave} cleared. Choose an upgrade.`);
  showUpgrades();
  updateUi();
}

function showUpgrades() {
  const choices = [
    {
      title: "Sharper Blade",
      desc: "+7 sword damage",
      apply: () => {
        game.hero.damage += 7;
      },
    },
    {
      title: "Knight Training",
      desc: "+24 max HP and heal",
      apply: () => {
        game.hero.maxHp += 24;
        game.hero.hp = Math.min(game.hero.maxHp, game.hero.hp + 42);
      },
    },
    {
      title: "Long Guard",
      desc: "+14 sword range",
      apply: () => {
        game.hero.range += 14;
      },
    },
    {
      title: "Light Boots",
      desc: "+22 movement speed",
      apply: () => {
        game.hero.speed += 22;
      },
    },
    {
      title: "Fast Recovery",
      desc: "-12% attack cooldown",
      apply: () => {
        game.hero.cooldownMax = Math.max(0.28, game.hero.cooldownMax * 0.88);
      },
    },
  ];

  ui.upgradeChoices.innerHTML = "";
  shuffle(choices).slice(0, 3).forEach((choice) => {
    const button = document.createElement("button");
    button.className = "upgrade-choice";
    button.type = "button";
    button.innerHTML = `<span>${choice.title}</span><small>${choice.desc}</small>`;
    button.addEventListener("click", () => {
      choice.apply();
      game.upgradesTaken += 1;
      addLog(`${choice.title} gained.`);
      startNextWave();
    });
    ui.upgradeChoices.appendChild(button);
  });
  ui.upgradePanel.classList.remove("hidden");
}

function update(dt) {
  if (game.mode !== "running") return;
  game.time += dt;
  updateHero(dt);
  updateSpawning(dt);
  updateEnemies(dt);
  updateParticles(dt);
  resolveEnemyHits();

  if (game.waveActive && game.spawnLeft <= 0 && game.enemies.length === 0) {
    completeWave();
  }
}

function updateHero(dt) {
  const h = game.hero;
  h.cooldown = Math.max(0, h.cooldown - dt);
  h.attackTimer = Math.max(0, h.attackTimer - dt);
  h.dashCooldown = Math.max(0, h.dashCooldown - dt);
  h.invulnerable = Math.max(0, h.invulnerable - dt);

  const dir = inputVector();
  h.walking = Boolean(dir.x || dir.y);
  if (dir.x || dir.y) {
    h.facing = Math.atan2(dir.y, dir.x);
    h.x += dir.x * h.speed * dt;
    h.y += dir.y * h.speed * dt;
  }

  h.x = clamp(h.x, ARENA.x + h.r, ARENA.x + ARENA.w - h.r);
  h.y = clamp(h.y, ARENA.y + h.r, ARENA.y + ARENA.h - h.r);

  if (h.attackTimer > 0) damageEnemiesInSwordArc();
}

function inputVector() {
  let x = 0;
  let y = 0;
  x += stick.x;
  y += stick.y;
  if (keys.has("KeyA") || keys.has("ArrowLeft") || touchDirs.has("left")) x -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight") || touchDirs.has("right")) x += 1;
  if (keys.has("KeyW") || keys.has("ArrowUp") || touchDirs.has("up")) y -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown") || touchDirs.has("down")) y += 1;
  const len = Math.hypot(x, y);
  if (!len) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

function updateSpawning(dt) {
  if (!game.waveActive || game.spawnLeft <= 0) return;
  game.spawnTimer -= dt;
  if (game.spawnTimer > 0) return;
  spawnEnemy();
  game.spawnLeft -= 1;
  const fast = Math.max(0.42, 1.2 - game.wave * 0.045);
  game.spawnTimer = fast;
}

function spawnEnemy() {
  const side = Math.floor(Math.random() * 4);
  let x = 0;
  let y = 0;
  if (side === 0) {
    x = random(ARENA.x, ARENA.x + ARENA.w);
    y = ARENA.y - 34;
  } else if (side === 1) {
    x = ARENA.x + ARENA.w + 34;
    y = random(ARENA.y, ARENA.y + ARENA.h);
  } else if (side === 2) {
    x = random(ARENA.x, ARENA.x + ARENA.w);
    y = ARENA.y + ARENA.h + 34;
  } else {
    x = ARENA.x - 34;
    y = random(ARENA.y, ARENA.y + ARENA.h);
  }

  const brute = game.wave >= 4 && Math.random() < 0.22;
  const runner = game.wave >= 2 && Math.random() < 0.26 && !brute;
  const stats = brute
    ? { hp: 68 + game.wave * 12, speed: 78 + game.wave * 2, damage: 14 + game.wave * 1.7, r: 24, score: 32 }
    : runner
      ? { hp: 26 + game.wave * 5, speed: 136 + game.wave * 4, damage: 8 + game.wave, r: 17, score: 18 }
      : { hp: 34 + game.wave * 6, speed: 88 + game.wave * 3, damage: 8 + game.wave * 1.2, r: 20, score: 22 };

  game.enemies.push({
    id: enemyId++,
    x,
    y,
    maxHp: stats.hp,
    hp: stats.hp,
    speed: stats.speed,
    damage: stats.damage,
    r: stats.r,
    score: stats.score,
    attackTimer: random(0.2, 0.7),
    windup: 0,
    attackAnim: 0,
    attackFacing: 0,
    slow: 0,
    walking: true,
    walkSeed: random(0, Math.PI * 2),
    type: brute ? "brute" : runner ? "runner" : "grunt",
  });
}

function updateEnemies(dt) {
  const h = game.hero;
  for (const enemy of game.enemies) {
    enemy.attackTimer = Math.max(0, enemy.attackTimer - dt);
    enemy.attackAnim = Math.max(0, enemy.attackAnim - dt);
    enemy.slow = Math.max(0, enemy.slow - dt);
    const dx = h.x - enemy.x;
    const dy = h.y - enemy.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = enemy.speed * (enemy.slow > 0 ? 0.46 : 1);
    enemy.walking = false;
    if (enemy.windup > 0) {
      enemy.windup -= dt;
      enemy.attackFacing = Math.atan2(dy, dx);
      if (enemy.windup <= 0) enemyStrike(enemy);
    } else if (dist > h.r + enemy.r + 16) {
      enemy.x += (dx / dist) * speed * dt;
      enemy.y += (dy / dist) * speed * dt;
      enemy.walking = true;
    }
  }

  for (let i = 0; i < game.enemies.length; i += 1) {
    for (let j = i + 1; j < game.enemies.length; j += 1) {
      const a = game.enemies[i];
      const b = game.enemies[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const min = a.r + b.r;
      if (dist < min) {
        const push = (min - dist) * 0.34;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function resolveEnemyHits() {
  const h = game.hero;
  for (const enemy of game.enemies) {
    const dx = h.x - enemy.x;
    const dy = h.y - enemy.y;
    const dist = Math.hypot(dx, dy);
    if (dist < h.r + enemy.r + 22 && enemy.attackTimer <= 0 && enemy.windup <= 0) {
      enemy.windup = enemy.type === "runner" ? 0.16 : 0.24;
      enemy.attackAnim = enemy.windup + 0.2;
      enemy.attackFacing = Math.atan2(dy, dx);
      enemy.attackTimer = enemy.type === "brute" ? 0.95 : 0.72;
    }
  }
}

function enemyStrike(enemy) {
  const h = game.hero;
  const dx = h.x - enemy.x;
  const dy = h.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const aimed = Math.abs(angleDiff(enemy.attackFacing, angle)) < Math.PI * 0.42;
  if (dist < h.r + enemy.r + 34 && aimed && h.invulnerable <= 0) {
    h.hp -= enemy.damage;
    h.invulnerable = 0.34;
    addParticle(h.x, h.y, "#dc5b4d", 14);
    shake(6);
    if (h.hp <= 0) {
      h.hp = 0;
      gameOver();
    }
  }
}

function attackToward(x, y) {
  if (game.mode !== "running") return;
  const h = game.hero;
  if (h.cooldown > 0) return;
  h.facing = Math.atan2(y - h.y, x - h.x);
  h.swingSide *= -1;
  h.attackTimer = h.attackDuration;
  h.cooldown = h.cooldownMax;
  h.attackHits = new Set();
  addParticle(h.x + Math.cos(h.facing) * 54, h.y + Math.sin(h.facing) * 54, "#e8b95b", 10);
  damageEnemiesInSwordArc();
}

function damageEnemiesInSwordArc() {
  const h = game.hero;
  for (const enemy of [...game.enemies]) {
    if (h.attackHits.has(enemy.id)) continue;
    const dx = enemy.x - h.x;
    const dy = enemy.y - h.y;
    const dist = Math.hypot(dx, dy);
    if (dist > h.range + enemy.r) continue;
    const angle = Math.atan2(dy, dx);
    if (Math.abs(angleDiff(h.facing, angle)) > h.attackArc / 2) continue;
    h.attackHits.add(enemy.id);
    enemy.hp -= h.damage;
    enemy.slow = 0.14;
    enemy.x += Math.cos(h.facing) * 18;
    enemy.y += Math.sin(h.facing) * 18;
    addParticle(enemy.x, enemy.y, enemy.hp <= 0 ? "#e8b95b" : "#f6e6b8", enemy.hp <= 0 ? 18 : 8);
    if (enemy.hp <= 0) killEnemy(enemy);
  }
}

function killEnemy(enemy) {
  const index = game.enemies.indexOf(enemy);
  if (index >= 0) game.enemies.splice(index, 1);
  game.kills += 1;
  game.score += enemy.score + game.wave * 3;
  addLog(`${enemyName(enemy)} defeated.`);
}

function dash() {
  if (game.mode !== "running") return;
  const h = game.hero;
  if (h.dashCooldown > 0) return;
  h.x += Math.cos(h.facing) * 100;
  h.y += Math.sin(h.facing) * 100;
  h.x = clamp(h.x, ARENA.x + h.r, ARENA.x + ARENA.w - h.r);
  h.y = clamp(h.y, ARENA.y + h.r, ARENA.y + ARENA.h - h.r);
  h.invulnerable = 0.22;
  h.dashCooldown = 1.6;
  addParticle(h.x, h.y, "#5bb7dc", 14);
}

function gameOver() {
  game.mode = "gameover";
  ui.centerBanner.classList.remove("hidden");
  ui.centerBanner.querySelector("h2").textContent = "Run Ended";
  ui.centerBanner.querySelector("p").textContent = `You survived ${game.wave} waves and defeated ${game.kills} enemies.`;
  ui.startGame.textContent = "Try Again";
  addLog("The hero has fallen.");
}

function addParticle(x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = random(0, Math.PI * 2);
    const speed = random(45, 180);
    game.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: random(0.24, 0.62),
      maxLife: 0.62,
      color,
      size: random(2, 5),
    });
  }
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

let shakeAmount = 0;
function shake(amount) {
  shakeAmount = Math.max(shakeAmount, amount);
}

function render() {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (shakeAmount > 0) {
    ctx.translate(random(-shakeAmount, shakeAmount), random(-shakeAmount, shakeAmount));
    shakeAmount *= 0.82;
    if (shakeAmount < 0.2) shakeAmount = 0;
  }
  drawArena();
  drawProps();
  drawEnemies();
  drawHero();
  drawParticles();
  drawWaveInfo();
  ctx.restore();
}

function drawArena() {
  const grd = ctx.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, "#17392f");
  grd.addColorStop(0.48, "#102b2c");
  grd.addColorStop(1, "#0a1b18");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, W, H);

  drawSwampWater();
  drawMudTrails();
  drawMossIslands();
  drawSwampMist();

  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(0, 0, W, ARENA.y);
  ctx.fillRect(0, ARENA.y + ARENA.h, W, H - (ARENA.y + ARENA.h));
  ctx.fillRect(0, ARENA.y, ARENA.x, ARENA.h);
  ctx.fillRect(ARENA.x + ARENA.w, ARENA.y, W - (ARENA.x + ARENA.w), ARENA.h);

  ctx.strokeStyle = "rgba(232, 185, 91, 0.45)";
  ctx.lineWidth = 3;
  ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

  ctx.fillStyle = "rgba(126, 210, 139, 0.08)";
  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2 + 40, 150, 98, -0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawSwampWater() {
  ctx.save();
  ctx.globalAlpha = 0.42;
  for (let y = ARENA.y + 10; y < ARENA.y + ARENA.h; y += 42) {
    ctx.strokeStyle = y % 84 === 0 ? "rgba(121, 184, 156, 0.18)" : "rgba(71, 131, 125, 0.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = ARENA.x; x <= ARENA.x + ARENA.w; x += 20) {
      const wave = Math.sin((x + game.time * 24) * 0.026 + y * 0.015) * 6;
      if (x === ARENA.x) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 22; i += 1) {
    const x = ARENA.x + ((i * 97 + Math.sin(game.time + i) * 18) % ARENA.w);
    const y = ARENA.y + 30 + ((i * 151) % (ARENA.h - 60));
    const r = 5 + (i % 3) * 3 + Math.sin(game.time * 2 + i) * 1.4;
    ctx.strokeStyle = "rgba(180, 232, 183, 0.13)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMudTrails() {
  ctx.save();
  ctx.globalAlpha = 0.44;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const trails = [
    { width: 76, color: "rgba(76, 69, 42, 0.62)", points: [[90, 1080], [180, 880], [146, 642], [250, 424], [190, 180]] },
    { width: 64, color: "rgba(69, 83, 43, 0.55)", points: [[622, 1008], [504, 860], [552, 620], [430, 388], [514, 184]] },
    { width: 54, color: "rgba(57, 59, 38, 0.5)", points: [[92, 440], [250, 504], [410, 482], [602, 544]] },
  ];

  for (const trail of trails) {
    ctx.strokeStyle = trail.color;
    ctx.lineWidth = trail.width;
    ctx.beginPath();
    ctx.moveTo(trail.points[0][0], trail.points[0][1]);
    for (let i = 1; i < trail.points.length - 1; i += 1) {
      const current = trail.points[i];
      const next = trail.points[i + 1];
      ctx.quadraticCurveTo(current[0], current[1], (current[0] + next[0]) / 2, (current[1] + next[1]) / 2);
    }
    const last = trail.points[trail.points.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.stroke();

    ctx.strokeStyle = "rgba(18, 34, 28, 0.32)";
    ctx.lineWidth = Math.max(8, trail.width * 0.18);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMossIslands() {
  const patches = [
    [140, 230, 110, 62, -0.4, "#315f39"],
    [500, 260, 120, 70, 0.28, "#3b653c"],
    [220, 560, 140, 76, 0.12, "#355f36"],
    [516, 740, 130, 80, -0.18, "#31573a"],
    [360, 960, 176, 82, 0.05, "#3a683c"],
    [120, 1010, 96, 52, 0.35, "#375b34"],
    [360, 622, 176, 116, -0.08, "#445c34"],
  ];
  for (const [x, y, rx, ry, rot, color] of patches) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(153, 185, 98, 0.3)";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(12, 28, 23, 0.32)";
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.fillStyle = "rgba(166, 190, 96, 0.18)";
    ctx.beginPath();
    ctx.ellipse(-rx * 0.2, -ry * 0.12, rx * 0.52, ry * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(207, 206, 130, 0.16)";
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.ellipse(i * rx * 0.18, ry * 0.18 + Math.sin(i) * 7, rx * 0.09, ry * 0.05, i * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSwampMist() {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = "rgba(159, 207, 167, 0.28)";
  for (let i = 0; i < 7; i += 1) {
    const x = ARENA.x + ((i * 157 + game.time * 18) % ARENA.w);
    const y = ARENA.y + 92 + ((i * 173) % (ARENA.h - 160));
    ctx.beginPath();
    ctx.ellipse(x, y, 118 + (i % 3) * 32, 14 + (i % 2) * 8, Math.sin(i) * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawProps() {
  const sorted = [...game.props].sort((a, b) => a.y - b.y);
  for (const prop of sorted) {
    if (prop.type === "reeds") drawReeds(prop);
    else if (prop.type === "bogRock") drawBogRock(prop);
    else if (prop.type === "mireGlow") drawMireGlow(prop);
    else drawSwampTree(prop);
  }
}

function drawReeds(prop) {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.scale(prop.scale, prop.scale);
  const sway = Math.sin(game.time * 1.6 + prop.sway) * 4;
  ctx.strokeStyle = "rgba(58, 95, 54, 0.95)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (let i = -3; i <= 3; i += 1) {
    const h = 28 + (i % 3) * 8;
    ctx.beginPath();
    ctx.moveTo(i * 5, 0);
    ctx.quadraticCurveTo(i * 4 + sway, -h * 0.48, i * 4 + sway * 1.6, -h);
    ctx.stroke();
  }
  ctx.fillStyle = "#806331";
  ctx.fillRect(-13 + sway, -38, 7, 22);
  ctx.fillRect(10 + sway * 0.6, -30, 6, 18);
  ctx.restore();
}

function drawBogRock(prop) {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.scale(prop.scale, prop.scale);
  ctx.fillStyle = "rgba(0,0,0,0.24)";
  ctx.beginPath();
  ctx.ellipse(0, 8, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#394b42";
  ctx.beginPath();
  ctx.moveTo(-24, 4);
  ctx.lineTo(-12, -18);
  ctx.lineTo(12, -24);
  ctx.lineTo(26, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(115, 152, 111, 0.42)";
  ctx.beginPath();
  ctx.ellipse(-5, -7, 17, 6, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMireGlow(prop) {
  const flicker = 0.68 + Math.sin(game.time * 3 + prop.sway) * 0.22;
  ctx.save();
  ctx.globalAlpha = flicker;
  const gradient = ctx.createRadialGradient(prop.x, prop.y - 18, 2, prop.x, prop.y - 18, 28 * prop.scale);
  gradient.addColorStop(0, "rgba(175, 255, 139, 0.72)");
  gradient.addColorStop(1, "rgba(85, 205, 126, 0)");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(prop.x, prop.y - 18, 28 * prop.scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d6ff9c";
  ctx.beginPath();
  ctx.arc(prop.x, prop.y - 18, 3.5 * prop.scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSwampTree(prop) {
  const img = sprites.tree;
  if (img?.complete) {
    const w = 62 * prop.scale;
    const h = 84 * prop.scale;
    ctx.globalAlpha = 0.84;
    ctx.drawImage(img, prop.x - w / 2, prop.y - h, w, h);
    ctx.globalAlpha = 1;
    return;
  }
  drawReeds(prop);
}

function drawHero() {
  const h = game.hero;
  ctx.save();
  if (h.invulnerable > 0 && Math.floor(game.time * 24) % 2 === 0) ctx.globalAlpha = 0.58;
  drawShadow(h.x, h.y, 28, 9);
  drawHeroBody(h);
  ctx.restore();

  drawBar(h.x - 30, h.y - 64, 60, 7, h.hp / h.maxHp, "#67c486");
}

function drawHeroBody(h) {
  const angle = h.facing;
  const attacking = h.attackTimer > 0;
  const swing = attacking ? easeOutCubic(1 - h.attackTimer / h.attackDuration) : 0;
  const side = h.swingSide || 1;
  const moving = h.walking && !attacking;
  const bob = moving ? Math.sin(game.time * 13.5) * 2.2 : Math.sin(game.time * 3) * 0.7;
  const flip = Math.cos(angle) < -0.08;
  const frame = attacking ? 1 + Math.floor(swing * 2.6) : moving ? Math.floor(game.time * 9.5) % 4 : 0;

  if (attacking) {
    ctx.save();
    ctx.globalAlpha = 0.3 + Math.sin(swing * Math.PI) * 0.18;
    ctx.fillStyle = "#f8e6a5";
    ctx.beginPath();
    ctx.moveTo(h.x, h.y);
    ctx.arc(h.x, h.y, h.range, angle - h.attackArc / 2 * side, angle + h.attackArc / 2 * side, side < 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawHeroCape(h, angle, bob);
  if (!drawFrame("hero", h.x, h.y + 44 + bob, frame, 0.5, 1, 1.02, flip)) {
    drawFallbackHero(h, bob);
  }
  drawHeroFantasyDetails(h, flip, bob);
  drawHeroSword(h, angle, side, swing, attacking);
}

function drawHeroCape(h, angle, bob) {
  const backX = -Math.cos(angle) * 18;
  const backY = -Math.sin(angle) * 14;
  ctx.save();
  ctx.fillStyle = "rgba(75, 34, 86, 0.34)";
  ctx.strokeStyle = "rgba(191, 83, 102, 0.2)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(h.x - 18 + backX * 0.2, h.y - 24 + bob + backY * 0.15);
  ctx.quadraticCurveTo(h.x - 42 + backX, h.y + 12 + bob + backY, h.x - 28 + backX, h.y + 54 + bob + backY);
  ctx.lineTo(h.x - 2 + backX * 0.2, h.y + 42 + bob + backY * 0.55);
  ctx.lineTo(h.x + 28 + backX, h.y + 54 + bob + backY);
  ctx.quadraticCurveTo(h.x + 42 + backX, h.y + 12 + bob + backY, h.x + 18 + backX * 0.2, h.y - 24 + bob + backY * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHeroFantasyDetails(h, flip, bob) {
  ctx.save();
  ctx.translate(h.x, h.y + bob);
  if (flip) ctx.scale(-1, 1);

  ctx.globalAlpha = 0.78;
  ctx.fillStyle = "rgba(224, 187, 92, 0.86)";
  ctx.beginPath();
  ctx.moveTo(-18, -16);
  ctx.lineTo(-28, -8);
  ctx.lineTo(-15, -3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, -16);
  ctx.lineTo(28, -8);
  ctx.lineTo(15, -3);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(135, 202, 220, 0.75)";
  ctx.beginPath();
  ctx.arc(0, -9, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHeroSword(h, angle, side, swing, attacking) {
  const bodyLean = attacking ? Math.sin(swing * Math.PI) * 9 : 0;
  const shoulderX = h.x + Math.cos(angle + Math.PI / 2) * 13 * side + Math.cos(angle) * bodyLean;
  const shoulderY = h.y - 8 + Math.sin(angle + Math.PI / 2) * 13 * side + Math.sin(angle) * bodyLean;
  const armAngle = attacking ? angle + lerp(-1.2 * side, 0.98 * side, swing) : angle + 0.38 * side;
  const handX = shoulderX + Math.cos(armAngle) * 24;
  const handY = shoulderY + Math.sin(armAngle) * 24;
  const swordAngle = attacking ? angle + lerp(-1.08 * side, 1.04 * side, swing) : angle + 0.24 * side;
  const bladeLength = attacking ? h.range : 66;
  const tipX = handX + Math.cos(swordAngle) * bladeLength;
  const tipY = handY + Math.sin(swordAngle) * bladeLength;

  ctx.strokeStyle = "#d5bfa1";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  ctx.strokeStyle = "rgba(52, 60, 63, 0.72)";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(handX - Math.cos(swordAngle) * 2, handY - Math.sin(swordAngle) * 2);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.strokeStyle = "#f7f0db";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = "#7c5a28";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(handX - Math.sin(swordAngle) * 12, handY + Math.cos(swordAngle) * 12);
  ctx.lineTo(handX + Math.sin(swordAngle) * 12, handY - Math.cos(swordAngle) * 12);
  ctx.stroke();

  if (attacking) {
    ctx.save();
    ctx.globalAlpha = 0.46;
    ctx.strokeStyle = "#f8e6a5";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.range * 0.78, angle - h.attackArc * 0.42, angle + h.attackArc * 0.42, side < 0);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFallbackHero(h, bob) {
  ctx.save();
  ctx.translate(h.x, h.y + bob);
  ctx.fillStyle = "#2f67a9";
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d4bf96";
  ctx.beginPath();
  ctx.arc(0, -30, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7d8e98";
  ctx.fillRect(-13, -18, 26, 27);
  ctx.restore();
}

function drawEnemies() {
  const sorted = [...game.enemies].sort((a, b) => a.y - b.y);
  for (const enemy of sorted) {
    drawShadow(enemy.x, enemy.y, enemy.r + 8, 8);
    const scale = enemy.type === "brute" ? 1.16 : enemy.type === "runner" ? 0.86 : 1;
    drawEnemyBody(enemy, scale);
    drawBar(enemy.x - 24, enemy.y - 54 * scale, 48, 5, enemy.hp / enemy.maxHp, "#dc5b4d");
  }
}

function drawEnemyBody(enemy, scale) {
  const attacking = enemy.windup > 0 || enemy.attackAnim > 0;
  const attackProgress = attacking ? clamp(1 - enemy.attackAnim / 0.44, 0, 1) : 0;
  const face = enemy.attackFacing || Math.atan2(game.hero.y - enemy.y, game.hero.x - enemy.x);
  const lunge = attacking ? Math.sin(attackProgress * Math.PI) * 16 : 0;
  const x = enemy.x + Math.cos(face) * lunge;
  const y = enemy.y + Math.sin(face) * lunge;
  const walkRate = enemy.type === "runner" ? 12 : enemy.type === "brute" ? 6 : 8;
  const idleFrame = enemy.walking ? Math.floor(game.time * walkRate + enemy.walkSeed) : 0;
  const frame = enemy.windup > 0 ? 1 : enemy.attackAnim > 0 ? 2 + Math.floor(attackProgress * 2) : idleFrame;
  const flip = Math.cos(face) < -0.08;

  if (enemy.windup > 0) {
    ctx.save();
    ctx.globalAlpha = 0.18 + Math.sin(game.time * 18) * 0.06;
    ctx.fillStyle = "#df5c4e";
    ctx.beginPath();
    ctx.moveTo(enemy.x, enemy.y);
    ctx.arc(enemy.x, enemy.y, enemy.r + 42, face - 0.55, face + 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (!drawFrame("monster", x, y + 42 * scale, frame, 0.5, 1, scale, flip)) {
    drawFallbackEnemy(enemy, x, y, scale, face);
  }

  drawEnemyTypeDetails(enemy, x, y, scale, flip);
  drawEnemyAttackLayer(enemy, x, y, scale, face, attackProgress, attacking);
}

function drawEnemyTypeDetails(enemy, x, y, scale, flip) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);

  if (enemy.type === "brute") {
    ctx.fillStyle = "rgba(117, 35, 29, 0.58)";
    ctx.beginPath();
    ctx.ellipse(0, -6 * scale, 25 * scale, 29 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(236, 185, 117, 0.8)";
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(-24 * scale, -29 * scale);
    ctx.lineTo(-35 * scale, -43 * scale);
    ctx.moveTo(24 * scale, -29 * scale);
    ctx.lineTo(35 * scale, -43 * scale);
    ctx.stroke();
  } else if (enemy.type === "runner") {
    ctx.strokeStyle = "rgba(206, 176, 92, 0.75)";
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(-18 * scale, -12 * scale);
    ctx.lineTo(-31 * scale, 17 * scale);
    ctx.moveTo(18 * scale, -12 * scale);
    ctx.lineTo(31 * scale, 17 * scale);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(222, 252, 133, 0.78)";
  ctx.beginPath();
  ctx.arc(-7 * scale, -27 * scale, 2.5 * scale, 0, Math.PI * 2);
  ctx.arc(7 * scale, -27 * scale, 2.5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemyAttackLayer(enemy, x, y, scale, face, attackProgress, attacking) {
  if (!attacking) return;
  const pulse = Math.sin(Math.max(0.04, attackProgress) * Math.PI);
  const reach = (24 + pulse * 32) * scale;
  const spread = 15 * scale;
  const baseForward = 4 * scale;

  ctx.save();
  ctx.strokeStyle = "rgba(59, 26, 20, 0.92)";
  ctx.lineWidth = 6 * scale;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const side of [-1, 1]) {
    const sx = x + Math.cos(face + Math.PI / 2) * spread * side + Math.cos(face) * baseForward;
    const sy = y + Math.sin(face + Math.PI / 2) * spread * side + Math.sin(face) * baseForward;
    const ex = sx + Math.cos(face) * reach + Math.cos(face + Math.PI / 2) * side * 8 * scale;
    const ey = sy + Math.sin(face) * reach + Math.sin(face + Math.PI / 2) * side * 8 * scale;
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
  }
  ctx.stroke();

  ctx.strokeStyle = "#f0dfbe";
  ctx.lineWidth = 2.5 * scale;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    const ex = x + Math.cos(face + Math.PI / 2) * spread * side + Math.cos(face) * (reach + 10 * scale);
    const ey = y + Math.sin(face + Math.PI / 2) * spread * side + Math.sin(face) * (reach + 10 * scale);
    ctx.moveTo(ex - Math.cos(face) * 12 * scale, ey - Math.sin(face) * 12 * scale);
    ctx.lineTo(ex, ey);
  }
  ctx.stroke();
  ctx.restore();
}

function drawFallbackEnemy(enemy, x, y, scale, face) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(face + Math.PI / 2);
  ctx.fillStyle = enemy.type === "brute" ? "#7c322d" : enemy.type === "runner" ? "#a6573d" : "#93453b";
  ctx.beginPath();
  ctx.ellipse(0, 5, enemy.r * 0.9 * scale, enemy.r * 1.18 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#cf7651";
  ctx.beginPath();
  ctx.arc(0, -enemy.r * 0.78 * scale, enemy.r * 0.88 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles() {
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWaveInfo() {
  if (game.mode === "running") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fillRect(ARENA.x + 12, ARENA.y + 12, 218, 38);
    ctx.fillStyle = "#f5ead5";
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.fillText(`Wave ${game.wave}`, ARENA.x + 26, ARENA.y + 37);
    ctx.fillStyle = "#b9c8b1";
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillText(`Spawning: ${game.spawnLeft}`, ARENA.x + 105, ARENA.y + 37);
  }
}

function drawFrame(name, x, y, frame, anchorX, anchorY, scale = 1, flip = false) {
  const img = sprites[name];
  const meta = spriteMeta[name];
  if (!img?.complete || !meta || img.width < meta.frameWidth) return false;
  const availableFrames = Math.max(1, Math.floor(img.width / meta.frameWidth));
  const f = Math.abs(Math.floor(frame)) % Math.min(meta.frames, availableFrames);
  const w = meta.frameWidth * scale;
  const h = meta.frameHeight * scale;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  const dx = flip ? -w * (1 - anchorX) : -w * anchorX;
  ctx.drawImage(img, f * meta.frameWidth, 0, meta.frameWidth, meta.frameHeight, dx, -h * anchorY, w, h);
  ctx.restore();
  return true;
}

function drawShadow(x, y, rx, ry) {
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(x, y + 22, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBar(x, y, w, h, pct, color) {
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(pct, 0, 1), h);
  ctx.strokeStyle = "rgba(245,234,213,0.36)";
  ctx.strokeRect(x, y, w, h);
}

function updateUi() {
  const h = game.hero;
  const hpPct = h.hp / h.maxHp;
  ui.hpText.textContent = `${Math.ceil(h.hp)} / ${h.maxHp}`;
  ui.hpFill.style.width = `${Math.round(hpPct * 100)}%`;
  ui.hpFill.style.background = hpPct < 0.32 ? "linear-gradient(90deg, #dc5b4d, #e8b95b)" : "linear-gradient(90deg, #67c486, #d4d86a)";
  ui.wave.textContent = String(game.wave || 1);
  ui.enemies.textContent = String(game.enemies.length + game.spawnLeft);
  ui.kills.textContent = String(game.kills);
  ui.score.textContent = String(game.score);
  ui.damageText.textContent = String(game.hero.damage);
  ui.speedText.textContent = String(Math.round(game.hero.speed));
  ui.rangeText.textContent = String(Math.round(game.hero.range));
}

function loop(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  render();
  updateUi();
  requestAnimationFrame(loop);
}

function addLog(text) {
  const entry = document.createElement("div");
  entry.textContent = text;
  ui.log.prepend(entry);
  while (ui.log.children.length > 8) ui.log.lastChild.remove();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const clientX = event.clientX ?? event.touches?.[0]?.clientX ?? 0;
  const clientY = event.clientY ?? event.touches?.[0]?.clientY ?? 0;
  return {
    x: ((clientX - rect.left) / rect.width) * W,
    y: ((clientY - rect.top) / rect.height) * H,
  };
}

function bindEvents() {
  window.addEventListener("keydown", (event) => {
    keys.add(event.code);
    if (event.code === "Space") {
      event.preventDefault();
      attackToward(pointer.x, pointer.y);
    }
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") dash();
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));

  canvas.addEventListener("pointermove", (event) => {
    pointer = canvasPoint(event);
    if (game?.mode === "running") game.hero.facing = Math.atan2(pointer.y - game.hero.y, pointer.x - game.hero.x);
  });
  canvas.addEventListener("pointerdown", (event) => {
    pointer = canvasPoint(event);
    attackToward(pointer.x, pointer.y);
  });

  ui.startGame.addEventListener("click", startRun);
  ui.restart.addEventListener("click", startRun);
  ui.attackButton.addEventListener("click", () => attackToward(pointer.x, pointer.y));
  ui.touchAttack.addEventListener("click", () => attackToward(autoAimPoint().x, autoAimPoint().y));
  ui.dashButton.addEventListener("click", dash);
  bindJoystick();

  document.querySelectorAll("[data-dir]").forEach((button) => {
    const dir = button.dataset.dir;
    const down = (event) => {
      event.preventDefault();
      touchDirs.add(dir);
    };
    const up = (event) => {
      event.preventDefault();
      touchDirs.delete(dir);
    };
    button.addEventListener("pointerdown", down);
    button.addEventListener("pointerup", up);
    button.addEventListener("pointercancel", up);
    button.addEventListener("pointerleave", up);
  });
}

function autoAimPoint() {
  const h = game.hero;
  let target = null;
  let best = Infinity;
  for (const enemy of game.enemies) {
    const d = Math.hypot(enemy.x - h.x, enemy.y - h.y);
    if (d < best) {
      best = d;
      target = enemy;
    }
  }
  if (target && best < 360) return { x: target.x, y: target.y };
  return { x: h.x + Math.cos(h.facing) * 100, y: h.y + Math.sin(h.facing) * 100 };
}

function bindJoystick() {
  const pad = document.getElementById("moveStick");
  const knob = document.getElementById("stickKnob");
  if (!pad || !knob) return;

  function updateStick(event) {
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = event.clientX - cx;
    const dy = event.clientY - cy;
    const max = rect.width * 0.36;
    const len = Math.hypot(dx, dy);
    const clamped = Math.min(max, len);
    const nx = len ? dx / len : 0;
    const ny = len ? dy / len : 0;
    stick.x = (nx * clamped) / max;
    stick.y = (ny * clamped) / max;
    knob.style.transform = `translate(calc(-50% + ${nx * clamped}px), calc(-50% + ${ny * clamped}px))`;
  }

  function resetStick() {
    stick.active = false;
    stick.id = null;
    stick.x = 0;
    stick.y = 0;
    knob.style.transform = "translate(-50%, -50%)";
  }

  pad.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    stick.active = true;
    stick.id = event.pointerId;
    pad.setPointerCapture(event.pointerId);
    updateStick(event);
  });
  pad.addEventListener("pointermove", (event) => {
    if (!stick.active || stick.id !== event.pointerId) return;
    event.preventDefault();
    updateStick(event);
  });
  pad.addEventListener("pointerup", resetStick);
  pad.addEventListener("pointercancel", resetStick);
}

function enemyName(enemy) {
  if (enemy.type === "brute") return "Brute";
  if (enemy.type === "runner") return "Runner";
  return "Goblin";
}

function random(min, max) {
  return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function angleDiff(a, b) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

initSprites();
game = createGame();
bindEvents();
addLog("Ready. Start the run when you are prepared.");
updateUi();
requestAnimationFrame(loop);
