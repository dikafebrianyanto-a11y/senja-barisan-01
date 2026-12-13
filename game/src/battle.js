// Battle mechanics: grid, movement ranges, combat forecast, skills,
// initiative turn order and the enemy AI. Rendering lives in render.js.
import { COLS, ROWS, TERRAIN } from './config.js';
import { G, spawnEnemyUnit, spawnPlayerUnit, grantXp } from './state.js';
import { rand, clamp } from './random.js';
import { sfx } from './audio.js';

export function tileAt(battle, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[battle.map[y][x]];
}

export function unitAt(battle, x, y) {
  return battle.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function dist(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function startBattle(node) {
  const heroes = G.squad.filter((h) => h.alive);
  const units = heroes.map((hero, i) => {
    const [x, y] = node.spawn[i % node.spawn.length];
    return spawnPlayerUnit(hero, x, y);
  });
  for (const [type, x, y, lv] of node.foes) units.push(spawnEnemyUnit(type, x, y, lv));
  G.battle = {
    node, map: node.map, units, round: 1, queue: [], qi: 0,
    mode: 'idle', reachable: new Map(), targets: [], skillTiles: [],
    log: [`${node.name} — kalahkan ${node.foes.length} musuh!`],
    over: false, won: false, busy: false, forecast: null, hoverTile: null,
    xpEarned: 0, goldEarned: 0, kills: 0,
  };
  G.screen = 'battle';
  buildQueue();
  beginTurn();
}

function buildQueue() {
  const b = G.battle;
  b.queue = b.units.filter((u) => u.alive)
    .sort((a, c) => (c.spd + rand() * 2) - (a.spd + rand() * 2))
    .map((u) => u.id);
  b.qi = 0;
}

export function activeUnit() {
  const b = G.battle;
  if (!b) return null;
  const id = b.queue[b.qi];
  return b.units.find((u) => u.id === id && u.alive) || null;
}

export function logLine(text) {
  const b = G.battle;
  b.log.push(text);
  if (b.log.length > 7) b.log.shift();
}

export function addFloat(x, y, text, color) {
  G.floats.push({ x, y, text, color, t: 0 });
}

// Dijkstra over terrain costs; occupied tiles block, allies can be passed.
export function computeReachable(unit) {
  const b = G.battle;
  const best = new Map();
  const key = (x, y) => `${x},${y}`;
  best.set(key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, steps: 0 });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0, steps: 0 }];
  while (frontier.length) {
    frontier.sort((a, c) => a.cost - c.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const tile = tileAt(b, nx, ny);
      if (!tile || tile.blocked) continue;
      const occupant = unitAt(b, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + tile.cost;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        const entry = { x: nx, y: ny, cost, steps: cur.steps + 1 };
        best.set(k, entry);
        frontier.push(entry);
      }
    }
  }
  for (const [k, v] of best) {
    const occupant = unitAt(b, v.x, v.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

export function effectiveRange(unit) {
  const b = G.battle;
  const tile = tileAt(b, unit.x, unit.y);
  let [min, max] = unit.range;
  if (unit.cls === 'pemanah' && tile && tile.high) max += 1;
  return [min, max];
}

export function attackTargets(unit, fromX, fromY) {
  const b = G.battle;
  const [min, max] = effectiveRange({ ...unit, x: fromX ?? unit.x, y: fromY ?? unit.y });
  const origin = { x: fromX ?? unit.x, y: fromY ?? unit.y };
  return b.units.filter((u) => u.alive && u.side !== unit.side
    && dist(origin, u) >= min && dist(origin, u) <= max);
}

function flankBonus(attacker, defender) {
  const b = G.battle;
  const allies = b.units.filter((u) => u.alive && u.side === attacker.side
    && u.id !== attacker.id && dist(u, defender) === 1);
  return allies.length > 0;
}

function captainAura(unit) {
  const b = G.battle;
  if (unit.side !== 'player') return 0;
  const captain = b.units.find((u) => u.alive && u.cls === 'kapten' && u.id !== unit.id);
  return captain && dist(captain, unit) === 1 ? 1 : 0;
}

// Full damage preview shown before the player commits to an attack.
export function forecast(attacker, defender) {
  const b = G.battle;
  const defTile = tileAt(b, defender.x, defender.y);
  const atkTile = tileAt(b, attacker.x, attacker.y);
  const flank = flankBonus(attacker, defender);
  let atk = attacker.atk;
  if (attacker.cls === 'penunggang' && attacker.movedTiles >= 3) atk += 4;
  if (attacker.cls === 'pemanah' && atkTile && atkTile.high) atk += 2;
  if (flank) atk += 2;
  let def = defender.def + (defTile ? defTile.def : 0) + captainAura(defender);
  if (attacker.magic) def = Math.floor(def / 2);
  const damage = Math.max(1, atk - def);
  let hit = 88 + (defTile ? defTile.hit : 0) + (flank ? 15 : 0)
    + (attacker.spd - defender.spd) * 2;
  if (atkTile && atkTile.high && !defTile?.high) hit += 8;
  hit = clamp(hit, 35, 100);
  const crit = clamp(5 + (attacker.spd - defender.spd), 2, 25);
  const [cMin, cMax] = effectiveRange(defender);
  const d = dist(attacker, defender);
  let counter = null;
  if (d >= cMin && d <= cMax && defender.hp > damage) {
    const cAtk = defender.atk;
    let cDef = attacker.def + (atkTile ? atkTile.def : 0) + captainAura(attacker);
    if (defender.magic) cDef = Math.floor(cDef / 2);
    counter = {
      damage: Math.max(1, cAtk - cDef),
      hit: clamp(85 + (atkTile ? atkTile.hit : 0), 35, 100),
    };
  }
  return { damage, hit, crit, flank, counter, kills: damage >= defender.hp + defender.shield };
}

function applyDamage(target, amount, sourceName) {
  let remaining = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, remaining);
    target.shield -= absorbed;
    remaining -= absorbed;
  }
  target.hp -= remaining;
  target.flash = 1;
  addFloat(target.x, target.y, `-${amount}`, '#ffd166');
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    addFloat(target.x, target.y - 0.4, 'TUMBANG', '#ff6b6b');
    logLine(`${target.name} tumbang${sourceName ? ` oleh ${sourceName}` : ''}!`);
    const b = G.battle;
    if (target.side === 'enemy') {
      b.kills += 1;
      b.xpEarned += target.xpValue;
      b.goldEarned += target.goldValue;
    }
  }
  return remaining;
}

