// Boot, input wiring and the render loop for Senja Barisan.
import { G } from './state.js';
import { draw, W, H } from './render.js';
import { handleAction, boardClick, tileFromMouse } from './ui.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (W / rect.width),
    y: (event.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  const pos = toGameCoords(event);
  G.mouse = pos;
  if (G.screen === 'battle' && G.battle) {
    G.battle.hoverTile = tileFromMouse(pos.x, pos.y);
  }
  canvas.style.cursor = G.buttons.some((b) => pos.x >= b.x && pos.x <= b.x + b.w
    && pos.y >= b.y && pos.y <= b.y + b.h) ? 'pointer' : 'default';
});

canvas.addEventListener('click', (event) => {
  const pos = toGameCoords(event);
  const hit = [...G.buttons].reverse().find((b) => pos.x >= b.x && pos.x <= b.x + b.w
    && pos.y >= b.y && pos.y <= b.y + b.h);
  if (hit) {
    handleAction(hit.action);
    return;
  }
  if (G.screen === 'battle') boardClick(pos.x, pos.y);
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (G.screen === 'title' && (key === 'enter' || key === ' ')) handleAction('start');
  else if (G.screen === 'battle' && (key === 'e' || key === ' ')) handleAction('end-turn');
  else if (G.screen === 'battle' && key === 'q') handleAction('mode-skill');
  else if (G.screen === 'battle' && key === 'escape') handleAction('mode-attack');
  else if (key === 'm') handleAction('mute');
});

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) setupShot(Number(shot));

function frame() {
  draw(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
