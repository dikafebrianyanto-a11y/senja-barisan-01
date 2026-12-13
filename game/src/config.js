// Senja Barisan — data tables: terrain, unit classes, campaign nodes, shop.
// Everything balance-related lives here so battle.js stays pure mechanics.

export const COLS = 10;
export const ROWS = 8;
export const TILE = 72;
export const BOARD_X = 36;
export const BOARD_Y = 118;

export const TERRAIN = {
  '.': { name: 'Padang', cost: 1, def: 0, hit: 0, color: '#7d9b4e', dark: '#6d8a42' },
  R: { name: 'Jalan tanah', cost: 1, def: 0, hit: 5, color: '#b39a68', dark: '#a38a5a' },
  F: { name: 'Hutan', cost: 2, def: 2, hit: -18, color: '#4c7238', dark: '#3f6130' },
  H: { name: 'Bukit', cost: 2, def: 1, hit: -8, color: '#a08b57', dark: '#8f7b4c', high: true },
  W: { name: 'Sungai', cost: 99, def: 0, hit: 0, color: '#3d7ea6', dark: '#326c8f', blocked: true },
  T: { name: 'Benteng', cost: 1, def: 3, hit: -12, color: '#8d8578', dark: '#7a7366', heal: 4 },
  S: { name: 'Pasir', cost: 1, def: 0, hit: 0, color: '#c9b078', dark: '#b89f66' },
};

// Player classes. range is [min, max] in Manhattan tiles.
export const CLASSES = {
  kapten: {
    name: 'Kapten', weapon: 'Pedang senja', hp: 30, atk: 11, def: 5, spd: 7,
    move: 4, range: [1, 1], color: '#e8b64c', cloak: '#8c3b2e', glyph: 'K',
    skill: 'Tebasan Putar', skillDesc: 'Serang semua musuh bersebelahan, 80% ATK.',
    desc: 'Pemimpin barisan. Aura: sekutu bersebelahan +1 DEF.',
  },
  pemanah: {
    name: 'Pemanah', weapon: 'Busur panjang', hp: 22, atk: 10, def: 3, spd: 8,
    move: 4, range: [2, 3], color: '#7fb069', cloak: '#3d5a3a', glyph: 'P',
    skill: 'Hujan Panah', skillDesc: 'Area 3x3 di jarak 2-4, 70% ATK ke semua musuh.',
    desc: 'Mematikan dari bukit: +1 jarak & +2 ATK di tanah tinggi.',
  },
  tabib: {
    name: 'Tabib', weapon: 'Tongkat suci', hp: 23, atk: 7, def: 3, spd: 6,
    move: 4, range: [1, 2], color: '#f2ead8', cloak: '#b5533c', glyph: 'T',
    skill: 'Sembuh Besar', skillDesc: 'Pulihkan 14 HP sekutu (atau diri) jarak 0-3.',
    desc: 'Serangannya menyembuhkan sekutu terlemah 4 HP.',
  },
  penyihir: {
    name: 'Penyihir Api', weapon: 'Buku bara', hp: 20, atk: 12, def: 2, spd: 6,
    move: 3, range: [1, 2], color: '#e4572e', cloak: '#5b2a86', glyph: 'A',
    skill: 'Bola Api', skillDesc: 'Jarak 1-3, 120% ATK + bakar 4 HP/ronde.',
    desc: 'Sihir menembus separuh DEF musuh.',
  },
  penunggang: {
    name: 'Penunggang', weapon: 'Tombak kuda', hp: 28, atk: 11, def: 4, spd: 10,
    move: 6, range: [1, 1], color: '#4f86c6', cloak: '#274156', glyph: 'N',
    skill: 'Tusukan Lurus', skillDesc: 'Tembus 2 petak lurus, 110% ATK ke keduanya.',
    desc: 'Bergerak 3+ petak sebelum menyerang: +4 ATK (serbuan).',
  },
  perisai: {
    name: 'Perisai Baja', weapon: 'Gada & perisai', hp: 38, atk: 8, def: 8, spd: 4,
    move: 3, range: [1, 1], color: '#9aa5b1', cloak: '#46525e', glyph: 'B',
    skill: 'Dinding Baja', skillDesc: 'Diri + sekutu bersebelahan: perisai 8 HP.',
    desc: 'Musuh bersebelahan dipaksa menyerangnya (taunt).',
  },
};