export function resolveAttack(attacker, defender, powerScale, noCounter) {
  const fc = forecast(attacker, defender);
  const damage = Math.max(1, Math.round(fc.damage * (powerScale || 1)));
  sfx.swing();
  if (rand() * 100 > fc.hit) {
    addFloat(defender.x, defender.y, 'MELESET', '#cfd8dc');
    logLine(`${attacker.name} menyerang ${defender.name} — meleset (${fc.hit}% kena).`);
    sfx.miss();
  } else {
    const crit = rand() * 100 < fc.crit;
    const finalDamage = crit ? Math.round(damage * 1.6) : damage;
    applyDamage(defender, finalDamage, attacker.name);
    logLine(`${attacker.name} → ${defender.name}: ${finalDamage} damage${crit ? ' KRITIS!' : ''}${fc.flank ? ' (flank)' : ''}.`);
    if (crit) sfx.crit(); else sfx.hit();
    if (attacker.healer) {
      const weakest = G.battle.units
        .filter((u) => u.alive && u.side === attacker.side && u.hp < u.maxHp)
        .sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp)[0];
      if (weakest) {
        weakest.hp = Math.min(weakest.maxHp, weakest.hp + 4);
        addFloat(weakest.x, weakest.y, '+4', '#8ce99a');
      }
    }
  }
  if (!noCounter && defender.alive && fc.counter) {
    if (rand() * 100 <= fc.counter.hit) {
      applyDamage(attacker, fc.counter.damage, defender.name);
      logLine(`${defender.name} membalas: ${fc.counter.damage} damage.`);
    } else {
      addFloat(attacker.x, attacker.y, 'MELESET', '#cfd8dc');
      logLine(`Balasan ${defender.name} meleset.`);
    }
  }
  checkBattleEnd();
}

// Skill definitions per hero class; returns true if the skill fired.
export function skillTiles(unit) {
  const b = G.battle;
  const tiles = [];
  const push = (x, y) => { if (tileAt(b, x, y)) tiles.push({ x, y }); };
  if (unit.cls === 'kapten' || unit.cls === 'perisai') {
    push(unit.x, unit.y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) push(unit.x + dx, unit.y + dy);
  } else if (unit.cls === 'pemanah') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = dist(unit, { x, y });
      if (d >= 2 && d <= 4) push(x, y);
    }
  } else if (unit.cls === 'penyihir') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = dist(unit, { x, y });
      if (d >= 1 && d <= 3) push(x, y);
    }
  } else if (unit.cls === 'tabib') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (dist(unit, { x, y }) <= 3) push(x, y);
    }
  } else if (unit.cls === 'penunggang') {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      push(unit.x + dx, unit.y + dy);
      push(unit.x + dx * 2, unit.y + dy * 2);
    }
  }
  return tiles;
}

