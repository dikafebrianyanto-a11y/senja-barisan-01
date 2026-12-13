// Canvas rendering for every screen. Buttons are registered while drawing
// and consumed by the click handler in main.js.
import {
  COLS, ROWS, TILE, BOARD_X, BOARD_Y, TERRAIN, CLASSES, NODES,
  RECRUITS, WEAPON_TIERS, ARMOR_TIERS, TIPS,
} from './config.js';
import { G, heroStats, xpForLevel, campaignGrade } from './state.js';
import { activeUnit, tileAt, unitAt, forecast, dist } from './battle.js';
import { isMuted } from './audio.js';

export const W = 1280;
export const H = 720;

const INK = '#f5eedd';
const DIM = '#cbbfa5';
const PANEL = 'rgba(32,26,38,0.92)';
const GOLD = '#e8b64c';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h, fill) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill || PANEL;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align, bold) {
  ctx.font = `${bold ? '700 ' : ''}${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = color || INK;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function button(ctx, x, y, w, h, label, action, opts) {
  const o = opts || {};
  const hovered = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  rr(ctx, x, y, w, h, 9);
  ctx.fillStyle = o.disabled ? 'rgba(90,84,96,0.55)'
    : o.primary ? (hovered ? '#f2c96a' : GOLD)
    : hovered ? 'rgba(232,182,76,0.30)' : 'rgba(64,54,78,0.92)';
  ctx.fill();
  ctx.strokeStyle = o.primary ? '#8a6420' : 'rgba(232,182,76,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, o.size || 16,
    o.disabled ? '#9a93a5' : o.primary ? '#33240a' : INK, 'center', true);
  if (!o.disabled) G.buttons.push({ x, y, w, h, action });
}

function backdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2b2138');
  grad.addColorStop(0.55, '#4a2c3d');
  grad.addColorStop(1, '#7a4030');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // setting sun + hills silhouette
  ctx.fillStyle = '#f2a65a';
  ctx.beginPath();
  ctx.arc(1080, 150, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(242,166,90,0.25)';
  ctx.beginPath();
  ctx.arc(1080, 150, 104, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241b30';
  ctx.beginPath();
  ctx.moveTo(0, 720);
  ctx.lineTo(0, 610);
  ctx.quadraticCurveTo(300, 540, 620, 615);
  ctx.quadraticCurveTo(950, 680, 1280, 590);
  ctx.lineTo(1280, 720);
  ctx.closePath();
  ctx.fill();
}

function topBar(ctx, title) {
  ctx.fillStyle = 'rgba(24,19,32,0.95)';
  ctx.fillRect(0, 0, W, 52);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 52, W, 2);
  text(ctx, 'SENJA BARISAN', 24, 27, 21, GOLD, 'left', true);
  text(ctx, title, 300, 27, 17, INK, 'left');
  text(ctx, `Koin ${G.gold}`, 1010, 27, 17, GOLD, 'right', true);
  text(ctx, `Ramuan ${G.potions}`, 1120, 27, 17, '#8ce99a', 'right', true);
  button(ctx, 1150, 10, 108, 32, isMuted() ? 'Suara: mati' : 'Suara: hidup', 'mute', { size: 13 });
}

// Distinct silhouettes per class so units read at a glance.
export function drawUnitFigure(ctx, unit, cx, cy, scale) {
  const s = scale || 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 24, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const cls = unit.cls;
  if (cls === 'serigala') {
    ctx.fillStyle = unit.color;
    rr(ctx, -19, 2, 34, 13, 6); ctx.fill();
    ctx.beginPath(); ctx.arc(18, 4, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(13, -3); ctx.lineTo(16, -11); ctx.lineTo(20, -3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = unit.color; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-18, 6); ctx.lineTo(-27, -2); ctx.stroke();
    ctx.fillRect(-14, 13, 5, 11); ctx.fillRect(8, 13, 5, 11);
    ctx.restore();
    return;
  }
  if (cls === 'penunggang') {
    ctx.fillStyle = '#7a5230';
    rr(ctx, -22, 6, 38, 14, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(19, 4, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-17, 18, 5, 12); ctx.fillRect(10, 18, 5, 12);
    ctx.strokeStyle = '#5d3d22'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-21, 9); ctx.lineTo(-29, 20); ctx.stroke();
  }
  const baseY = cls === 'penunggang' ? 8 : 24;
  const big = cls === 'brute' || cls === 'panglima' || cls === 'perisai';
  const bodyW = big ? 30 : 22;
  // cloak
  ctx.fillStyle = unit.cloak;
  ctx.beginPath();
  ctx.moveTo(-bodyW / 2, baseY);
  ctx.lineTo(-bodyW / 2 + 3, baseY - 30);
  ctx.lineTo(bodyW / 2 - 3, baseY - 30);
  ctx.lineTo(bodyW / 2, baseY);
  ctx.closePath();
  ctx.fill();
  // torso
  ctx.fillStyle = unit.color;
  rr(ctx, -bodyW / 2 + 3, baseY - 30, bodyW - 6, 22, 5);
  ctx.fill();
  // head
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(0, baseY - 37, 8, 0, Math.PI * 2);
  ctx.fill();
  // class headgear / weapons
  ctx.strokeStyle = '#d9d9d9';
  ctx.lineWidth = 3;
  if (cls === 'kapten' || cls === 'panglima') {
    ctx.fillStyle = cls === 'kapten' ? '#c0392b' : '#1c1626';
    ctx.beginPath();
    ctx.moveTo(-2, baseY - 44); ctx.quadraticCurveTo(8, baseY - 58, 16, baseY - 46);
    ctx.quadraticCurveTo(6, baseY - 42, -2, baseY - 40);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(13, baseY - 12); ctx.lineTo(24, baseY - 34); ctx.stroke();
  } else if (cls === 'pemanah' || cls === 'pemanahLiar') {
    ctx.fillStyle = unit.cloak;
    ctx.beginPath(); ctx.arc(0, baseY - 38, 10, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6420';
    ctx.beginPath(); ctx.arc(17, baseY - 20, 13, -1.2, 1.2); ctx.stroke();
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(17 + 13 * Math.cos(-1.2), baseY - 20 + 13 * Math.sin(-1.2));
    ctx.lineTo(17 + 13 * Math.cos(1.2), baseY - 20 + 13 * Math.sin(1.2));
    ctx.stroke();
  } else if (cls === 'tabib' || cls === 'tabibMusuh') {
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(-2, baseY - 27, 4, 12);
    ctx.fillRect(-6, baseY - 23, 12, 4);
    ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, baseY); ctx.lineTo(14, baseY - 40); ctx.stroke();
    ctx.fillStyle = '#8ce99a';
    ctx.beginPath(); ctx.arc(14, baseY - 43, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (cls === 'penyihir' || cls === 'dukun') {
    ctx.fillStyle = unit.cloak;
    ctx.beginPath();
    ctx.moveTo(-11, baseY - 42); ctx.lineTo(3, baseY - 66); ctx.lineTo(11, baseY - 42);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-13, baseY - 44, 26, 4);
    ctx.fillStyle = '#ff922b';
    ctx.beginPath(); ctx.arc(16, baseY - 30, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(16, baseY - 30, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (cls === 'penunggang') {
    ctx.strokeStyle = '#d9d9d9'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, baseY - 16); ctx.lineTo(30, baseY - 38); ctx.stroke();
    ctx.fillStyle = unit.color;
    ctx.beginPath(); ctx.arc(0, baseY - 42, 8, Math.PI, Math.PI * 2); ctx.fill();
  } else if (cls === 'perisai') {
    ctx.fillStyle = '#6e7b8a';
    rr(ctx, 6, baseY - 34, 17, 30, 6); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
    rr(ctx, 6, baseY - 34, 17, 30, 6); ctx.stroke();
    ctx.fillStyle = '#5a6673';
    ctx.beginPath(); ctx.arc(0, baseY - 40, 9, Math.PI, Math.PI * 2); ctx.fill();
  } else {
    // perampok / brute: axe
    ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(13, baseY - 4); ctx.lineTo(21, baseY - 32); ctx.stroke();
    ctx.fillStyle = '#c7ccd4';
    ctx.beginPath();
    ctx.moveTo(21, baseY - 38); ctx.lineTo(32, baseY - 30); ctx.lineTo(21, baseY - 22);
    ctx.closePath(); ctx.fill();
    if (cls === 'brute') {
      ctx.fillStyle = '#3a2a22';
      ctx.fillRect(-9, baseY - 46, 18, 6);
    }
  }
  ctx.restore();
}

function drawTile(ctx, ch, x, y) {
  const t = TERRAIN[ch];
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  ctx.fillStyle = (x + y) % 2 ? t.color : t.dark;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(20,16,26,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  ctx.save();
  ctx.translate(px, py);
  if (ch === 'F') {
    for (const [tx, ty, s] of [[20, 44, 1], [46, 38, 1.25], [34, 56, 0.8]]) {
      ctx.fillStyle = '#5d3d22';
      ctx.fillRect(tx - 2, ty, 4, 10);
      ctx.fillStyle = '#2f5527';
      ctx.beginPath();
      ctx.moveTo(tx - 13 * s, ty + 2); ctx.lineTo(tx, ty - 24 * s); ctx.lineTo(tx + 13 * s, ty + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a6b31';
      ctx.beginPath();
      ctx.moveTo(tx - 9 * s, ty - 8 * s); ctx.lineTo(tx, ty - 28 * s); ctx.lineTo(tx + 9 * s, ty - 8 * s);
      ctx.closePath(); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.fillStyle = '#7d6a42';
    ctx.beginPath();
    ctx.moveTo(8, 58); ctx.lineTo(36, 18); ctx.lineTo(64, 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath();
    ctx.moveTo(28, 30); ctx.lineTo(36, 18); ctx.lineTo(44, 30); ctx.lineTo(36, 36);
    ctx.closePath(); ctx.fill();
  } else if (ch === 'W') {
    ctx.strokeStyle = 'rgba(220,240,255,0.65)';
    ctx.lineWidth = 2.4;
    for (const wy of [20, 38, 56]) {
      ctx.beginPath();
      for (let wx = 6; wx <= 66; wx += 6) {
        const yy = wy + Math.sin((wx + wy) / 7) * 2.6;
        if (wx === 6) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
  } else if (ch === 'T') {
    ctx.fillStyle = '#6e675c';
    ctx.fillRect(10, 26, 52, 34);
    for (let i = 0; i < 4; i++) ctx.fillRect(10 + i * 14, 16, 9, 12);
    ctx.fillStyle = '#4a443c';
    ctx.fillRect(30, 40, 12, 20);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(36, 16); ctx.lineTo(36, 4); ctx.lineTo(48, 8); ctx.lineTo(36, 12);
    ctx.closePath(); ctx.fill();
  } else if (ch === 'R') {
    ctx.fillStyle = 'rgba(120,95,60,0.5)';
    for (const [dx, dy] of [[16, 20], [40, 34], [24, 54], [54, 14]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.strokeStyle = 'rgba(40,70,30,0.45)';
    ctx.lineWidth = 1.6;
    for (const [gx, gy] of [[16, 52], [48, 22], [58, 58]]) {
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8);
      ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 9);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBattle(ctx) {
  const b = G.battle;
  backdrop(ctx);
  topBar(ctx, `${b.node.name} — Ronde ${b.round}`);
  const active = activeUnit();

  // initiative strip: who acts next, in order
  panel(ctx, 36, 60, 720, 48);
  text(ctx, 'URUTAN', 48, 84, 12, DIM, 'left', true);
  const order = b.queue.slice(b.qi).concat(b.queue.slice(0, b.qi));
  order.slice(0, 10).forEach((id, i) => {
    const u = b.units.find((x) => x.id === id);
    if (!u || !u.alive) return;
    const cx = 128 + i * 52;
    ctx.beginPath();
    ctx.arc(cx, 84, i === 0 ? 21 : 17, 0, Math.PI * 2);
    ctx.fillStyle = u.side === 'player' ? 'rgba(79,134,198,0.85)' : 'rgba(160,60,50,0.85)';
    ctx.fill();
    if (i === 0) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
    }
    text(ctx, u.glyph, cx, 85, i === 0 ? 17 : 14, '#fff', 'center', true);
    text(ctx, `${u.hp}`, cx, 84 + 27, 10, DIM, 'center');
  });
  const foesLeft = b.units.filter((u) => u.alive && u.side === 'enemy').length;
  text(ctx, `Musuh tersisa: ${foesLeft}`, 744, 84, 15, '#ffb3a7', 'right', true);

  // board
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTile(ctx, b.map[y][x], x, y);
  }
  // move range overlay
  if (active && active.side === 'player' && !b.over) {
    if (b.mode === 'move' || b.mode === 'attack') {
      for (const tile of b.reachable.values()) {
        ctx.fillStyle = 'rgba(88,164,255,0.34)';
        ctx.fillRect(BOARD_X + tile.x * TILE + 2, BOARD_Y + tile.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    if (b.mode === 'skill') {
      for (const tile of b.skillTiles) {
        ctx.fillStyle = 'rgba(255,146,43,0.38)';
        ctx.fillRect(BOARD_X + tile.x * TILE + 2, BOARD_Y + tile.y * TILE + 2, TILE - 4, TILE - 4);
      }
      if (b.hoverTile && active.cls === 'pemanah') {
        ctx.fillStyle = 'rgba(255,80,60,0.4)';
        ctx.fillRect(BOARD_X + (b.hoverTile.x - 1) * TILE, BOARD_Y + (b.hoverTile.y - 1) * TILE, TILE * 3, TILE * 3);
      }
    }
    // attackable enemies get red rings + range tint
    for (const target of b.targets) {
      ctx.fillStyle = 'rgba(255,70,60,0.30)';
      ctx.fillRect(BOARD_X + target.x * TILE + 2, BOARD_Y + target.y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  if (b.hoverTile) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(BOARD_X + b.hoverTile.x * TILE + 1.5, BOARD_Y + b.hoverTile.y * TILE + 1.5, TILE - 3, TILE - 3);
  }

  // units
  const sorted = b.units.filter((u) => u.alive).sort((a, c) => a.y - c.y);
  for (const unit of sorted) {
    const cx = BOARD_X + unit.x * TILE + TILE / 2;
    const cy = BOARD_Y + unit.y * TILE + TILE / 2 + 4;
    if (active && unit.id === active.id) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 26, 26, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      text(ctx, '▼', cx, cy - 52, 16, GOLD, 'center', true);
    }
    drawUnitFigure(ctx, unit, cx, cy, 1);
    if (unit.flash > 0) {
      ctx.fillStyle = `rgba(255,80,60,${unit.flash * 0.45})`;
      ctx.beginPath(); ctx.arc(cx, cy - 8, 26, 0, Math.PI * 2); ctx.fill();
      unit.flash = Math.max(0, unit.flash - 0.06);
    }
    // hp bar
    const bw = 46;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(cx - bw / 2, cy + 28, bw, 7);
    ctx.fillStyle = unit.side === 'player' ? '#69db7c' : '#ff6b6b';
    ctx.fillRect(cx - bw / 2 + 1, cy + 29, (bw - 2) * Math.max(0, unit.hp / unit.maxHp), 5);
    if (unit.shield > 0) {
      ctx.fillStyle = '#a5d8ff';
      ctx.fillRect(cx - bw / 2 + 1, cy + 24, (bw - 2) * Math.min(1, unit.shield / 10), 3);
    }
    text(ctx, `${unit.hp}`, cx, cy + 44, 11, '#fff', 'center', true);
    if (unit.burn > 0) text(ctx, '🔥', cx + 24, cy - 34, 15, '#ff922b', 'center');
    if (unit.boss) text(ctx, '★ BOSS', cx, cy - 66, 12, '#ff8787', 'center', true);
  }

  // right panel: active unit card, forecast, actions, log
  panel(ctx, 780, 60, 464, 634);
  if (active) {
    drawUnitFigure(ctx, active, 842, 132, 1.25);
    text(ctx, active.name, 892, 100, 24, INK, 'left', true);
    text(ctx, `${active.title} · Lv ${active.level} · ${active.side === 'player' ? 'Skuadmu' : 'Musuh'}`,
      892, 126, 15, DIM, 'left');
    const tile = tileAt(b, active.x, active.y);
    text(ctx, `Di ${tile.name}${tile.def ? ` (+${tile.def} DEF)` : ''}${tile.heal ? ' · pulih 4/ronde' : ''}`,
      892, 148, 14, '#a5d8ff', 'left');
    const stats = [
      ['HP', `${active.hp}/${active.maxHp}`], ['ATK', active.atk],
      ['DEF', active.def], ['SPD', active.spd],
      ['Gerak', active.move], ['Jarak', `${active.range[0]}-${active.range[1]}`],
    ];
    stats.forEach(([label, value], i) => {
      const sx = 806 + (i % 3) * 146;
      const sy = 196 + Math.floor(i / 3) * 44;
      panel(ctx, sx, sy, 132, 36, 'rgba(255,255,255,0.06)');
      text(ctx, label, sx + 12, sy + 19, 13, DIM, 'left', true);
      text(ctx, `${value}`, sx + 120, sy + 19, 17, INK, 'right', true);
    });
  }

  let panelY = 300;
  const hoverUnit = b.hoverTile ? unitAt(b, b.hoverTile.x, b.hoverTile.y) : null;
  if (active && active.side === 'player' && hoverUnit && hoverUnit.side === 'enemy'
      && b.targets.includes(hoverUnit)) {
    const fc = forecast(active, hoverUnit);
    panel(ctx, 806, panelY, 412, 118, 'rgba(122,40,34,0.55)');
    text(ctx, `PRATINJAU: ${active.name} → ${hoverUnit.name}`, 822, panelY + 22, 15, '#ffd8a8', 'left', true);
    text(ctx, `Damage ${fc.damage}${fc.kills ? ' — MEMBUNUH!' : ''} · Kena ${fc.hit}% · Kritis ${fc.crit}%${fc.flank ? ' · FLANK +2' : ''}`,
      822, panelY + 50, 16, INK, 'left');
    text(ctx, fc.counter
      ? `Serangan balik: ${fc.counter.damage} damage (${fc.counter.hit}% kena)`
      : 'Tanpa serangan balik.',
    822, panelY + 76, 15, DIM, 'left');
    text(ctx, 'Klik musuh untuk menyerang.', 822, panelY + 100, 14, GOLD, 'left');
    panelY += 130;
  } else if (hoverUnit) {
    panel(ctx, 806, panelY, 412, 74, 'rgba(255,255,255,0.06)');
    text(ctx, `${hoverUnit.name} — ${hoverUnit.title} Lv ${hoverUnit.level}`, 822, panelY + 22, 16, INK, 'left', true);
    text(ctx, `HP ${hoverUnit.hp}/${hoverUnit.maxHp} · ATK ${hoverUnit.atk} · DEF ${hoverUnit.def} · SPD ${hoverUnit.spd}`,
      822, panelY + 48, 14, DIM, 'left');
    panelY += 86;
  } else if (b.hoverTile) {
    const tile = tileAt(b, b.hoverTile.x, b.hoverTile.y);
    panel(ctx, 806, panelY, 412, 74, 'rgba(255,255,255,0.06)');
    text(ctx, tile.name, 822, panelY + 22, 16, INK, 'left', true);
    text(ctx, tile.blocked ? 'Tidak bisa dilewati.'
      : `Biaya gerak ${tile.cost}${tile.def ? ` · +${tile.def} DEF` : ''}${tile.hit ? ` · ${tile.hit}% kena pukul` : ''}${tile.high ? ' · tanah tinggi' : ''}${tile.heal ? ' · pulih 4 HP/ronde' : ''}`,
    822, panelY + 48, 14, DIM, 'left');
    panelY += 86;
  }

  if (active && active.side === 'player' && !b.over) {
    const canSkill = active.skill && active.skillCd === 0;
    button(ctx, 806, 452, 200, 46, '⚔ Serang', 'mode-attack',
      { primary: b.mode !== 'skill', disabled: b.targets.length === 0 });
    button(ctx, 1018, 452, 200, 46,
      canSkill ? `✦ ${active.skill}` : `✦ Skill (${active.skillCd})`, 'mode-skill',
      { primary: b.mode === 'skill', disabled: !canSkill, size: 14 });
    button(ctx, 806, 508, 200, 42, `🧪 Ramuan (${G.potions})`, 'potion',
      { disabled: G.potions === 0 || active.hp >= active.maxHp });
    button(ctx, 1018, 508, 200, 42, 'Akhiri giliran ⏭', 'end-turn', {});
    const hint = b.mode === 'skill'
      ? (CLASSES[active.cls] ? CLASSES[active.cls].skillDesc : '')
      : active.hasMoved
        ? 'Klik musuh merah untuk menyerang, atau akhiri giliran.'
        : 'Klik petak biru untuk bergerak, lalu serang.';
    text(ctx, hint, 1012, 574, 14, DIM, 'center');
  } else if (!b.over) {
    text(ctx, 'Musuh sedang bergerak…', 1012, 500, 18, '#ffb3a7', 'center', true);
  }

  // battle log
  panel(ctx, 806, 596, 412, 82, 'rgba(0,0,0,0.35)');
  b.log.slice(-4).forEach((line, i) => {
    text(ctx, line, 820, 616 + i * 17, 13.5, i === b.log.slice(-4).length - 1 ? INK : DIM, 'left');
  });

  if (b.over) {
    ctx.fillStyle = 'rgba(16,12,22,0.55)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, b.won ? '🏆 MENANG!' : '💀 SKUAD TUMBANG', W / 2, H / 2 - 20, 54,
      b.won ? GOLD : '#ff8787', 'center', true);
  }
  drawFloats(ctx);
}

function drawFloats(ctx) {
  for (const f of G.floats) {
    const px = BOARD_X + f.x * TILE + TILE / 2;
    const py = BOARD_Y + f.y * TILE + 10 - f.t * 34;
    ctx.globalAlpha = Math.max(0, 1 - f.t);
    text(ctx, f.text, px, py, 19, f.color, 'center', true);
    ctx.globalAlpha = 1;
    f.t += 0.016;
  }
  G.floats = G.floats.filter((f) => f.t < 1);
}

function squadCard(ctx, hero, x, y, w, selected) {
  const base = CLASSES[hero.cls];
  const stats = heroStats(hero);
  panel(ctx, x, y, w, 76, selected ? 'rgba(122,84,32,0.85)' : PANEL);
  const ghost = { cls: hero.cls, color: base.color, cloak: base.cloak };
  drawUnitFigure(ctx, ghost, x + 40, y + 44, 0.92);
  text(ctx, hero.name, x + 78, y + 18, 18, INK, 'left', true);
  text(ctx, `${base.name} · Lv ${hero.level}${hero.injured ? ' · TERLUKA' : ''}`,
    x + 78, y + 38, 13, hero.injured ? '#ff8787' : DIM, 'left');
  text(ctx, `HP ${hero.hp}/${stats.maxHp} · ATK ${stats.atk} · DEF ${stats.def} · SPD ${stats.spd}`,
    x + 78, y + 56, 13, DIM, 'left');
  // xp bar
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x + 78, y + 66, w - 96, 6);
  ctx.fillStyle = '#b197fc';
  ctx.fillRect(x + 79, y + 67, (w - 98) * Math.min(1, hero.xp / xpForLevel(hero.level)), 4);
  text(ctx, `XP ${hero.xp}/${xpForLevel(hero.level)}`, x + w - 14, y + 38, 12, '#d0bfff', 'right');
}

function drawTitle(ctx) {
  backdrop(ctx);
  text(ctx, 'SENJA BARISAN', W / 2, 150, 76, GOLD, 'center', true);
  text(ctx, 'Taktik bergiliran: pimpin skuadmu melintasi 6 pertempuran menuju Benteng Panglima Rawa.',
    W / 2, 208, 19, INK, 'center');
  text(ctx, 'Medan menentukan segalanya — hutan, bukit, benteng. Naikkan level, tempa senjata, rekrut pahlawan.',
    W / 2, 238, 16, DIM, 'center');
  const preview = ['kapten', 'pemanah', 'tabib', 'penyihir', 'penunggang', 'perisai'];
  preview.forEach((cls, i) => {
    const base = CLASSES[cls];
    const cx = 340 + i * 120;
    drawUnitFigure(ctx, { cls, color: base.color, cloak: base.cloak }, cx, 360, 1.5);
    text(ctx, base.name, cx, 428, 14, INK, 'center', true);
  });
  button(ctx, W / 2 - 170, 472, 340, 60, '⚔ Mulai Kampanye', 'start', { primary: true, size: 22 });
  panel(ctx, W / 2 - 430, 556, 860, 118);
  text(ctx, 'Cara main: urutan giliran menurut kecepatan (strip di atas papan). Klik petak biru untuk bergerak,',
    W / 2, 584, 15, DIM, 'center');
  text(ctx, 'klik musuh merah untuk menyerang — pratinjau menunjukkan damage, % kena, dan serangan balik.',
    W / 2, 608, 15, DIM, 'center');
  text(ctx, 'Di antara pertempuran: upgrade senjata/perisai, rekrut, beli ramuan, sembuhkan skuad. Grade S menanti.',
    W / 2, 632, 15, DIM, 'center');
  text(ctx, `Tips: ${TIPS[0]}`, W / 2, 656, 13.5, GOLD, 'center');
}

function drawCampaign(ctx) {
  backdrop(ctx);
  topBar(ctx, 'Peta Kampanye');
  text(ctx, 'Pilih pertempuran berikutnya', 48, 92, 28, INK, 'left', true);
  text(ctx, G.stage >= 6 ? 'Kampanye selesai!' : `Tahap ${G.stage + 1} dari 6 — cabang berarti pilihan: hadiah besar atau jalan aman.`,
    48, 122, 15.5, DIM, 'left');
  // route map
  panel(ctx, 48, 146, 760, 330);
  const stageX = [120, 240, 380, 510, 640, 740];
  for (let s = 0; s < 6; s++) {
    const nodes = NODES.filter((n) => n.stage === s);
    nodes.forEach((node, i) => {
      const cx = 48 + stageX[s];
      const cy = nodes.length === 1 ? 310 : (i === 0 ? 232 : 388);
      if (s > 0) {
        ctx.strokeStyle = 'rgba(232,182,76,0.4)';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(48 + stageX[s - 1], 310);
        ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const cleared = G.cleared.includes(node.id);
      const isNext = s === G.stage;
      ctx.beginPath();
      ctx.arc(cx, cy, isNext ? 30 : 24, 0, Math.PI * 2);
      ctx.fillStyle = cleared ? '#2f7d4f' : isNext ? GOLD : 'rgba(90,84,96,0.8)';
      ctx.fill();
      ctx.strokeStyle = '#1d1728';
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, cleared ? '✓' : node.stage === 5 ? '★' : `${s + 1}`, cx, cy + 1, 20,
        isNext ? '#33240a' : '#fff', 'center', true);
      text(ctx, node.place, cx, cy + 44, 12.5, isNext ? GOLD : DIM, 'center', true);
    });
  }
  // choices
  const choices = NODES.filter((n) => n.stage === G.stage);
  choices.forEach((node, i) => {
    const x = 48 + i * 392;
    const w = choices.length === 1 ? 760 : 368;
    panel(ctx, x, 492, w, 196);
    text(ctx, `${node.branch ? `Jalur ${node.branch} · ` : ''}${node.name}`, x + 20, 522, 19, GOLD, 'left', true);
    wrapText(ctx, node.desc, x + 20, 550, w - 40, 15, DIM);
    text(ctx, `Musuh: ${node.foes.length} · Hadiah: ${node.reward} koin + jarahan`,
      x + 20, 612, 14.5, INK, 'left');
    button(ctx, x + 20, 630, w - 40, 42, '⚔ Berangkat bertempur', `battle:${node.id}`,
      { primary: true, size: 17 });
  });
  // squad summary right
  panel(ctx, 832, 146, 400, 542);
  text(ctx, 'SKUADMU', 856, 176, 17, GOLD, 'left', true);
  G.squad.forEach((hero, i) => {
    squadCard(ctx, hero, 848, 196 + i * 78, 368, false);
  });
  button(ctx, 848, 196 + G.squad.length * 78 + 6, 368, 44, '🏕 Perkemahan: upgrade & rekrut', 'camp', { size: 15 });
}

function wrapText(ctx, str, x, y, maxW, size, color) {
  ctx.font = `${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, ly, size, color, 'left');
      line = word;
      ly += size + 5;
    } else line = trial;
  }
  if (line) text(ctx, line, x, ly, size, color, 'left');
  return ly;
}