export const ENEMY_TYPES = {
  perampok: { name: 'Perampok', hp: 22, atk: 9, def: 3, spd: 7, move: 4, range: [1, 1], color: '#8a6d4b', glyph: 'r', xp: 34, gold: 18 },
  pemanahLiar: { name: 'Pemanah Liar', hp: 18, atk: 9, def: 2, spd: 8, move: 4, range: [2, 3], color: '#6b7f4e', glyph: 'p', xp: 36, gold: 20 },
  brute: { name: 'Brute', hp: 40, atk: 12, def: 5, spd: 4, move: 3, range: [1, 1], color: '#7a4a3a', glyph: 'b', xp: 52, gold: 30 },
  dukun: { name: 'Dukun Gelap', hp: 19, atk: 11, def: 2, spd: 6, move: 3, range: [1, 2], color: '#5b2a86', glyph: 'd', xp: 50, gold: 34, magic: true },
  serigala: { name: 'Serigala', hp: 16, atk: 9, def: 1, spd: 11, move: 6, range: [1, 1], color: '#6e6e7a', glyph: 's', xp: 30, gold: 8 },
  tabibMusuh: { name: 'Tabib Bayaran', hp: 20, atk: 6, def: 3, spd: 6, move: 4, range: [1, 2], color: '#c9b8a3', glyph: 't', xp: 44, gold: 26, healer: true },
  panglima: { name: 'Panglima Rawa', hp: 58, atk: 14, def: 7, spd: 7, move: 4, range: [1, 1], color: '#3a2e4a', glyph: 'X', xp: 140, gold: 220, boss: true },
};

// Campaign: 6 stages, stages 3 and 5 branch (pick one of two maps).
// map rows use TERRAIN keys; foes are [type, x, y, levelBonus].
export const NODES = [
  {
    id: 'gerbang', stage: 0, name: 'Gerbang Desa Senja', place: 'Desa Senja',
    desc: 'Perampok menutup gerbang desa. Usir mereka sebelum matahari tenggelam.',
    reward: 120, map: [
      '....FF....',
      '.RR....F..',
      '.RR..HH...',
      '....RRT...',
      '..F.RR....',
      '..F.RR..F.',
      '....RR....',
      '.FF....FF.',
    ],
    foes: [['perampok', 7, 2, 0], ['perampok', 8, 4, 0], ['pemanahLiar', 8, 1, 0], ['serigala', 6, 6, 0]],
    spawn: [[1, 3], [1, 5], [0, 4], [2, 4], [1, 2], [0, 6]],
  },
  {
    id: 'sungai', stage: 1, name: 'Jembatan Sungai Kala', place: 'Sungai Kala',
    desc: 'Satu jembatan, dua tebing. Siapa menguasai bukit, menguasai sungai.',
    reward: 160, map: [
      '...WW..HH.',
      '.F.WW.....',
      '...WW.FF..',
      '.RRRRRRR..',
      '...WW...T.',
      '..FWW..F..',
      '....WW....',
      '.HH.WW..F.',
    ],
    foes: [['perampok', 7, 3, 1], ['pemanahLiar', 8, 2, 1], ['pemanahLiar', 8, 5, 1], ['brute', 7, 4, 1], ['serigala', 6, 1, 1]],
    spawn: [[1, 3], [1, 5], [0, 4], [2, 2], [0, 2], [1, 6]],
  },
  {
    id: 'hutan', stage: 2, name: 'Hutan Bisik', place: 'Hutan Bisik', branch: 'A',
    desc: 'Rimbun dan gelap. Serigala berburu dalam kawanan di sini.',
    reward: 200, map: [
      'FF..FF..FF',
      'F....F...F',
      '..FF....F.',
      '.F..TT..F.',
      '....TT....',
      '.FF....FF.',
      'F...FF...F',
      'FF..FF..FF',
    ],
    foes: [['serigala', 7, 1, 2], ['serigala', 8, 3, 2], ['serigala', 7, 6, 2], ['dukun', 8, 4, 2], ['perampok', 6, 4, 2], ['pemanahLiar', 8, 6, 2]],
    spawn: [[1, 3], [1, 5], [0, 4], [2, 4], [1, 2], [0, 6]],
  },
  {
    id: 'pasar', stage: 2, name: 'Pasar Terbakar', place: 'Kota Pasar', branch: 'B',
    desc: 'Kota pasar dibakar gerombolan. Selamatkan benteng dan kas kota.',
    reward: 280, map: [
      '..RR..RR..',
      '.FRRTTRRF.',
      '..RRTTRR..',
      'RRRRRRRRRR',
      '..RR..RR..',
      '.F.RFFR.F.',
      '..RR..RR..',
      '....FF....',
    ],
    foes: [['perampok', 7, 2, 2], ['brute', 8, 4, 2], ['pemanahLiar', 8, 1, 2], ['perampok', 6, 5, 2], ['tabibMusuh', 8, 6, 2], ['serigala', 5, 3, 2]],
    spawn: [[1, 3], [1, 5], [0, 4], [2, 6], [1, 1], [0, 6]],
  },
  {
    id: 'bukit', stage: 3, name: 'Bukit Menara Api', place: 'Menara Api',
    desc: 'Menara suar harus menyala lagi. Dukun gelap menjaga puncaknya.',
    reward: 240, map: [
      '....HH..T.',
      '..F.HH....',
      '....HH.F..',
      '.FF....HH.',
      '....RR....',
      '..F.RR..F.',
      '.HH.RR....',
      '....RR..F.',
    ],
    foes: [['dukun', 8, 1, 3], ['pemanahLiar', 7, 2, 3], ['brute', 6, 4, 3], ['perampok', 7, 5, 3], ['perampok', 5, 3, 3], ['tabibMusuh', 8, 4, 3]],
    spawn: [[1, 5], [1, 7], [0, 6], [2, 6], [0, 4], [1, 3]],
  },
  {
    id: 'rawa', stage: 4, name: 'Rawa Kabut', place: 'Rawa Kabut', branch: 'A',
    desc: 'Kabut menelan jalan pulang. Bertahanlah di benteng-benteng tua.',
    reward: 300, map: [
      '.WW....WW.',
      '.WW.FF.WW.',
      '....FF....',
      '.T......T.',
      '....WW....',
      '.FF.WW.FF.',
      '....WW....',
      '.T..WW..T.',
    ],
    foes: [['brute', 7, 3, 4], ['dukun', 8, 2, 4], ['serigala', 6, 1, 4], ['serigala', 6, 6, 4], ['pemanahLiar', 8, 5, 4], ['perampok', 5, 4, 4], ['tabibMusuh', 8, 4, 4]],
    spawn: [[1, 3], [1, 5], [0, 4], [2, 4], [1, 2], [0, 6]],
  },
  {
    id: 'pelabuhan', stage: 4, name: 'Pelabuhan Pasir', place: 'Pelabuhan', branch: 'B',
    desc: 'Bajak laut mendarat saat fajar. Dorong mereka kembali ke laut.',
    reward: 340, map: [
      'SSSS..WWWW',
      'SS..F.WWWW',
      'S..RR.WWWW',
      '..RRR.WWWW',
      '..RR..WWWW',
      '.F.RR.WWWW',
      'SS.RR.WWWW',
      'SSSS..WWWW',
    ],
    foes: [['perampok', 5, 2, 4], ['perampok', 5, 5, 4], ['brute', 4, 3, 4], ['pemanahLiar', 5, 1, 4], ['dukun', 5, 6, 4], ['serigala', 3, 6, 4], ['tabibMusuh', 5, 4, 4]],
    spawn: [[1, 3], [1, 5], [0, 4], [2, 2], [0, 2], [1, 6]],
  },
  {
    id: 'panglima', stage: 5, name: 'Benteng Panglima Rawa', place: 'Benteng Rawa',
    desc: 'Pertarungan terakhir. Panglima Rawa menunggu di bentengnya.',
    reward: 500, map: [
      '.FF.TT.FF.',
      '....TT....',
      '..F....F..',
      '.HH.RR.HH.',
      '....RR....',
      '..F.RR..F.',
      '.FF.RR.FF.',
      '....RR....',
    ],
    foes: [['panglima', 5, 1, 5], ['dukun', 7, 2, 5], ['brute', 6, 3, 5], ['pemanahLiar', 8, 1, 5], ['tabibMusuh', 3, 1, 5], ['perampok', 4, 3, 5], ['serigala', 7, 5, 5]],
    spawn: [[4, 7], [3, 6], [5, 6], [2, 7], [6, 7], [4, 5]],
  },
];