export function useSkill(unit, tx, ty) {
  const b = G.battle;
  const target = unitAt(b, tx, ty);
  let fired = false;
  if (unit.cls === 'kapten') {
    const foes = b.units.filter((u) => u.alive && u.side === 'enemy' && dist(unit, u) === 1);
    for (const foe of foes) resolveAttack(unit, foe, 0.8, true);
    logLine(`${unit.name}: Tebasan Putar mengenai ${foes.length} musuh!`);
    fired = foes.length > 0;
  } else if (unit.cls === 'pemanah') {
    const foes = b.units.filter((u) => u.alive && u.side === 'enemy'
      && Math.abs(u.x - tx) <= 1 && Math.abs(u.y - ty) <= 1);
    for (const foe of foes) resolveAttack(unit, foe, 0.7, true);
    logLine(`${unit.name}: Hujan Panah di (${tx + 1},${ty + 1}) mengenai ${foes.length} musuh!`);
    fired = true;
  } else if (unit.cls === 'penyihir' && target && target.side === 'enemy') {
    resolveAttack(unit, target, 1.2, true);
    if (target.alive) { target.burn = 2; addFloat(target.x, target.y - 0.4, 'TERBAKAR', '#ff922b'); }
    sfx.fire();
    fired = true;
  } else if (unit.cls === 'tabib' && target && target.side === 'player') {
    target.hp = Math.min(target.maxHp, target.hp + 14);
    addFloat(target.x, target.y, '+14', '#8ce99a');
    logLine(`${unit.name} menyembuhkan ${target.name} +14 HP.`);
    sfx.heal();
    fired = true;
  } else if (unit.cls === 'perisai') {
    const allies = b.units.filter((u) => u.alive && u.side === 'player' && dist(unit, u) <= 1);
    for (const ally of allies) {
      ally.shield = Math.max(ally.shield, 8);
      addFloat(ally.x, ally.y, 'PERISAI', '#a5d8ff');
    }
    logLine(`${unit.name}: Dinding Baja melindungi ${allies.length} sekutu.`);
    fired = true;
  } else if (unit.cls === 'penunggang') {
    const dx = Math.sign(tx - unit.x);
    const dy = Math.sign(ty - unit.y);
    const foes = [unitAt(b, unit.x + dx, unit.y + dy), unitAt(b, unit.x + dx * 2, unit.y + dy * 2)]
      .filter((u) => u && u.side === 'enemy');
    for (const foe of foes) resolveAttack(unit, foe, 1.1, true);
    logLine(`${unit.name}: Tusukan Lurus mengenai ${foes.length} musuh!`);
    fired = foes.length > 0;
  }
  if (fired) unit.skillCd = 3;
  checkBattleEnd();
  return fired;
}

export function moveUnit(unit, x, y) {
  const b = G.battle;
  const entry = b.reachable.get(`${x},${y}`);
  unit.movedTiles = entry ? entry.steps : dist(unit, { x, y });
  unit.x = x;
  unit.y = y;
  unit.hasMoved = true;
  sfx.move();
  logLine(`${unit.name} bergerak ke ${tileAt(b, x, y).name}.`);
}

export function beginTurn() {
  const b = G.battle;
  if (!b || b.over) return;
  let unit = activeUnit();
  let guard = 0;
  while (!unit && guard++ < 40) {
    b.qi += 1;
    if (b.qi >= b.queue.length) {
      b.round += 1;
      G.totalTurns += 1;
      buildQueue();
      logLine(`— Ronde ${b.round} —`);
    }
    unit = activeUnit();
  }
  if (!unit) return;
  unit.hasMoved = false;
  unit.hasActed = false;
  unit.movedTiles = 0;
  if (unit.skillCd > 0) unit.skillCd -= 1;
  const tile = tileAt(b, unit.x, unit.y);
  if (tile && tile.heal && unit.hp < unit.maxHp) {
    unit.hp = Math.min(unit.maxHp, unit.hp + tile.heal);
    addFloat(unit.x, unit.y, `+${tile.heal}`, '#8ce99a');
  }
  if (unit.burn > 0) {
    unit.burn -= 1;
    applyDamage(unit, 4, 'api');
    logLine(`${unit.name} terbakar: 4 damage.`);
    if (checkBattleEnd()) return;
    if (!unit.alive) { advanceQueue(); return; }
  }
  b.mode = unit.side === 'player' ? 'move' : 'enemy';
  b.reachable = computeReachable(unit);
  b.targets = attackTargets(unit);
  b.skillTiles = [];
  b.forecast = null;
  if (unit.side === 'player') sfx.turn();
}

export function advanceQueue() {
  const b = G.battle;
  if (!b || b.over) return;
  b.qi += 1;
  if (b.qi >= b.queue.length) {
    b.round += 1;
    G.totalTurns += 1;
    buildQueue();
    logLine(`— Ronde ${b.round} —`);
  }
  beginTurn();
}

export function endPlayerTurn() {
  const unit = activeUnit();
  if (unit) unit.hasActed = true;
  advanceQueue();
}

