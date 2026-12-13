// Campaign state: the persistent squad, gold, potions and progress.
// Battle units are spawned from this roster and results are written back.
import { CLASSES, ENEMY_TYPES, HERO_NAMES, NODES } from './config.js';

let nextId = 1;

export const G = {
  screen: 'title', // title | campaign | camp | battle | result | grade
  gold: 220,
  potions: 2,
  stage: 0,
  cleared: [],
  chosen: {},
  squad: [],
  battle: null,
  result: null,
  campTab: 'upgrade',
  campUnit: 0,
  hover: null,
  mouse: { x: 0, y: 0 },
  buttons: [],
  floats: [],
  message: '',
  totalTurns: 0,
  kills: 0,
  startedAt: Date.now(),
};

export function makeHero(cls) {
  const base = CLASSES[cls];
  return {
    id: nextId++, cls, name: HERO_NAMES[cls] || base.name,
    level: 1, xp: 0, weapon: 0, armor: 0,
    hp: base.hp, maxHp: base.hp, alive: true, injured: false,
  };
}

export function newCampaign() {
  nextId = 1;
  G.gold = 220;
  G.potions = 2;
  G.stage = 0;
  G.cleared = [];
  G.chosen = {};
  G.squad = ['kapten', 'pemanah', 'tabib', 'penyihir', 'penunggang'].map(makeHero);
  G.battle = null;
  G.result = null;
  G.totalTurns = 0;
  G.kills = 0;
  G.campUnit = 0;
  G.screen = 'campaign';
}

// Derived combat stats for a roster hero (level + gear included).
export function heroStats(hero) {
  const base = CLASSES[hero.cls];
  const lv = hero.level - 1;
  return {
    maxHp: base.hp + lv * 4,
    atk: base.atk + lv * 2 + hero.weapon * 2,
    def: base.def + Math.floor(lv / 2) + hero.armor * 2,
    spd: base.spd + Math.floor(lv / 3),
    move: base.move,
    range: base.range,
  };
}

export function xpForLevel(level) {
  return 80 + (level - 1) * 45;
}

// Returns list of level-up events for the result screen.
export function grantXp(hero, amount) {
  const events = [];
  if (!hero.alive) return events;
  hero.xp += amount;
  while (hero.xp >= xpForLevel(hero.level)) {
    hero.xp -= xpForLevel(hero.level);
    hero.level += 1;
    const stats = heroStats(hero);
    hero.maxHp = stats.maxHp;
    hero.hp = Math.min(hero.maxHp, hero.hp + 8);
    events.push(`${hero.name} naik ke level ${hero.level}!`);
  }
  return events;
}

export function stageNodes(stage) {
  return NODES.filter((n) => n.stage === stage);
}

export function currentChoices() {
  return stageNodes(G.stage);
}

export function campaignGrade() {
  const cleared = G.cleared.length;
  const alive = G.squad.filter((h) => h.alive).length;
  const avgLevel = G.squad.reduce((s, h) => s + h.level, 0) / Math.max(1, G.squad.length);
  let score = cleared * 130 + alive * 45 + avgLevel * 28 + G.kills * 6
    + Math.min(120, G.gold / 6) - Math.max(0, G.totalTurns - 60);
  if (cleared < 6) score = Math.min(score, 420);
  const grade = score >= 1250 ? 'S' : score >= 1050 ? 'A' : score >= 850 ? 'B'
    : score >= 620 ? 'C' : 'D';
  return { grade, score: Math.round(score), cleared, alive, avgLevel };
}

export function spawnPlayerUnit(hero, x, y) {
  const base = CLASSES[hero.cls];
  const stats = heroStats(hero);
  return {
    id: nextId++, heroId: hero.id, side: 'player', cls: hero.cls,
    name: hero.name, title: base.name, x, y,
    hp: Math.min(hero.hp, stats.maxHp), maxHp: stats.maxHp,
    atk: stats.atk, def: stats.def, spd: stats.spd, move: stats.move,
    range: stats.range, level: hero.level, glyph: base.glyph,
    color: base.color, cloak: base.cloak, skill: base.skill,
    skillCd: 0, shield: 0, burn: 0, movedTiles: 0, hasMoved: false,
    hasActed: false, alive: true, flash: 0, magic: hero.cls === 'penyihir',
    healer: hero.cls === 'tabib', xpValue: 0, goldValue: 0,
  };
}

export function spawnEnemyUnit(type, x, y, levelBonus) {
  const base = ENEMY_TYPES[type];
  const lv = levelBonus || 0;
  return {
    id: nextId++, heroId: null, side: 'enemy', cls: type,
    name: base.name, title: base.name, x, y,
    hp: base.hp + lv * 4, maxHp: base.hp + lv * 4,
    atk: base.atk + lv, def: base.def + Math.floor(lv / 2),
    spd: base.spd, move: base.move, range: base.range,
    level: lv + 1, glyph: base.glyph, color: base.color,
    cloak: '#2e2a33', skill: null, skillCd: 0, shield: 0, burn: 0,
    movedTiles: 0, hasMoved: false, hasActed: false, alive: true,
    flash: 0, magic: !!base.magic, healer: !!base.healer, boss: !!base.boss,
    xpValue: base.xp + lv * 8, goldValue: base.gold + lv * 6,
  };
}
