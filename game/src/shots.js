// Deterministic staged scenes for screenshots (?shot=1..4).
// Each scene is the real game state, arranged mid-action.
import { NODES } from './config.js';
import { G, newCampaign, makeHero, heroStats } from './state.js';
import { startBattle, activeUnit, computeReachable, attackTargets, skillTiles, logLine } from './battle.js';
import { setSeed } from './random.js';

function levelSquad(levels, gold) {
  newCampaign();
  G.squad.forEach((hero, i) => {
    hero.level = levels[i] || 3;
    hero.weapon = i % 3;
    hero.armor = (i + 1) % 3;
    hero.xp = 40 + i * 9;
    const stats = heroStats(hero);
    hero.maxHp = stats.maxHp;
    hero.hp = stats.maxHp - (i === 1 ? 6 : 0);
  });
  G.gold = gold;
  G.potions = 3;
}

function stageBattle(nodeId, arrange) {
  const node = NODES.find((n) => n.id === nodeId);
  startBattle(node);
  const b = G.battle;
  arrange(b);
  b.round = 3;
  // put the captain first in the initiative queue for a readable strip
  const captain = b.units.find((u) => u.cls === 'kapten');
  b.queue = [captain.id, ...b.queue.filter((id) => id !== captain.id)];
  b.qi = 0;
  const active = activeUnit();
  active.hasMoved = false;
  b.mode = 'move';
  b.reachable = computeReachable(active);
  b.targets = attackTargets(active);
  const foe = b.targets[0] || b.units.find((u) => u.side === 'enemy');
  if (foe) b.hoverTile = { x: foe.x, y: foe.y };
  return b;
}

export function setupShot(n) {
  setSeed(777000 + n);
  if (n === 1) {
    // Cover: mid-battle on the river bridge, move range + forecast visible.
    levelSquad([4, 4, 3, 4, 3], 640);
    G.stage = 1;
    G.cleared = ['gerbang'];
    const b = stageBattle('sungai', (battle) => {
      const place = (cls, x, y, hp) => {
        const u = battle.units.find((unit) => unit.cls === cls);
        if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; }
      };
      place('kapten', 5, 3);
      place('pemanah', 3, 2);
      place('tabib', 4, 5);
      place('penyihir', 4, 3);
      place('penunggang', 5, 4);
      place('perampok', 6, 3, 14);
      place('brute', 7, 4, 31);
      place('pemanahLiar', 8, 2);
      logLine('Raka menyerang Perampok: 9 damage (flank).');
      logLine('Sinta di bukit: jarak tembak +1.');
      logLine('— Ronde 3 — giliran Raka.');
    });
    b.hoverTile = { x: 6, y: 3 };
  } else if (n === 2) {
    // Campaign map with a branch choice open.
    levelSquad([4, 4, 3, 4, 3], 640);
    G.stage = 2;
    G.cleared = ['gerbang', 'sungai'];
    G.screen = 'campaign';
  } else if (n === 3) {
    // Camp: upgrade screen with a full six-hero squad.
    levelSquad([5, 5, 4, 5, 4], 820);
    const shield = makeHero('perisai');
    shield.level = 4;
    shield.weapon = 1;
    shield.armor = 2;
    const stats = heroStats(shield);
    shield.maxHp = stats.maxHp;
    shield.hp = stats.maxHp;
    G.squad.push(shield);
    G.stage = 3;
    G.cleared = ['gerbang', 'sungai', 'pasar'];
    G.screen = 'camp';
    G.campTab = 'upgrade';
    G.campUnit = 0;
    G.message = 'Senjata Raka ditempa: +2 ATK.';
  } else {
    // Finale: boss battle, skill targeting overlay up.
    levelSquad([7, 7, 6, 7, 6], 1240);
    const shield = makeHero('perisai');
    shield.level = 6;
    shield.weapon = 2;
    shield.armor = 3;
    const stats = heroStats(shield);
    shield.maxHp = stats.maxHp;
    shield.hp = stats.maxHp - 9;
    G.squad.push(shield);
    G.stage = 5;
    G.cleared = ['gerbang', 'sungai', 'pasar', 'bukit', 'pelabuhan'];
    const b = stageBattle('panglima', (battle) => {
      const place = (cls, x, y, hp) => {
        const u = battle.units.find((unit) => unit.cls === cls);
        if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; }
      };
      place('kapten', 4, 4);
      place('pemanah', 3, 5);
      place('tabib', 5, 5);
      place('penyihir', 4, 5);
      place('penunggang', 6, 4);
      place('perisai', 5, 3, 30);
      place('panglima', 5, 1, 39);
      place('brute', 6, 3, 22);
      place('dukun', 7, 2);
      logLine('Bara membakar Brute: terbakar 2 ronde.');
      logLine('Panglima Rawa: "Barisan senja akan padam!"');
      logLine('— Ronde 3 — giliran Raka.');
    });
    const active = activeUnit();
    b.mode = 'skill';
    b.skillTiles = skillTiles(active);
    b.hoverTile = { x: 5, y: 3 };
  }
}