export const HERO_NAMES = {
  kapten: 'Raka', pemanah: 'Sinta', tabib: 'Laras',
  penyihir: 'Bara', penunggang: 'Jaka', perisai: 'Guntur',
};

export const RECRUITS = [
  { cls: 'perisai', cost: 260, blurb: 'Tank baja: taunt + perisai tim.' },
  { cls: 'pemanah', cost: 200, blurb: 'Pemanah kedua untuk hujan panah.' },
  { cls: 'penyihir', cost: 230, blurb: 'Penyihir kedua, bakar berlapis.' },
];

export const WEAPON_TIERS = ['Baja desa', 'Baja tempa', 'Baja senja', 'Baja legenda'];
export const ARMOR_TIERS = ['Kulit', 'Rantai', 'Pelat', 'Pelat senja'];

export const TIPS = [
  'Hutan: -18% kena pukul dan +2 DEF. Berdiri di sana saat giliran musuh.',
  'Pemanah di bukit menembak 1 petak lebih jauh.',
  'Serangan dari samping/belakang (flank) +15% kena, +2 ATK.',
  'Penunggang yang berlari 3+ petak mendapat bonus serbuan +4 ATK.',
  'Benteng memulihkan 4 HP tiap awal giliran unit.',
  'Skill butuh 2 ronde cooldown. Simpan Bola Api untuk Brute.',
  'Tabib menyembuhkan sekutu terlemah setiap ia menyerang.',
  'Periksa pratinjau serangan: ada % kena, damage, dan serangan balik.',
];