function drawCamp(ctx) {
  backdrop(ctx);
  topBar(ctx, 'Perkemahan — antara pertempuran');
  text(ctx, 'Tempa, rekrut, dan sembuhkan skuadmu', 48, 92, 27, INK, 'left', true);
  const tabs = [['upgrade', '⚒ Upgrade'], ['rekrut', '🧑‍🤝‍🧑 Rekrut'], ['bekal', '🧪 Bekal & Sembuh']];
  tabs.forEach(([id, label], i) => {
    button(ctx, 48 + i * 220, 118, 204, 42, label, `tab:${id}`,
      { primary: G.campTab === id, size: 15 });
  });
  // roster left
  G.squad.forEach((hero, i) => {
    squadCard(ctx, hero, 48, 168 + i * 78, 470, G.campTab === 'upgrade' && G.campUnit === i);
    if (G.campTab === 'upgrade') {
      G.buttons.push({ x: 48, y: 168 + i * 78, w: 470, h: 76, action: `unit:${i}` });
    }
  });
  panel(ctx, 542, 176, 690, 420);
  if (G.campTab === 'upgrade') {
    const hero = G.squad[Math.min(G.campUnit, G.squad.length - 1)];
    const base = CLASSES[hero.cls];
    const stats = heroStats(hero);
    drawUnitFigure(ctx, { cls: hero.cls, color: base.color, cloak: base.cloak }, 620, 268, 1.6);
    text(ctx, `${hero.name} — ${base.name} Lv ${hero.level}`, 690, 224, 24, INK, 'left', true);
    wrapText(ctx, base.desc, 690, 252, 500, 15, DIM);
    text(ctx, `Skill: ${base.skill} — ${base.skillDesc}`, 690, 292, 14.5, '#ffd8a8', 'left');
    const wCost = 90 + hero.weapon * 110;
    const aCost = 80 + hero.armor * 100;
    text(ctx, `Senjata: ${base.weapon} · ${WEAPON_TIERS[hero.weapon]} (+${hero.weapon * 2} ATK)`,
      578, 356, 16, INK, 'left');
    button(ctx, 578, 376, 300, 46,
      hero.weapon >= 3 ? 'Senjata maksimal' : `Tempa senjata — ${wCost} koin`, 'upgrade-weapon',
      { primary: true, disabled: hero.weapon >= 3 || G.gold < wCost, size: 15 });
    text(ctx, `Perisai tubuh: ${ARMOR_TIERS[hero.armor]} (+${hero.armor * 2} DEF)`,
      578, 456, 16, INK, 'left');
    button(ctx, 578, 476, 300, 46,
      hero.armor >= 3 ? 'Perisai maksimal' : `Tempa perisai — ${aCost} koin`, 'upgrade-armor',
      { primary: true, disabled: hero.armor >= 3 || G.gold < aCost, size: 15 });
    text(ctx, `ATK sekarang ${stats.atk} · DEF ${stats.def} · HP ${hero.hp}/${stats.maxHp}`,
      920, 400, 16, GOLD, 'left', true);
    button(ctx, 920, 430, 280, 46, 'Latihan keras +40 XP — 70 koin', 'train',
      { disabled: G.gold < 70, size: 14 });
  } else if (G.campTab === 'rekrut') {
    text(ctx, G.squad.length >= 6 ? 'Skuad penuh (6 pahlawan).' : 'Pahlawan baru bergabung di level skuad rata-rata.',
      578, 216, 17, INK, 'left');
    RECRUITS.forEach((recruit, i) => {
      const base = CLASSES[recruit.cls];
      const y = 248 + i * 112;
      panel(ctx, 578, y, 618, 98, 'rgba(255,255,255,0.05)');
      drawUnitFigure(ctx, { cls: recruit.cls, color: base.color, cloak: base.cloak }, 632, y + 56, 1.15);
      text(ctx, base.name, 678, y + 28, 19, INK, 'left', true);
      text(ctx, recruit.blurb, 678, y + 54, 14.5, DIM, 'left');
      text(ctx, `HP ${base.hp} · ATK ${base.atk} · DEF ${base.def} · ${base.skill}`, 678, y + 78, 13.5, DIM, 'left');
      button(ctx, 1010, y + 26, 166, 46, `Rekrut ${recruit.cost}`, `recruit:${i}`,
        { primary: true, disabled: G.gold < recruit.cost || G.squad.length >= 6, size: 15 });
    });
  } else {
    text(ctx, 'Bekal perjalanan', 578, 216, 20, INK, 'left', true);
    button(ctx, 578, 246, 380, 50, `🧪 Beli ramuan (+12 HP di medan) — 45 koin`, 'buy-potion',
      { primary: true, disabled: G.gold < 45, size: 14.5 });
    text(ctx, `Ramuan dimiliki: ${G.potions}`, 990, 272, 16, '#8ce99a', 'left', true);
    button(ctx, 578, 316, 380, 50, '🛏 Istirahat: sembuhkan semua — 60 koin', 'rest',
      { primary: true, disabled: G.gold < 60, size: 14.5 });
    const wounded = G.squad.filter((h) => h.hp < heroStats(h).maxHp).length;
    text(ctx, wounded ? `${wounded} pahlawan belum pulih penuh.` : 'Semua pahlawan sehat.',
      578, 396, 15, DIM, 'left');
    wrapText(ctx, 'Pahlawan yang tumbang di medan bangkit dengan 25% HP dan status TERLUKA. '
      + 'Istirahat memulihkan semua HP sebelum pertempuran berikutnya.', 578, 436, 600, 15, DIM);
  }
  if (G.message) text(ctx, G.message, 887, 622, 16, GOLD, 'center', true);
  button(ctx, 48, 640, 300, 48, '🗺 Kembali ke peta', 'campaign', { size: 16 });
  button(ctx, 932, 640, 300, 48, '⚔ Lanjut bertempur', 'campaign', { primary: true, size: 16 });
}

