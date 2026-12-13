// Seeded RNG so screenshot staging and replays are deterministic.
let seed = 20261213;

export function setSeed(value) {
  seed = (value >>> 0) || 1;
}

export function rand() {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  seed >>>= 0;
  return seed / 4294967296;
}

export function randInt(min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

export function pick(list) {
  return list[Math.floor(rand() * list.length)];
}

export function shuffle(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
