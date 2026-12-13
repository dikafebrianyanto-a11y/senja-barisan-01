// Screen actions and battle click handling. Buttons drawn by render.js
// dispatch here by string action; board clicks resolve tiles directly.
import { BOARD_X, BOARD_Y, TILE, COLS, ROWS, NODES, RECRUITS } from './config.js';
import { G, newCampaign, makeHero, heroStats, grantXp } from './state.js';
import {
  startBattle, activeUnit, unitAt, moveUnit, resolveAttack, useSkill,
  skillTiles, attackTargets, endPlayerTurn, enemyTakeTurn, advanceQueue,
  logLine,
} from './battle.js';
import { sfx, toggleMute } from './audio.js';

let enemyTimer = null;

// After any player action, run enemy turns one at a time until a hero acts.
export function pumpTurns() {
  const b = G.battle;
  if (!b || b.over || G.screen !== 'battle') return;
  const unit = activeUnit();
  if (!unit) return;
  if (unit.side === 'player') {
    b.mode = 'move';
    return;
  }
  b.mode = 'enemy';
  clearTimeout(enemyTimer);
  enemyTimer = setTimeout(() => {
    if (!G.battle || G.battle.over) return;
    const current = activeUnit();
    if (current && current.side === 'enemy' && current.alive) {
      enemyTakeTurn(current);
    }
    if (G.battle && !G.battle.over) {
      advanceQueue();
      pumpTurns();
    }
  }, 620);
}

export function tileFromMouse(mx, my) {
  const x = Math.floor((mx - BOARD_X) / TILE);
  const y = Math.floor((my - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function boardClick(mx, my) {
  const b = G.battle;
  if (!b || b.over) return;
  const tile = tileFromMouse(mx, my);
  if (!tile) return;
  const unit = activeUnit();
  if (!unit || unit.side !== 'player') return;
  const clicked = unitAt(b, tile.x, tile.y);

  if (b.mode === 'skill') {
    if (useSkill(unit, tile.x, tile.y)) {
      sfx.swing();
      if (!b.over) { endPlayerTurn(); pumpTurns(); }
    } else {
      logLine('Skill tidak mengenai siapa pun di sana.');
      b.mode = 'move';
    }
    return;
  }

  if (clicked && clicked.side === 'enemy' && b.targets.includes(clicked)) {
    resolveAttack(unit, clicked, 1, false);
    if (!b.over) { endPlayerTurn(); pumpTurns(); }
    return;
  }

  if (!unit.hasMoved && b.reachable.has(`${tile.x},${tile.y}`)
      && !(tile.x === unit.x && tile.y === unit.y)) {
    moveUnit(unit, tile.x, tile.y);
    b.targets = attackTargets(unit);
    b.reachable = new Map([[`${unit.x},${unit.y}`, { x: unit.x, y: unit.y, cost: 0, steps: 0 }]]);
    if (b.targets.length === 0) {
      logLine(`${unit.name} tidak punya target — akhiri giliran atau pakai skill.`);
    }
    return;
  }

  if (clicked && clicked.side === 'player' && clicked.id !== unit.id) {
    logLine(`Giliran ${unit.name} (urutan kecepatan). ${clicked.name} menunggu.`);
  }
}

export function handleAction(action) {
  sfx.click();
  const b = G.battle;
  if (action === 'mute') { toggleMute(); return; }
  if (action === 'start') { newCampaign(); return; }
  if (action === 'campaign') { G.screen = 'campaign'; G.message = ''; return; }
  if (action === 'camp') { G.screen = 'camp'; G.message = ''; return; }
  if (action === 'grade') { G.screen = 'grade'; return; }
  if (action.startsWith('battle:')) {
    const node = NODES.find((n) => n.id === action.slice(7));
    if (node) {
      startBattle(node);
      pumpTurns();
    }
    return;
  }
  if (action.startsWith('tab:')) { G.campTab = action.slice(4); return; }
  if (action.startsWith('unit:')) { G.campUnit = Number(action.slice(5)); return; }
  if (action.startsWith('recruit:')) {
    const recruit = RECRUITS[Number(action.slice(8))];
    if (recruit && G.gold >= recruit.cost && G.squad.length < 6) {
      G.gold -= recruit.cost;
      const hero = makeHero(recruit.cls);
      const avg = Math.round(G.squad.reduce((s, h) => s + h.level, 0) / G.squad.length);
      hero.level = Math.max(1, avg);
      const stats = heroStats(hero);
      hero.maxHp = stats.maxHp;
      hero.hp = stats.maxHp;
      G.squad.push(hero);
      G.message = `${hero.name} bergabung dengan barisan!`;
      sfx.levelup();
    }
    return;
  }
  if (action === 'upgrade-weapon' || action === 'upgrade-armor') {
    const hero = G.squad[Math.min(G.campUnit, G.squad.length - 1)];
    if (action === 'upgrade-weapon' && hero.weapon < 3) {
      const cost = 90 + hero.weapon * 110;
      if (G.gold >= cost) {
        G.gold -= cost;
        hero.weapon += 1;
        G.message = `Senjata ${hero.name} ditempa: +2 ATK.`;
        sfx.coin();
      }
    }
    if (action === 'upgrade-armor' && hero.armor < 3) {
      const cost = 80 + hero.armor * 100;
      if (G.gold >= cost) {
        G.gold -= cost;
        hero.armor += 1;
        G.message = `Perisai ${hero.name} ditempa: +2 DEF.`;
        sfx.coin();
      }
    }
    return;
  }
  if (action === 'train') {
    const hero = G.squad[Math.min(G.campUnit, G.squad.length - 1)];
    if (G.gold >= 70) {
      G.gold -= 70;
      const events = grantXp(hero, 40);
      G.message = events[0] || `${hero.name} berlatih keras: +40 XP.`;
      if (events.length) sfx.levelup();
    }
    return;
  }
  if (action === 'buy-potion') {
    if (G.gold >= 45) {
      G.gold -= 45;
      G.potions += 1;
      G.message = 'Ramuan ditambahkan ke bekal.';
      sfx.coin();
    }
    return;
  }
  if (action === 'rest') {
    if (G.gold >= 60) {
      G.gold -= 60;
      for (const hero of G.squad) {
        hero.hp = heroStats(hero).maxHp;
        hero.injured = false;
      }
      G.message = 'Skuad beristirahat. Semua HP pulih.';
      sfx.heal();
    }
    return;
  }
  if (!b || b.over) return;
  const unit = activeUnit();
  if (!unit || unit.side !== 'player') return;
  if (action === 'mode-attack') { b.mode = 'move'; return; }
  if (action === 'mode-skill') {
    b.mode = b.mode === 'skill' ? 'move' : 'skill';
    b.skillTiles = skillTiles(unit);
    return;
  }
  if (action === 'potion') {
    if (G.potions > 0 && unit.hp < unit.maxHp) {
      G.potions -= 1;
      unit.hp = Math.min(unit.maxHp, unit.hp + 12);
      logLine(`${unit.name} minum ramuan: +12 HP.`);
      sfx.heal();
      endPlayerTurn();
      pumpTurns();
    }
    return;
  }
  if (action === 'end-turn') {
    logLine(`${unit.name} menunggu.`);
    endPlayerTurn();
    pumpTurns();
  }
}