function drawResult(ctx) {
  backdrop(ctx);
  const r = G.result;
  if (!r) return;
  panel(ctx, 340, 110, 600, 470);
  text(ctx, r.won ? '🏆 KEMENANGAN' : '💀 KEKALAHAN', W / 2, 168, 40,
    r.won ? GOLD : '#ff8787', 'center', true);
  text(ctx, r.node.name, W / 2, 212, 20, INK, 'center');
  const lines = r.won ? [
    `Musuh ditumbangkan: ${r.kills}`,
    `Ronde: ${r.rounds} · Pahlawan berdiri: ${r.survivors}/${r.squadSize}`,
    `Jarahan + hadiah: +${r.goldGain} koin`,
    `XP dibagikan ke seluruh skuad yang berdiri.`,
  ] : [
    'Skuad mundur ke perkemahan untuk memulihkan diri.',
    'Coba lagi: manfaatkan hutan, bukit, dan flank.',
    'Upgrade senjata di perkemahan sebelum mencoba lagi.',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 262 + i * 34, 17, DIM, 'center'));
  r.events.slice(0, 4).forEach((event, i) => {
    text(ctx, `⭐ ${event}`, W / 2, 262 + lines.length * 34 + i * 30, 16, '#d0bfff', 'center', true);
  });
  if (r.won && G.stage >= 6) {
    button(ctx, W / 2 - 170, 478, 340, 56, 'Lihat grade kampanye', 'grade', { primary: true, size: 18 });
  } else if (r.won) {
    button(ctx, W / 2 - 330, 478, 310, 56, '🏕 Perkemahan', 'camp', { size: 17 });
    button(ctx, W / 2 + 20, 478, 310, 56, '🗺 Peta kampanye', 'campaign', { primary: true, size: 17 });
  } else {
    button(ctx, W / 2 - 330, 478, 310, 56, '🏕 Perkemahan', 'camp', { size: 17 });
    button(ctx, W / 2 + 20, 478, 310, 56, '↻ Coba lagi', `battle:${r.node.id}`, { primary: true, size: 17 });
  }
}