// --- Enemy AI: healers patch allies, others hunt the weakest reachable hero.
export function enemyTakeTurn(unit) {
  const b = G.battle;
  const heroes = b.units.filter((u) => u.alive && u.side === 'player');
  if (!heroes.length) return;
  if (unit.healer) {
    const wounded = b.units.filter((u) => u.alive && u.side === 'enemy'
      && u.hp < u.maxHp * 0.75 && dist(unit, u) <= 3)
      .sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp)[0];
    if (wounded) {
      wounded.hp = Math.min(wounded.maxHp, wounded.hp + 10);
      addFloat(wounded.x, wounded.y, '+10', '#8ce99a');
      logLine(`${unit.name} menyembuhkan ${wounded.name} +10 HP.`);
      sfx.heal();
      return;
    }
  }
  const reachable = computeReachable(unit);
  let bestPlan = null;
  for (const tile of reachable.values()) {
    const targets = attackTargets(unit, tile.x, tile.y);
    for (const target of targets) {
      const ghost = { ...unit, x: tile.x, y: tile.y, movedTiles: tile.steps };
      const fc = forecast(ghost, target);
      let score = fc.damage * (fc.hit / 100) + (fc.kills ? 40 : 0)
        - (fc.counter ? fc.counter.damage * 0.5 : 0)
        + (1 - target.hp / target.maxHp) * 8;
      const terrain = tileAt(b, tile.x, tile.y);
      if (terrain) score += terrain.def * 1.5;
      if (!bestPlan || score > bestPlan.score) {
        bestPlan = { score, x: tile.x, y: tile.y, target, steps: tile.steps };
      }
    }
  }
  if (bestPlan) {
    unit.x = bestPlan.x;
    unit.y = bestPlan.y;
    unit.movedTiles = bestPlan.steps;
    resolveAttack(unit, bestPlan.target, 1, false);
    return;
  }
  // No attack in reach: advance toward the nearest hero, prefer cover.
  const nearest = heroes.sort((a, c) => dist(unit, a) - dist(unit, c))[0];
  let bestTile = { x: unit.x, y: unit.y };
  let bestScore = -Infinity;
  for (const tile of reachable.values()) {
    const terrain = tileAt(b, tile.x, tile.y);
    const score = -dist(tile, nearest) * 3 + (terrain ? terrain.def * 2 : 0)
      - (terrain && terrain.high && unit.range[1] > 1 ? -2 : 0);
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  unit.x = bestTile.x;
  unit.y = bestTile.y;
  unit.movedTiles = bestTile.steps || 0;
  logLine(`${unit.name} mendekat.`);
  sfx.move();
}

export function checkBattleEnd() {
  const b = G.battle;
  if (!b || b.over) return b ? b.over : false;
  const foesAlive = b.units.some((u) => u.alive && u.side === 'enemy');
  const heroesAlive = b.units.some((u) => u.alive && u.side === 'player');
  if (foesAlive && heroesAlive) return false;
  b.over = true;
  b.won = heroesAlive && !foesAlive;
  finishBattle();
  return true;
}

function finishBattle() {
  const b = G.battle;
  const events = [];
  let goldGain = 0;
  if (b.won) {
    goldGain = b.node.reward + b.goldEarned;
    G.gold += goldGain;
    G.kills += b.kills;
    if (!G.cleared.includes(b.node.id)) G.cleared.push(b.node.id);
    G.chosen[b.node.stage] = b.node.id;
    const share = Math.round(b.xpEarned / Math.max(1, G.squad.filter((h) => h.alive).length)) + 30;
    for (const unit of b.units.filter((u) => u.side === 'player')) {
      const hero = G.squad.find((h) => h.id === unit.heroId);
      if (!hero) continue;
      // the squad patches up on the march: recover 35% after a win
      hero.hp = unit.alive
        ? Math.min(hero.maxHp, unit.hp + Math.round(hero.maxHp * 0.35))
        : Math.max(1, Math.round(hero.maxHp * 0.4));
      hero.injured = !unit.alive;
      if (unit.alive) events.push(...grantXp(hero, share));
    }
    sfx.win();
  } else {
    for (const unit of b.units.filter((u) => u.side === 'player')) {
      const hero = G.squad.find((h) => h.id === unit.heroId);
      if (hero) {
        hero.hp = Math.max(1, Math.round(hero.maxHp * 0.3));
        hero.injured = true;
      }
    }
    sfx.lose();
  }
  G.result = {
    won: b.won, node: b.node, goldGain, kills: b.kills,
    rounds: b.round, events,
    survivors: b.units.filter((u) => u.side === 'player' && u.alive).length,
    squadSize: b.units.filter((u) => u.side === 'player').length,
  };
  setTimeout(() => { G.screen = 'result'; }, 900);
}