function drawGrade(ctx) {
  backdrop(ctx);
  const g = campaignGrade();
  text(ctx, 'KAMPANYE SELESAI', W / 2, 120, 30, DIM, 'center', true);
  text(ctx, g.grade, W / 2, 240, 150, GOLD, 'center', true);
  text(ctx, `Skor ${g.score} · ${g.cleared}/6 pertempuran dimenangkan · ${g.alive} pahlawan berdiri`,
    W / 2, 340, 19, INK, 'center');
  text(ctx, `Total musuh ditumbangkan ${G.kills} · Level skuad rata-rata ${g.avgLevel.toFixed(1)} · Sisa koin ${G.gold}`,
    W / 2, 374, 16, DIM, 'center');
  G.squad.forEach((hero, i) => {
    const x = 190 + (i % 3) * 310;
    const y = 420 + Math.floor(i / 3) * 96;
    squadCard(ctx, hero, x, y, 290, false);
  });
  button(ctx, W / 2 - 170, 626, 340, 54, '↻ Kampanye baru', 'start', { primary: true, size: 18 });
}

export function draw(ctx) {
  G.buttons = [];
  if (G.screen === 'title') drawTitle(ctx);
  else if (G.screen === 'campaign') drawCampaign(ctx);
  else if (G.screen === 'camp') drawCamp(ctx);
  else if (G.screen === 'battle' && G.battle) drawBattle(ctx);
  else if (G.screen === 'result') drawResult(ctx);
  else if (G.screen === 'grade') drawGrade(ctx);
  else drawTitle(ctx);
}
