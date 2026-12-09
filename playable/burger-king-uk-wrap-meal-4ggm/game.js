/* =============================================================================
   Open World — Phaser GameScene. One template for every world (Sanket, 26 Nov 2026: "consider this as a single template for all scenarios"): forked from Open Sky; the build hands it the world's shape and pictures.
   Pure gameplay only: the brand's item rides on a plane away from the viewer along an airway above the clouds; a drag steers it between
   lanes (engine.js runs the round: the course, the steering, what is collected and bumped, Turbo, the bonus, the
   clock, the finish). This file draws it with the engine's camera and takes the drag.
   Knows nothing about postMessage / studio / DOM beyond the window.PlayableTemplate callbacks. template.js drives
   this scene's lifecycle and calls the set/apply methods below in response to the studio's SET_PROP.
   Its sounds are its own.

   It began as a copy of Open Road (journal D1) and took Open Road's place kit on 25 Nov 2026 (journal D5): what the
   plane travels through is a PLACE, a pack of far end, ground, walls, rows of standing things, two obstacles and a
   gate, listed in PLACES below. It is its own template: change it freely. Inside, the strip the plane travels along is
   still called the road (RoadEngine, gs.road); its region is `airway`, what lies beside it is `cloud-floor` (gs.field),
   the standing things are `cloudscape`, the plane is `plane` (gs.ride). MEDIUM says how this template's kind of ride
   sits in the world.

   The moving ground is code, not a picture: filled triangles on one Graphics, drawn again each frame (fills, never
   strokes). Everything else drawn in code (RoadArt) is painted once into a texture and repainted when a colour or
   the place changes; each frame only moves, sizes and orders pictures by how far away they are.
   ============================================================================= */
/* BURGER KING £4.99 WRAP MEAL (client build, 7 Dec 2026). This file is Open World's scene with the changes listed in
   tools/patch-scene.py: one yellow place, a runner in the ride's place, the store in the gate's place, three things
   to collect in any order, campaign artwork and sound. The notes above are Open World's own. */
/* global Phaser, RoadEngine */

(() => {
  const CANVAS_W = 640, CANVAS_H = 960;
  const T = RoadEngine.TUNING, HY = T.HY, BY = T.BY, LANE = T.LANE, ROAD = T.ROAD, ZFAR = T.ZFAR;
  const assetUrl = (file) => `assets/${file}`;
  const AUDIO_FILES = { music: 'bgm.mp3', collect: 'collect.mp3', slot: 'slot.mp3', bump: 'bump.mp3', meal: 'meal.mp3', door: 'door.mp3', drop: 'drop.mp3', count: 'count.mp3', go: 'go.mp3' };   // this game's own, made by tools/make-audio.mjs: none is shared with a studio game
  const AUDIO_CACHE_KEY = (k) => (k === 'music' ? 'bgm' : k);
  const SFX = ['collect', 'slot', 'bump', 'meal', 'door', 'drop', 'count', 'go'];
  const BGM_VOLUME = 0.3;
  const DEPTH = { bg: -10, cloud: -9.6, field: -9, tuft: -8.6, road: -8, arch: -0.5, world: 0, haze: 5.15, ride: 10.5, fx: 14, vig: 15, ui: 20, note: 22 };
  const NEAR = -2.9;                           // how far behind the ride the road is still drawn
  /* ── Places (journal D17; the Places mockboard, approved by Sanket on 25 Nov 2026) ──
     A PLACE is a pack of content the template wears: a far end (a sky and a skyline, or a room's ceiling, lights and
     far wall), a ground (the strip, what lies beside it, its lines), walls that run along the strip, rows of standing
     things on both sides, two obstacles, a finish gate and the air. No rule of the game reads it: the engine, the
     camera and the brand's own pieces are the same in every place. 'A' and 'B' in a pack are the brand's two accents
     (gameState.accent); every other colour is the place's own material. A new place is a new entry in PLACES (and a
     painter in RoadArt for anything new that stands in it), never a new rule. */
  const CEIL = 760;                            // a room's ceiling, in stage pixels above the floor at the ride's line
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };   // the same "random" number for the same i, every frame
  // a painter's texture: [width, height, foot x, foot y], at twice its size on the stage
  const BOX = { 'park-tree': [532, 500, 253, 498], 'corner-shop': [696, 515, 349, 511], cone: [200, 230, 100, 218], bar: [260, 190, 130, 180], lamp: [136, 340, 68, 332], bush: [240, 170, 120, 164], tree: [300, 420, 150, 412], pine: [300, 420, 150, 412], house: [440, 400, 220, 392], shop: [440, 400, 220, 392], block: [440, 640, 220, 632],
    palm: [320, 440, 160, 432], hut: [440, 400, 220, 392], sail: [300, 380, 150, 372], hill: [520, 420, 260, 412], light: [240, 560, 120, 552], tower: [380, 520, 190, 512], bank: [520, 300, 260, 292], wall: [560, 520, 280, 512], puffs: [240, 170, 120, 164], balloon: [260, 420, 130, 384],
    buoy: [200, 230, 100, 218], log: [260, 190, 130, 180], storm: [200, 230, 100, 218], stormwide: [260, 190, 130, 180], pennant: [140, 300, 30, 292], stand: [560, 400, 280, 392], tyres: [260, 190, 130, 180], snowpine: [300, 420, 150, 412], cabin: [440, 400, 220, 392], snowman: [200, 230, 100, 218],
    snowlog: [260, 190, 130, 180], rock: [260, 220, 130, 212], stone: [200, 230, 100, 218], cactus: [220, 380, 110, 372], mesa: [600, 440, 300, 432], sofa: [440, 300, 220, 292], plant: [240, 420, 120, 412], floorlamp: [220, 520, 110, 512], bookshelf: [380, 560, 190, 552], promo: [340, 380, 170, 372], hangsign: [320, 240, 160, 0],
    reeds: [220, 280, 110, 272], island: [700, 360, 350, 330], reef: [260, 190, 130, 180], skyscraper: [300, 780, 150, 772], blocks: [200, 230, 100, 218], ottoman: [260, 190, 130, 180], wetsign: [200, 230, 100, 218], pallet: [260, 190, 130, 180], bin: [200, 230, 100, 218], mailbox: [140, 240, 70, 232] };
  const AISLE = [];
  // This template's kind of ride, and how it sits in the world: wings in the air (it flies above its lane and banks into a turn).
  // A plane is mostly wing: it is drawn wider than a truck, the product is fitted to its body, and it stands higher on it.
  // how each kind of ride sits in its world (Open Road's, Open Water's and Open Sky's own numbers); the build's world says which (setWorld), air until it does
  const MEDIA = { road: { kind: 'road', rideW: 150, plateW: 0.34, shadow: 0.55 }, water: { kind: 'water', rideW: 206, plateW: 0.34, shadow: 0.5 }, air: { kind: 'sky', rideW: 330, plateW: 0.2, shadow: 0.36 } };
  let MEDIUM = MEDIA.road;
  const KV = { yellow: '#FAB20A', cream: '#F5EBDC', brown: '#4F1813', red: '#EE2622', orange: '#F57026', green: '#179E41' };
  // Source coordinates in the storefront artwork. The actor and the sliding doors share this threshold.
  const STORE = { w: 750, h: 251, scale: 256 / 750, x: CANVAS_W / 2, floor: HY + 7 };
  const DOOR = { x: 314, y: 150, w: 124, h: 98, frames: 10 };
  const doorCentreX = STORE.x + (DOOR.x + DOOR.w / 2 - STORE.w / 2) * STORE.scale;
  const doorSillY = STORE.floor + (DOOR.y + DOOR.h - STORE.h) * STORE.scale;
  const PLACES = {
    deal: { name: 'King Deal road', medium: 'road', gate: 'store', hazards: ['cone', 'bar'], hazCols: [['#F57026'], ['B']],
      far: { kind: 'sky', line: 'city', cols: ['#FF9538', '#FFBC72'], sun: 0 },
      ground: { field: '#A8B64A', road: '#FF942F', kerb: ['#A85A37', '#B86B40'], kerbW: 0.09,
        lanes: { col: '#FFF0C9', a: 0.93, len: 3.5, every: 6, w: 0.03 },
        bands: [[0.09, 0.18, '#EA985C'], [0.18, 0.31, '#FFE0A0']] },
      walls: [{ off: 0.24, h: 77, bay: 4.8, style: 'campaign' }],
      // Trees frame the lanes from the verge. Shops sit on a separate street farther back.
      // The two pictures are exported at their master size (8 Dec): k is the old 2.7 and 3.42 divided by how much larger each picture now is, so the drawn sizes are unchanged.
      rows: [{ art: 'park-tree', off: 1.18, gap: 26, at: 9, k: 2.13, variation: 0.13 },
             { art: 'corner-shop', off: 3.8, gap: 42, at: 16, k: 2.41, variation: 0.06, flip: true }] },
    city: { name: 'Above the city', medium: 'sky', gate: 'balloons', hazards: ['storm', 'stormwide'], hazCols: [['#5A6377'], ['#5A6377']], noShadow: true,
      far: { kind: 'sky', line: 'city', cols: ['#9DB2D2', '#B9C8E0'] },
      ground: { field: '#EEF4FB', road: 'light', lights: ['#FFFFFF', 'B'], gaps: { col: '#7F97BC', a: 0.3 } },
      walls: [],
      rows: [{ art: 'puffs', cols: ['#FFFFFF'], off: 0.7, gap: 10, at: 0 }, { art: 'skyscraper', cols: ['#7189B4'], off: 1.9, gap: 11, at: 3, flip: true }, { art: 'bank', cols: ['#FFFFFF'], off: 1.8, gap: 11, at: 2.4 }, { art: 'balloon', cols: ['B'], off: 3.3, gap: 17, at: 6, lift: 190, bob: true }, { art: 'skyscraper', alt: 'wall', cols: ['#8097BE'], altCols: ['#FFFFFF'], off: 5.2, gap: 10, at: 1 }, { art: 'bank', cols: ['#FFFFFF'], off: 5.0, gap: 10, at: 0.4 }] },
    clouds: { name: 'Sea of cloud', medium: 'sky', gate: 'balloons', hazards: ['storm', 'stormwide'], hazCols: [['#5A6377'], ['#5A6377']], noShadow: true,
      far: { kind: 'sky', line: 'hills', cols: ['#FFFFFF', '#F2F7FF'] },
      ground: { field: '#DCE8F8', road: 'light', lights: ['#FFFFFF', 'B'], specks: { col: '#FFFFFF', a: 0.3 } },
      walls: [],
      rows: [{ art: 'puffs', cols: ['#FFFFFF'], off: 0.7, gap: 10, at: 0 }, { art: 'tower', alt: 'bank', cols: ['#FFFFFF'], off: 1.8, gap: 9, at: 4, flip: true }, { art: 'balloon', cols: ['B'], off: 3.1, gap: 17, at: 6, lift: 190, bob: true }, { art: 'wall', alt: 'tower', cols: ['#FFFFFF'], off: 5.0, gap: 10, at: 2, flip: true }] },
    // ── every way's places (26 Nov 2026, world plan phase 4): Open Road's six and Open Water's two, copied in, so the place the Director picks also says the way, and a build whose world fails still has a place of its way ──
    track: { name: 'Race track', medium: 'road', gate: 'posts', hazards: ['cone', 'tyres'], hazCols: [['#F4701F'], ['B']],
      far: { kind: 'sky', line: 'hills', cols: ['#8CC487', '#62A867'] },
      ground: { field: '#57A85C', road: '#3B4150', kerb: ['B', '#FFFFFF'], lanes: { col: '#FFFFFF', a: 0.62, len: 3.4, every: 8, w: 0.035 }, bands: [[0.15, 0.95, '#6DBB6A'], [0.95, 1.02, '#C9CED8']], specks: { col: '#FFFFFF', a: 0.1 } },
      walls: [{ off: 1.02, h: 66, bay: 4, style: 'boards' }],
      rows: [{ art: 'pennant', cols: ['B'], off: 1.25, gap: 12, at: 2 }, { art: 'stand', cols: ['A', 'B'], off: 2.7, gap: 17, at: 6, flip: true }, { art: 'tree', alt: 'pine', cols: ['#3E9B57'], off: 4.7, gap: 9, at: 1 }, { art: 'block', cols: ['#B9C7DB'], off: 6.8, gap: 13, at: 4 }] },
    // a street of homes and shops (D23): tarmac, a pavement behind a plain kerb, garden hedges, lamps and post boxes, a zebra crossing now and then
    street: { name: 'Town street', medium: 'road', gate: 'posts', hazards: ['bin', 'bar'], hazCols: [['#3F8F5E'], ['#F4701F']],
      far: { kind: 'sky', line: 'city', cols: ['#A9B9D2', '#8EA3C2'] },
      ground: { field: '#62AE62', road: '#454B5A', kerb: ['#E1E5EC', '#E1E5EC'], kerbW: 0.09, lanes: { col: '#FFFFFF', a: 0.7, len: 2.4, every: 6, w: 0.03 }, crossing: { every: 44, len: 2.4 }, bands: [[0.09, 0.8, '#C3C9D4'], [0.8, 0.86, '#AEB5C2']], specks: { col: '#FFFFFF', a: 0.08 } },
      walls: [{ off: 0.86, h: 40, bay: 5, style: 'bank' }],
      rows: [{ art: 'lamp', alt: 'mailbox', cols: ['#FFE9A8'], altCols: ['B'], off: 0.45, gap: 8, at: 2 }, { art: 'house', alt: 'shop', cols: ['#F5EDE0', 'A'], altCols: ['#EFE6D8', 'B'], off: 1.95, gap: 8, at: 5, k: 1.3, flip: true }, { art: 'tree', alt: 'bush', cols: ['#3E9B57'], altCols: ['#4FA862'], off: 3.9, gap: 7, at: 1 }, { art: 'block', cols: ['#B9C7DB'], off: 6.2, gap: 12, at: 4 }] },
    snow: { name: 'Snow trail', medium: 'road', gate: 'posts', hazards: ['snowman', 'snowlog'], hazCols: [['B'], []], air: 'snow',
      far: { kind: 'sky', line: 'mountains', cols: ['#AFC6E4', '#D5E3F4'] },
      ground: { field: '#EAF3FC', road: '#D5E4F4', lanes: { col: '#9DBBDC', a: 0.7, len: 8, every: 8, w: 0.02 }, grooves: { col: '#B4CBE6', a: 0.6 }, bands: [[0, 0.3, '#F7FBFF']], specks: { col: '#9DBBDC', a: 0.18 } },
      walls: [{ off: 0.3, h: 46, bay: 5, style: 'snowbank' }],
      rows: [{ art: 'pennant', cols: ['B'], alt: 'pennant', altCols: ['A'], off: 0.1, gap: 8, at: 0, k: 0.6 }, { art: 'snowpine', cols: ['#2F7F5A'], off: 1.25, gap: 6.5, at: 2 }, { art: 'cabin', alt: 'snowpine', cols: ['B'], altCols: ['#2F7F5A'], off: 2.9, gap: 13, at: 5, flip: true }, { art: 'snowpine', cols: ['#28704E'], off: 4.8, gap: 7, at: 1, k: 1.25 }] },
    desert: { name: 'Desert trail', medium: 'road', gate: 'posts', hazards: ['stone', 'log'], hazCols: [['#B9653C'], []], air: 'dust',
      far: { kind: 'sky', line: 'mesas', cols: ['#DB8E5E', '#C6723F'], sun: 1.5 },
      ground: { field: '#E0AE68', road: '#EDCD96', lanes: { col: '#FFF6DE', a: 0.6, len: 1.2, every: 6, w: 0.05 }, edge: { col: '#C2915A', w: 0.06 }, bands: [[0, 0.4, '#D9A862']], grooves: { col: '#D4B079', a: 0.55 }, specks: { col: '#B98548', a: 0.2 } },
      walls: [],
      rows: [{ art: 'cactus', alt: 'bush', cols: ['#4FA35B'], altCols: ['#A9B45F'], off: 0.75, gap: 9, at: 1 }, { art: 'rock', cols: ['#C4683F'], off: 1.9, gap: 11, at: 5, flip: true }, { art: 'cactus', cols: ['#45954F'], off: 3.3, gap: 13, at: 8, k: 1.2 }, { art: 'mesa', cols: ['#C8703F'], off: 5.6, gap: 15, at: 3 }] },
    living: { name: 'Living room', medium: 'road', gate: 'hanging', hazards: ['blocks', 'ottoman'], hazCols: [['A', 'B'], ['B']], indoor: true, lights: [0], haze: '#FFF6E6',
      far: { kind: 'room', wall: '#F3E9D8', ceil: '#FBF7F0', end: '#EBDDC6', light: '#FFF2C8', feature: 'window' },
      ground: { field: '#C89B69', road: 'rug', kerb: ['A', 'A'], lanes: { col: 'A', a: 0.34, len: 2, every: 4, w: 0.04 }, boards: { col: '#A67A4E', a: 0.55, every: 0.42, seam: 7 } },
      walls: [{ off: 1.3, h: CEIL, bay: 6, style: 'room' }],
      rows: [{ art: 'plant', cols: ['B'], off: 0.42, gap: 12, at: 3 }, { art: 'sofa', alt: 'bookshelf', cols: ['A'], altCols: ['#B98A5E'], off: 0.82, gap: 12, at: 9 }, { art: 'floorlamp', cols: ['#FFF3D6'], off: 0.5, gap: 24, at: 15 }] },
    aisle: { name: 'Supermarket', medium: 'road', gate: 'hanging', hazards: ['wetsign', 'pallet'], hazCols: [[], []], indoor: true, lights: [-0.9, 0.9], haze: '#FFFFFF',
      far: { kind: 'room', wall: '#EDF0F5', ceil: '#F7F9FC', end: '#DCE3EE', light: '#FFFFFF', feature: 'sign' },
      ground: { field: '#E6EAF0', road: '#F3F5F8', kerb: ['A', 'A'], kerbW: 0.05, lanes: { col: 'B', a: 0.9, len: 2.4, every: 6, w: 0.035 }, tiles: { col: '#C3CCD9', a: 0.75, every: 0.5, seam: 3 } },
      walls: [{ off: 0.5, h: CEIL, bay: 4, style: 'aisle' }],
      rows: [{ art: 'promo', cols: ['B', 'A'], off: 0.16, gap: 18, at: 7 }, { art: 'hangsign', cols: ['A'], off: -0.5, gap: 13, at: 4, lift: 610 }] },
    river: { name: 'River', medium: 'water', gate: 'posts', hazards: ['buoy', 'log'], hazCols: [['#E5383B'], []],
      far: { kind: 'sky', line: 'hills', cols: ['#5DA86A', '#3E8650'] },
      ground: { field: '#5DB06A', road: '#2B7F97', floats: ['#FFFFFF', 'B'], bands: [[0, 1.16, '#4FA9B8'], [1.16, 1.3, '#E8D9A8']], glints: 0.2, specks: { col: '#FFFFFF', a: 0.1 } },
      walls: [{ off: 1.3, h: 30, bay: 5, style: 'bank' }],
      rows: [{ art: 'lamp', cols: ['B'], off: 0.62, gap: 20, at: 0 }, { art: 'reeds', cols: [], off: 1.02, gap: 5, at: 1, flip: true }, { art: 'tree', alt: 'pine', cols: ['#3E9B57'], altCols: ['#35875A'], off: 1.95, gap: 8, at: 3 }, { art: 'house', alt: 'tree', cols: ['#F5ECDA', 'B'], altCols: ['#3E9B57'], off: 3.3, gap: 14, at: 5, flip: true }, { art: 'hill', cols: ['#4F9E5C'], off: 5.7, gap: 12, at: 8 }] },
    sea: { name: 'Open sea', medium: 'water', gate: 'posts', hazards: ['buoy', 'reef'], hazCols: [['#E5383B'], []],
      far: { kind: 'sky', line: 'sea', cols: ['#2C86C8'] },
      ground: { field: '#2D88CC', road: '#2377B8', floats: ['#FFFFFF', 'B'], bands: [], glints: 0.26, waves: true },
      walls: [],
      rows: [{ art: 'buoy', cols: ['B'], off: 0.1, gap: 8, at: 0, k: 0.42 }, { art: 'rock', cols: ['#6A7284'], off: 1.05, gap: 13, at: 4 }, { art: 'sail', cols: ['B'], off: 2.0, gap: 19, at: 9, flip: true }, { art: 'island', cols: ['#F0E0B0'], off: 3.6, gap: 17, at: 2 }, { art: 'island', alt: 'light', cols: ['#F0E0B0'], altCols: ['B'], off: 6.4, gap: 15, at: 10 }] },
  };
  const PLACE_ORDER = ['deal', 'city', 'clouds', 'track', 'street', 'snow', 'desert', 'living', 'aisle', 'river', 'sea'], PLACE_DEFAULT = 'deal';

  let RIDE_W = MEDIUM.rideW; const RUNNER_W = 212, ITEM = 156, PILL = { x: 566, y: 65 };
  const BAR = { x: 26, y: 134, w: 566, h: 14 };

  function hexToRgb(hex) { const m = String(hex).match(/^#?([0-9a-f]{6})$/i); if (!m) return [45, 108, 223]; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const hexToNum = (hex) => { const [r, g, b] = hexToRgb(hex); return (r << 16) | (g << 8) | b; };
  const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const mixHex = (hex, to, t) => { const a = hexToRgb(hex), b = hexToRgb(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const rgbaOf = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };
  const lumOf = (hex) => { const [r, g, b] = hexToRgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function textureNativeDims(scene, key) { try { const f = scene.textures.get(key).get(); return { w: f.width, h: f.height }; } catch { return { w: 0, h: 0 }; } }

  /**
   * What is drawn in code, on a 2D canvas, each at twice its size on the stage. Lit from the upper left; shade goes
   * toward navy, never black, so a white brand colour still reads as a white solid (the fleet's lit-solids rule).
   */
  const NAVY = '#0B1220';
  const lt = (h, k) => mixHex(h, '#FFFFFF', k), sh = (h, k) => mixHex(h, NAVY, k);
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  const soft = (ctx, x, y, r, c) => { const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r); g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.55, c); g.addColorStop(1, mixHex(c, '#9FB4DC', 0.32)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };   // a ball of cloud or snow: no dark rim
  const sideGrad = (ctx, x0, x1, col, a = 0.25, b = 0.25) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, lt(col, a)); g.addColorStop(0.5, col); g.addColorStop(1, sh(col, b)); return g; };   // lit on the left, shaded on the right
  const ball = (ctx, x, y, r, col) => { const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r); g.addColorStop(0, lt(col, 0.55)); g.addColorStop(0.5, col); g.addColorStop(1, sh(col, 0.34)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const RoadArt = {
    /** The far end of a place. Outdoors: the sky in the background's colour, a low sun, the place's skyline. In a room:
     *  its ceiling, its far wall and the light at the end of it (the lights that run along the ceiling move, so the
     *  game draws those each frame). */
    far(P, PL, accent) {
      const { ctx, W, H, hi, lo } = P, f = PL.far, dark = lumOf(P.color) < 0.22;
      if (f.kind === 'room') {
        const yc = (s) => HY - (CEIL - (BY - HY)) * s, sF = 9 / (9 + 76), hw = (ROAD + PL.walls[0].off) * LANE * sF, x = W / 2;
        const g = ctx.createLinearGradient(0, 0, 0, HY); g.addColorStop(0, sh(f.ceil, 0.1)); g.addColorStop(1, f.ceil); ctx.fillStyle = g; ctx.fillRect(0, 0, W, HY + 2);
        ctx.fillStyle = f.end; ctx.fillRect(x - hw, yc(sF), hw * 2, HY + (BY - HY) * sF - yc(sF));
        if (f.feature === 'window') { ctx.fillStyle = '#CDE9FF'; ctx.fillRect(x - hw * 0.5, yc(sF) + 6, hw, 22); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x - 1, yc(sF) + 6, 2, 22); } else { ctx.fillStyle = accent; ctx.fillRect(x - hw * 0.7, yc(sF) + 5, hw * 1.4, 10); }
        const gl = ctx.createRadialGradient(x, HY, 2, x, HY, 150); gl.addColorStop(0, rgbaOf(f.light, 0.9)); gl.addColorStop(1, rgbaOf(f.light, 0)); ctx.fillStyle = gl; ctx.fillRect(0, HY - 150, W, 300);
        ctx.fillStyle = PL.ground.field; ctx.fillRect(0, HY, W, H - HY); P.grain(0.01); return;
      }
      const low = hi(dark ? 0.44 : 0.62), g = ctx.createLinearGradient(0, 0, 0, HY); g.addColorStop(0, lo(dark ? 0.1 : 0.05)); g.addColorStop(1, low); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      P.glow(W * 0.73, HY - 120, W * 0.42 * (f.sun || 1), '#FFFFFF', 0.55); P.glow(W * 0.73, HY - 120, W * 0.1, '#FFFFFF', 0.5);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, HY + 2); ctx.clip();
      const ridge = (base, amp, ph, fq, col, shape) => { ctx.beginPath(); ctx.moveTo(0, HY + 2);
        for (let x = 0; x <= W; x += shape === 'city' ? 22 : shape === 'mesas' ? 40 : shape === 'mountains' ? 26 : 12) { let y;
          if (shape === 'city') { y = HY - base - amp * (0.25 + rnd(Math.floor(x / 22) + ph * 7)); ctx.lineTo(x, y); ctx.lineTo(x + 22, y); continue; }
          if (shape === 'mesas') { const k = rnd(Math.floor(x / 120) + ph); y = HY - base - (k > 0.45 ? amp * (0.5 + k * 0.5) : amp * 0.12); ctx.lineTo(x, y); continue; }
          if (shape === 'mountains') { const k = Math.abs(((x * fq * 3 + ph) % 2) - 1); y = HY - base - amp * (0.3 + 0.7 * k) - amp * 0.2 * rnd(Math.floor(x / 26)); ctx.lineTo(x, y); continue; }
          y = HY - base - amp * (0.5 + 0.5 * Math.sin(x * fq + ph)) - amp * 0.35 * Math.sin(x * fq * 2.6 + ph * 2); ctx.lineTo(x, y); }
        ctx.lineTo(W, HY + 2); const gg = ctx.createLinearGradient(0, HY - base - amp * 1.4, 0, HY); gg.addColorStop(0, lt(col, shape === 'mountains' ? 0.5 : 0.16)); gg.addColorStop(shape === 'mountains' ? 0.45 : 1, col); gg.addColorStop(1, col); ctx.fillStyle = gg; ctx.fill(); };
      if (f.line === 'sea') { ctx.fillStyle = mixHex(f.cols[0], low, 0.5); ctx.fillRect(0, HY - 6, W, 8); for (const [x, w] of [[90, 120], [380, 80], [560, 150]]) { ctx.fillStyle = mixHex('#3E9B57', low, 0.45); ctx.beginPath(); ctx.ellipse(x, HY - 4, w / 2, 12, 0, Math.PI, 0); ctx.fill(); } }
      else { ridge(46, f.line === 'city' ? 70 : 38, 0.6, 0.008, mixHex(f.cols[0], low, 0.45), f.line); ridge(14, f.line === 'city' ? 44 : 24, 2.4, 0.013, mixHex(f.cols[1] || f.cols[0], low, 0.2), f.line); }
      ctx.restore();
      ctx.fillStyle = PL.ground.field; ctx.fillRect(0, HY, W, H - HY);   // under the field's own picture
      P.grain(0.01);
    },
    /** A cloud: a lit top, a cooler foot. */
    cloud(ctx) {
      const g = ctx.createLinearGradient(0, 6, 0, 70); g.addColorStop(0, 'rgba(255,255,255,0.94)'); g.addColorStop(1, 'rgba(226,236,255,0.72)'); ctx.fillStyle = g; ctx.beginPath();
      ctx.arc(46, 44, 22, 0, 7); ctx.arc(86, 34, 30, 0, 7); ctx.arc(128, 44, 23, 0, 7); ctx.fill(); rr(ctx, 26, 42, 122, 24, 12); ctx.fill();
    },
    /** The field from the horizon down: light where it meets the sky, the colour, then shade at the foot. */
    field(ctx, w, h, hex) {
      const dark = lumOf(hex) < 0.22, g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, lt(hex, dark ? 0.3 : 0.24)); g.addColorStop(0.3, dark ? lt(hex, 0.16) : lt(hex, 0.04)); g.addColorStop(1, dark ? lt(hex, 0.04) : mixHex(hex, '#000000', 0.2));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    },
    warn(ctx) { const r = 40; ctx.translate(48, 48); ctx.rotate(Math.PI / 4); rr(ctx, -r * 0.72, -r * 0.72, r * 1.44, r * 1.44, r * 0.2); ctx.fillStyle = '#FFD21F'; ctx.fill(); ctx.lineWidth = r * 0.12; ctx.strokeStyle = '#1B1F33'; ctx.stroke(); ctx.rotate(-Math.PI / 4); ctx.fillStyle = '#1B1F33'; ctx.font = `700 ${r * 1.15}px Geomanist, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, 2); },
    glow(ctx, col) { const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 126); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(0.4, rgbaOf(col, 0.45)); g.addColorStop(1, rgbaOf(col, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256); },
    shadow(ctx) { const g = ctx.createRadialGradient(64, 16, 2, 64, 16, 62); g.addColorStop(0, 'rgba(8,14,30,.42)'); g.addColorStop(1, 'rgba(8,14,30,0)'); ctx.save(); ctx.translate(0, 16); ctx.scale(1, 0.25); ctx.translate(0, -16); ctx.fillStyle = g; ctx.fillRect(0, -200, 128, 432); ctx.restore(); },
    ring(ctx) {
      ctx.translate(110, 110);
      for (let ray = 0; ray < 12; ray++) {
        ctx.rotate(Math.PI / 6);
        const len = ray % 2 ? 79 : 106;
        const ramp = ctx.createLinearGradient(25, 0, len, 0);
        ramp.addColorStop(0, '#fffad2'); ramp.addColorStop(1, 'rgba(255,211,63,0)');
        ctx.fillStyle = ramp; ctx.beginPath(); ctx.moveTo(22,-6); ctx.lineTo(len,0); ctx.lineTo(22,6); ctx.fill();
      }
    },
    tag(ctx, col, text, font) { rr(ctx, 4, 4, 152, 72, 36); ctx.fillStyle = col; ctx.fill(); ctx.fillStyle = lumOf(col) > 0.6 ? '#1B1F33' : '#fff'; ctx.font = `700 46px '${font || 'Geomanist'}', system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 80, 43, 136); },
    tuft(ctx) { const g = ctx.createRadialGradient(64, 16, 2, 64, 16, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.save(); ctx.translate(0, 16); ctx.scale(1, 0.25); ctx.translate(0, -16); ctx.fillStyle = g; ctx.fillRect(0, -200, 128, 432); ctx.restore(); },
    puff(ctx) { const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 23); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 48, 48); },
    haze(ctx, col) { const g = ctx.createLinearGradient(0, 0, 0, 94); g.addColorStop(0, rgbaOf(col, 0)); g.addColorStop(0.36, rgbaOf(col, 0.7)); g.addColorStop(1, rgbaOf(col, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, 16, 94); },
    vig(ctx) { const g = ctx.createRadialGradient(160, 270, 120, 160, 270, 310); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 320, 480); },
    /** the finish: a banner in the gate's colour, a white plate, the logo fitted to it. It stands on two posts, hangs
     *  from a ceiling by two wires, or is held up by two balloons: the place says which. */
    arch(ctx, col, logo, style) {                        // 512 x 640, its foot at (256, 640): tall, so its sign sits high when the road stops in front of it
      const w = 500, x = 256, y = 640, h = w * 1.2, bh = w * 0.3, top = style === 'hanging' || style === 'balloons' ? 150 : y - h - bh * 0.1;
      if (style === 'balloons') for (const sx of [-1, 1]) { const bx = x + sx * w * 0.36; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, 104); ctx.lineTo(x + sx * w * 0.4, top + 6); ctx.stroke(); ball(ctx, bx, 62, 46, sx < 0 ? col : lt(col, 0.5)); }
      else if (style === 'hanging') for (const sx of [-1, 1]) { ctx.strokeStyle = 'rgba(120,130,150,.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + sx * w * 0.4, 0); ctx.lineTo(x + sx * w * 0.4, top + 6); ctx.stroke(); }
      else for (const sx of [-1, 1]) { const px = x + sx * w * 0.47; ctx.fillStyle = '#fff'; ctx.fillRect(px - w * 0.03, y - h, w * 0.06, h); ctx.fillStyle = 'rgba(11,18,32,.16)'; ctx.fillRect(px, y - h, w * 0.03, h); }
      const g2 = ctx.createLinearGradient(0, top, 0, top + bh); g2.addColorStop(0, lt(col, 0.2)); g2.addColorStop(1, sh(col, 0.16));
      rr(ctx, x - w / 2, top, w, bh, bh * 0.2); ctx.fillStyle = g2; ctx.fill(); rr(ctx, x - w * 0.46, top + bh * 0.08, w * 0.92, bh * 0.84, bh * 0.16); ctx.fillStyle = '#fff'; ctx.fill();
      const lw = logo && (logo.naturalWidth || logo.width), lh = logo && (logo.naturalHeight || logo.height);
      if (lw && lh) { const bw = w * 0.8, bb = bh * 0.6, k = Math.min(bw / lw, bb / lh); try { ctx.drawImage(logo, x - lw * k / 2, top + bh / 2 - lh * k / 2, lw * k, lh * k); } catch (e) { /* a tainted logo: the plate stays blank */ } }
    },
    /* ── the painters the three Open templates began with ── */
    cone(ctx, col) {                                     // 200 x 230, its foot at (100, 218)
      const x = 100, y = 218, s = 2;
      ctx.fillStyle = sh(col, 0.3); ctx.beginPath(); ctx.ellipse(x, y - 4 * s, 42 * s, 12 * s, 0, 0, 7); ctx.fill();
      const g = ctx.createLinearGradient(x - 30 * s, 0, x + 30 * s, 0); g.addColorStop(0, lt(col, 0.32)); g.addColorStop(0.45, col); g.addColorStop(1, sh(col, 0.36));
      ctx.beginPath(); ctx.moveTo(x - 30 * s, y - 8 * s); ctx.quadraticCurveTo(x, y + 2 * s, x + 30 * s, y - 8 * s); ctx.lineTo(x + 7 * s, y - 98 * s); ctx.quadraticCurveTo(x, y - 104 * s, x - 7 * s, y - 98 * s); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.fillRect(x - 40 * s, y - 62 * s, 80 * s, 17 * s); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x - 16 * s, y - 104 * s, 7 * s, 104 * s); ctx.restore();
    },
    bar(ctx, col) {                                      // 260 x 190, its foot at (130, 180)
      const x = 130, y = 180, s = 2, w = 116 * s;
      for (const sx of [-1, 1]) { ctx.fillStyle = '#E9EDF5'; ctx.fillRect(x + sx * w * 0.42 - 4 * s, y - 62 * s, 8 * s, 62 * s); ctx.fillStyle = 'rgba(11,18,32,.18)'; ctx.fillRect(x + sx * w * 0.42, y - 62 * s, 4 * s, 62 * s); }
      ctx.save(); rr(ctx, x - w / 2, y - 86 * s, w, 36 * s, 8 * s); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(x - w / 2, y - 86 * s, w, 36 * s);
      ctx.fillStyle = col; for (let i = -3; i < 8; i++) { ctx.beginPath(); const bx = x - w / 2 + i * 26 * s; ctx.moveTo(bx, y - 50 * s); ctx.lineTo(bx + 13 * s, y - 50 * s); ctx.lineTo(bx + 30 * s, y - 86 * s); ctx.lineTo(bx + 17 * s, y - 86 * s); ctx.fill(); }
      const g = ctx.createLinearGradient(0, y - 86 * s, 0, y - 50 * s); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(11,18,32,.24)'); ctx.fillStyle = g; ctx.fillRect(x - w / 2, y - 86 * s, w, 36 * s); ctx.restore();
    },
    lamp(ctx, col) {                                     // 136 x 340, its foot at (68, 332)
      const x = 68, y = 332, s = 2;
      ctx.fillStyle = '#fff'; ctx.fillRect(x - 3 * s, y - 120 * s, 6 * s, 120 * s); ctx.fillStyle = 'rgba(11,18,32,.16)'; ctx.fillRect(x, y - 120 * s, 3 * s, 120 * s);
      const g = ctx.createRadialGradient(x, y - 138 * s, 2 * s, x, y - 138 * s, 32 * s); g.addColorStop(0, rgbaOf(col, 0.55)); g.addColorStop(1, rgbaOf(col, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, 136, 130);
      ball(ctx, x, y - 138 * s, 24 * s, lt(col, 0.35));
    },
    bush(ctx, col) {                                     // 240 x 170, its foot at (120, 164)
      const x = 120, y = 164, s = 2;
      ball(ctx, x - 26 * s, y - 26 * s, 28 * s, col); ball(ctx, x + 24 * s, y - 24 * s, 26 * s, col); ball(ctx, x, y - 46 * s, 36 * s, lt(col, 0.08));
    },
    /** the water's hazards: a striped channel buoy in a ring of foam (the cone's place), a floating log (the barrier's) */
    buoy(ctx, col) {                                     // 200 x 230, its foot at (100, 218)
      const x = 100, y = 218, s = 2;
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(x, y - 6 * s, 50 * s, 13 * s, 0, 0, 7); ctx.fill();
      const g2 = ctx.createLinearGradient(x - 28 * s, 0, x + 28 * s, 0); g2.addColorStop(0, lt(col, 0.32)); g2.addColorStop(0.45, col); g2.addColorStop(1, sh(col, 0.36));
      ctx.beginPath(); ctx.moveTo(x - 27 * s, y - 10 * s); ctx.quadraticCurveTo(x, y - 2 * s, x + 27 * s, y - 10 * s); ctx.lineTo(x + 15 * s, y - 72 * s); ctx.lineTo(x - 15 * s, y - 72 * s); ctx.closePath(); ctx.fillStyle = g2; ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.fillRect(x - 40 * s, y - 52 * s, 80 * s, 16 * s); ctx.restore();
      ctx.fillStyle = '#E9EDF5'; ctx.fillRect(x - 3 * s, y - 94 * s, 6 * s, 24 * s); ball(ctx, x, y - 99 * s, 9 * s, '#FFD21F');
    },
    log(ctx) {                                           // 260 x 190, its foot at (130, 180)
      const x = 130, y = 180, s = 2, w = 116 * s;
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(x, y - 8 * s, w * 0.56, 12 * s, 0, 0, 7); ctx.fill();
      const g2 = ctx.createLinearGradient(0, y - 46 * s, 0, y - 10 * s); g2.addColorStop(0, '#C89057'); g2.addColorStop(0.5, '#9A6534'); g2.addColorStop(1, '#5E3A1D'); rr(ctx, x - w / 2, y - 46 * s, w, 34 * s, 17 * s); ctx.fillStyle = g2; ctx.fill();
      ctx.fillStyle = '#E2B985'; ctx.beginPath(); ctx.ellipse(x - w / 2 + 12 * s, y - 29 * s, 9 * s, 15 * s, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(94,58,29,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x - w / 2 + 12 * s, y - 29 * s, 5 * s, 9 * s, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.22)'; rr(ctx, x - w / 2 + 28 * s, y - 43 * s, w - 44 * s, 5 * s, 3 * s); ctx.fill();
    },
    /** the sky's hazard: a dark storm cloud with a bolt (wide = the barrier's place) */
    storm(ctx, wide, col = '#5A6377') {
      const W2 = wide ? 260 : 200, H2 = wide ? 190 : 230, cx = W2 / 2, cy = H2 * 0.46, c1 = col, c2 = lt(col, 0.14);
      ball(ctx, cx - W2 * 0.24, cy + 10, W2 * 0.2, c1); ball(ctx, cx + W2 * 0.24, cy + 12, W2 * 0.19, c1); ball(ctx, cx, cy - 8, W2 * 0.27, c2); ctx.fillStyle = sh(col, 0.16); rr(ctx, cx - W2 * 0.36, cy + 10, W2 * 0.72, W2 * 0.16, W2 * 0.08); ctx.fill();
      ctx.fillStyle = '#FFD21F'; ctx.beginPath(); const bx = cx, by = cy + W2 * 0.2; ctx.moveTo(bx + 6, by); ctx.lineTo(bx - 16, by + 38); ctx.lineTo(bx - 2, by + 38); ctx.lineTo(bx - 12, by + 70); ctx.lineTo(bx + 20, by + 26); ctx.lineTo(bx + 5, by + 26); ctx.lineTo(bx + 16, by); ctx.closePath(); ctx.fill();
    },
    /** beside the road, lit from the upper left: a round tree, a pine, a house, a shop with an awning, two far blocks */
    tree(ctx, col) {                                     // 300 x 420, its foot at (150, 412)
      const x = 150, y = 412, g = ctx.createLinearGradient(x - 15, 0, x + 15, 0); g.addColorStop(0, sh(col, 0.3)); g.addColorStop(1, sh(col, 0.62)); ctx.fillStyle = g; rr(ctx, x - 15, y - 180, 30, 180, 8); ctx.fill();
      ball(ctx, x - 64, y - 196, 72, sh(col, 0.08)); ball(ctx, x + 64, y - 204, 68, sh(col, 0.12)); ball(ctx, x, y - 286, 102, col); ball(ctx, x - 16, y - 214, 58, lt(col, 0.08));
    },
    pine(ctx, col) {                                     // 300 x 420, its foot at (150, 412)
      const x = 150, y = 412; ctx.fillStyle = sh(col, 0.55); ctx.fillRect(x - 12, y - 70, 24, 70);
      for (let i = 0; i < 3; i++) { const w = 120 - i * 26, by = y - 60 - i * 92, g = ctx.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, lt(col, 0.3)); g.addColorStop(0.5, col); g.addColorStop(1, sh(col, 0.32)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w, by); ctx.quadraticCurveTo(x, by + 22, x + w, by); ctx.lineTo(x, by - 150); ctx.closePath(); ctx.fill(); }
    },
    house(ctx, wall, roof) {                             // 440 x 400, its foot at (220, 392)
      const x = 220, y = 392, w = 300, h = 180, g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, lt(wall, 0.25)); g.addColorStop(1, sh(wall, 0.2)); ctx.fillStyle = g; rr(ctx, x - w / 2, y - h, w, h, 6); ctx.fill();
      const g2 = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g2.addColorStop(0, lt(roof, 0.3)); g2.addColorStop(0.5, roof); g2.addColorStop(1, sh(roof, 0.28)); ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(x - w / 2 - 26, y - h + 8); ctx.lineTo(x - w * 0.22, y - h - 128); ctx.lineTo(x + w * 0.22, y - h - 128); ctx.lineTo(x + w / 2 + 26, y - h + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(11,18,32,.16)'; ctx.fillRect(x - w / 2, y - h + 8, w, 12);
      ctx.fillStyle = sh(wall, 0.6); rr(ctx, x - 24, y - 96, 48, 96, 6); ctx.fill();
      for (const sx of [-1, 1]) { rr(ctx, x + sx * 92 - 30, y - 134, 60, 56, 6); ctx.fillStyle = '#EAF4FF'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(x + sx * 92 - 24, y - 128, 18, 44); }
    },
    shop(ctx, wall, col) {                               // 440 x 400, its foot at (220, 392)
      const x = 220, y = 392, w = 320, h = 236, g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, lt(wall, 0.25)); g.addColorStop(1, sh(wall, 0.2)); ctx.fillStyle = g; rr(ctx, x - w / 2, y - h, w, h, 8); ctx.fill();
      ctx.fillStyle = sh(wall, 0.34); ctx.fillRect(x - w / 2, y - h + 8, w, 46); ctx.fillStyle = '#fff'; rr(ctx, x - 96, y - h + 16, 192, 30, 8); ctx.fill();
      const n = 8, sw = (w + 24) / n; for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? '#FFFFFF' : col; ctx.fillRect(x - w / 2 - 12 + i * sw, y - h + 54, sw + 0.5, 42); }
      const g3 = ctx.createLinearGradient(0, y - h + 54, 0, y - h + 96); g3.addColorStop(0, 'rgba(255,255,255,.3)'); g3.addColorStop(1, 'rgba(11,18,32,.22)'); ctx.fillStyle = g3; ctx.fillRect(x - w / 2 - 12, y - h + 54, w + 24, 42);
      ctx.fillStyle = '#EAF4FF'; rr(ctx, x - w / 2 + 22, y - 122, w * 0.5, 86, 6); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(x - w / 2 + 30, y - 116, 26, 74);
      ctx.fillStyle = sh(wall, 0.6); rr(ctx, x + 56, y - 112, 62, 112, 6); ctx.fill();
    },
    block(ctx, col) {                                    // 440 x 640, its foot at (220, 632)
      const x = 220, y = 632;
      for (const [dx, w, h, k] of [[70, 170, 430, 0.14], [-60, 200, 580, 0]]) { const c = sh(col, k), g = ctx.createLinearGradient(x + dx - w / 2, 0, x + dx + w / 2, 0); g.addColorStop(0, lt(c, 0.25)); g.addColorStop(1, sh(c, 0.22)); ctx.fillStyle = g; rr(ctx, x + dx - w / 2, y - h, w, h, 8); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.5)'; const rows = Math.floor((h - 60) / 56); for (let r = 0; r < rows; r++) for (let c2 = 0; c2 < 3; c2++) ctx.fillRect(x + dx - w / 2 + 22 + c2 * (w - 74) / 2, y - h + 30 + r * 56, 30, 30); }
    },
    /** on the banks and in the shallows, lit from the upper left: a palm, a hut on stilts, a moored sailing boat, a green hill, a lighthouse */
    palm(ctx, col) {                                     // 320 x 440, its foot at (160, 432)
      const x = 160, y = 432, tx = x + 30, ty = y - 318;
      ctx.lineCap = 'round'; ctx.strokeStyle = '#8A6240'; ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(x - 10, y - 10); ctx.quadraticCurveTo(x - 26, y - 180, tx, ty); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x - 16, y - 14); ctx.quadraticCurveTo(x - 33, y - 180, tx - 6, ty + 4); ctx.stroke();
      for (const [a, len, k] of [[-2.7, 120, 0.2], [-0.45, 124, 0.26], [-2.1, 112, 0.06], [-1.05, 116, 0.1], [3.02, 104, 0.3], [0.12, 106, 0.34], [-1.57, 96, 0]]) { ctx.save(); ctx.translate(tx, ty); ctx.rotate(a); const g = ctx.createLinearGradient(0, -22, 0, 22); g.addColorStop(0, lt(col, 0.3 - k * 0.5)); g.addColorStop(1, sh(col, 0.1 + k)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -34, len, 8); ctx.quadraticCurveTo(len * 0.5, 14, 0, 0); ctx.fill(); ctx.restore(); }
      ball(ctx, tx - 8, ty + 10, 13, '#7A4E2A'); ball(ctx, tx + 12, ty + 12, 12, '#7A4E2A');
    },
    hut(ctx, wall, roof) {                               // 440 x 400, its foot at (220, 392)
      const x = 220, y = 392, w = 230, h = 130, by = y - 70;
      ctx.fillStyle = '#7A5636'; for (const dx of [-90, -30, 30, 90]) ctx.fillRect(x + dx - 7, by - 4, 14, 74);
      const g0 = ctx.createLinearGradient(0, by - 16, 0, by + 4); g0.addColorStop(0, '#C89A66'); g0.addColorStop(1, '#8A6240'); ctx.fillStyle = g0; rr(ctx, x - w / 2 - 24, by - 16, w + 48, 20, 6); ctx.fill();
      const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, lt(wall, 0.2)); g.addColorStop(1, sh(wall, 0.22)); ctx.fillStyle = g; ctx.fillRect(x - w / 2, by - 16 - h, w, h);
      ctx.fillStyle = sh(wall, 0.6); rr(ctx, x - 22, by - 16 - 84, 44, 84, 6); ctx.fill(); for (const sx of [-1, 1]) { ctx.fillStyle = '#EAF4FF'; rr(ctx, x + sx * 74 - 22, by - 16 - 92, 44, 40, 5); ctx.fill(); }
      const ry = by - 16 - h, g2 = ctx.createLinearGradient(x - 160, 0, x + 160, 0); g2.addColorStop(0, lt(roof, 0.28)); g2.addColorStop(0.5, roof); g2.addColorStop(1, sh(roof, 0.3)); ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(x - w / 2 - 44, ry + 14); ctx.quadraticCurveTo(x - 40, ry - 60, x, ry - 136); ctx.quadraticCurveTo(x + 40, ry - 60, x + w / 2 + 44, ry + 14); ctx.closePath(); ctx.fill();
    },
    sail(ctx, col) {                                     // 300 x 380, its foot at (150, 372)
      const x = 150, y = 372;
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(x, y - 8, 124, 14, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#E9EDF5'; ctx.fillRect(x - 4, y - 340, 8, 300);
      const g = ctx.createLinearGradient(x, 0, x + 120, 0); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#D5DEEE'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + 8, y - 334); ctx.quadraticCurveTo(x + 96, y - 190, x + 118, y - 76); ctx.lineTo(x + 8, y - 76); ctx.closePath(); ctx.fill();
      const g1 = ctx.createLinearGradient(x - 90, 0, x, 0); g1.addColorStop(0, lt(col, 0.3)); g1.addColorStop(1, sh(col, 0.12)); ctx.fillStyle = g1; ctx.beginPath(); ctx.moveTo(x - 8, y - 300); ctx.quadraticCurveTo(x - 70, y - 180, x - 92, y - 76); ctx.lineTo(x - 8, y - 76); ctx.closePath(); ctx.fill();
      const g2 = ctx.createLinearGradient(0, y - 62, 0, y - 6); g2.addColorStop(0, '#FFFFFF'); g2.addColorStop(1, '#C9D3E6'); ctx.beginPath(); ctx.moveTo(x - 128, y - 62); ctx.lineTo(x + 128, y - 62); ctx.quadraticCurveTo(x + 104, y - 6, x + 70, y - 6); ctx.lineTo(x - 70, y - 6); ctx.quadraticCurveTo(x - 104, y - 6, x - 128, y - 62); ctx.closePath(); ctx.fillStyle = g2; ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = col; ctx.fillRect(x - 130, y - 50, 260, 10); ctx.restore();
    },
    hill(ctx, col) {                                     // 520 x 420, its foot at (260, 412)
      const x = 260, y = 412, g = ctx.createLinearGradient(x - 240, y - 300, x + 200, y); g.addColorStop(0, lt(col, 0.32)); g.addColorStop(0.5, col); g.addColorStop(1, sh(col, 0.3)); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 250, y); ctx.quadraticCurveTo(x - 200, y - 250, x - 40, y - 330); ctx.quadraticCurveTo(x + 60, y - 380, x + 140, y - 250); ctx.quadraticCurveTo(x + 230, y - 120, x + 250, y); ctx.closePath(); ctx.fill();
      for (const [dx, dy, r] of [[-120, -150, 34], [-60, -236, 30], [60, -250, 36], [130, -150, 30], [10, -150, 26]]) ball(ctx, x + dx, y + dy, r, sh(col, 0.18));
    },
    light(ctx, col) {                                    // 240 x 560, its foot at (120, 552)
      const x = 120, y = 552, g = ctx.createLinearGradient(x - 60, 0, x + 60, 0); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#C3CDE0');
      ctx.beginPath(); ctx.moveTo(x - 62, y); ctx.lineTo(x - 38, y - 400); ctx.lineTo(x + 38, y - 400); ctx.lineTo(x + 62, y); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.clip(); const g1 = ctx.createLinearGradient(x - 60, 0, x + 60, 0); g1.addColorStop(0, lt(col, 0.2)); g1.addColorStop(1, sh(col, 0.3)); ctx.fillStyle = g1; ctx.fillRect(x - 70, y - 130, 140, 70); ctx.fillRect(x - 70, y - 310, 140, 70); ctx.restore();
      ctx.fillStyle = '#2B3350'; rr(ctx, x - 50, y - 416, 100, 18, 6); ctx.fill();
      const gl = ctx.createRadialGradient(x, y - 450, 4, x, y - 450, 90); gl.addColorStop(0, 'rgba(255,240,170,.85)'); gl.addColorStop(1, 'rgba(255,240,170,0)'); ctx.fillStyle = gl; ctx.fillRect(x - 100, y - 545, 200, 190);
      ctx.fillStyle = '#FFF3B8'; rr(ctx, x - 30, y - 482, 60, 66, 8); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 44, y - 482); ctx.lineTo(x, y - 530); ctx.lineTo(x + 44, y - 482); ctx.closePath(); ctx.fill();
    },
    /** beside the airway, lit from the upper left: a tall cumulus, a low bank of cloud, a far wall of cloud, a hot-air balloon */
    tower(ctx, c) {                                      // 380 x 520, its foot at (190, 512): cooler at its foot
      const x = 190, y = 512, lo = mixHex(c, '#9FB4DC', 0.45);
      soft(ctx, x - 100, y - 72, 80, lo); soft(ctx, x + 98, y - 78, 84, lo); soft(ctx, x, y - 92, 108, mixHex(c, '#9FB4DC', 0.25));
      soft(ctx, x - 62, y - 196, 88, mixHex(c, '#9FB4DC', 0.12)); soft(ctx, x + 58, y - 206, 98, c); soft(ctx, x + 8, y - 302, 88, c); soft(ctx, x + 62, y - 356, 58, c); soft(ctx, x - 52, y - 290, 54, c);
    },
    bank(ctx, c) {                                       // 520 x 300, its foot at (260, 292)
      const x = 260, y = 292, lo = mixHex(c, '#9FB4DC', 0.4);
      for (const [dx, dy, r, k] of [[-180, -60, 66, 1], [-70, -70, 84, 1], [60, -66, 80, 1], [176, -58, 70, 1], [-120, -140, 70, 0], [0, -170, 92, 0], [116, -146, 72, 0]]) soft(ctx, x + dx, y + dy, r, k ? lo : c);
    },
    wall(ctx, c) {                                       // 560 x 520, its foot at (280, 512)
      const x = 280, y = 512, lo = mixHex(c, '#9FB4DC', 0.5);
      for (const [dx, dy, r, k] of [[-190, -70, 80, 1], [-60, -90, 104, 1], [90, -80, 96, 1], [200, -66, 72, 1], [-130, -210, 92, 0.5], [30, -250, 116, 0.5], [160, -200, 84, 0.5], [-50, -360, 96, 0], [70, -390, 84, 0], [0, -440, 60, 0]]) soft(ctx, x + dx, y + dy, r, mixHex(c, lo, k));
    },
    puffs(ctx, c) {                                      // 240 x 170, its foot at (120, 164): the small ones at the airway's edge
      const x = 120, y = 164; soft(ctx, x - 52, y - 44, 44, mixHex(c, '#9FB4DC', 0.3)); soft(ctx, x + 50, y - 46, 46, mixHex(c, '#9FB4DC', 0.2)); soft(ctx, x, y - 84, 62, c);
    },
    balloon(ctx, col) {                                  // 260 x 420, its basket's foot at (130, 384)
      const x = 130, cy = 132, r = 118;
      ball(ctx, x, cy, r, col);
      ctx.save(); ctx.beginPath(); ctx.arc(x, cy, r, 0, 7); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.9)'; for (const dx of [-70, 0, 70]) { ctx.beginPath(); ctx.ellipse(x + dx, cy, 16, r, 0, 0, 7); ctx.fill(); }
      const g = ctx.createRadialGradient(x - 40, cy - 46, 10, x, cy, r); g.addColorStop(0, 'rgba(255,255,255,.25)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(11,18,32,.3)'); ctx.fillStyle = g; ctx.fillRect(x - r, cy - r, r * 2, r * 2); ctx.restore();
      ctx.fillStyle = sh(col, 0.2); ctx.beginPath(); ctx.moveTo(x - 64, cy + 98); ctx.lineTo(x + 64, cy + 98); ctx.lineTo(x + 26, cy + 170); ctx.lineTo(x - 26, cy + 170); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + sx * 24, cy + 170); ctx.lineTo(x + sx * 20, cy + 214); ctx.stroke(); }
      const gb = ctx.createLinearGradient(x - 24, 0, x + 24, 0); gb.addColorStop(0, '#C89A66'); gb.addColorStop(1, '#7A5636'); ctx.fillStyle = gb; rr(ctx, x - 24, cy + 212, 48, 40, 8); ctx.fill();
    },

    /* ── new for this board ── */
    pennant(ctx, col) {                                  // 140 x 300, its foot at (30, 292)
      ctx.fillStyle = '#F2F5FA'; ctx.fillRect(26, 20, 8, 272); ctx.fillStyle = 'rgba(11,18,32,.18)'; ctx.fillRect(30, 20, 4, 272); ball(ctx, 30, 18, 9, '#FFFFFF');
      const g = sideGrad(ctx, 34, 132, col, 0.3, 0.2); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(34, 30); ctx.quadraticCurveTo(84, 18, 132, 44); ctx.quadraticCurveTo(86, 62, 34, 96); ctx.closePath(); ctx.fill();
    },
    stand(ctx, seat, roof) {                             // 560 x 400, its foot at (280, 392): a grandstand, its crowd as dots
      const x = 280, y = 392, w = 500;
      ctx.fillStyle = sideGrad(ctx, x - w / 2, x + w / 2, '#E8ECF3', 0.3, 0.2); ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - 90); ctx.lineTo(x + w / 2, y - 250); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill();
      for (let r = 0; r < 5; r++) { const y0 = y - 84 - r * 30; ctx.fillStyle = r % 2 ? lt(seat, 0.2) : seat; ctx.beginPath(); ctx.moveTo(x - w / 2 + 8, y0); ctx.lineTo(x + w / 2 - 8, y0 - 160); ctx.lineTo(x + w / 2 - 8, y0 - 136); ctx.lineTo(x - w / 2 + 8, y0 + 24); ctx.closePath(); ctx.fill();
        for (let i = 0; i < 16; i++) { const u = (i + 0.5) / 16; ball(ctx, x - w / 2 + 16 + u * (w - 32), y0 + 8 - u * 160, 8, ['#FFD9B8', '#F4B08A', '#FFFFFF', '#3B4460'][(i * 7 + r * 3) % 4]); } }
      ctx.fillStyle = '#F2F5FA'; for (const u of [0.04, 0.5, 0.96]) ctx.fillRect(x - w / 2 + u * w - 5, y - 330 - u * 60 + 30, 10, 250);
      ctx.fillStyle = sideGrad(ctx, x - w / 2, x + w / 2, roof, 0.3, 0.25); ctx.beginPath(); ctx.moveTo(x - w / 2 - 20, y - 262); ctx.lineTo(x + w / 2 + 14, y - 378); ctx.lineTo(x + w / 2 + 14, y - 348); ctx.lineTo(x - w / 2 - 20, y - 236); ctx.closePath(); ctx.fill();
    },
    tyres(ctx, col) {                                    // 260 x 190, its foot at (130, 180): a barrier of stacked tyres
      for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) { const x = 52 + i * 78, y = 150 - r * 58; const g = ctx.createLinearGradient(x - 40, 0, x + 40, 0); g.addColorStop(0, '#5A6075'); g.addColorStop(0.4, '#2B2F3D'); g.addColorStop(1, '#12141C'); rr(ctx, x - 40, y - 30, 80, 58, 22); ctx.fillStyle = g; ctx.fill();
        ctx.fillStyle = (i + r) % 2 ? '#FFFFFF' : col; rr(ctx, x - 40, y - 8, 80, 14, 6); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.2)'; rr(ctx, x - 30, y - 26, 34, 7, 4); ctx.fill(); }
    },
    snowpine(ctx, col) {                                 // 300 x 420, its foot at (150, 412)
      const x = 150, y = 412; ctx.fillStyle = '#5B4632'; ctx.fillRect(x - 12, y - 70, 24, 70);
      for (let i = 0; i < 3; i++) { const w = 120 - i * 26, by = y - 60 - i * 92; ctx.fillStyle = sideGrad(ctx, x - w, x + w, col, 0.25, 0.3); ctx.beginPath(); ctx.moveTo(x - w, by); ctx.quadraticCurveTo(x, by + 22, x + w, by); ctx.lineTo(x, by - 150); ctx.closePath(); ctx.fill();
        ctx.fillStyle = sideGrad(ctx, x - w, x + w, '#FFFFFF', 0, 0.12); ctx.beginPath(); ctx.moveTo(x, by - 150); ctx.lineTo(x + w * 0.56, by - 62); ctx.quadraticCurveTo(x + w * 0.2, by - 78, x + w * 0.06, by - 50); ctx.quadraticCurveTo(x - w * 0.2, by - 84, x - w * 0.6, by - 56); ctx.closePath(); ctx.fill(); }
    },
    cabin(ctx, door) {                                   // 440 x 400, its foot at (220, 392): a log cabin under snow
      const x = 220, y = 392, w = 300, h = 170; ctx.fillStyle = sideGrad(ctx, x - w / 2, x + w / 2, '#9A6B42', 0.2, 0.3); rr(ctx, x - w / 2, y - h, w, h, 6); ctx.fill();
      ctx.fillStyle = 'rgba(40,22,8,.22)'; for (let i = 1; i < 6; i++) ctx.fillRect(x - w / 2, y - h + i * 28, w, 4);
      ctx.fillStyle = door; rr(ctx, x - 26, y - 100, 52, 100, 6); ctx.fill(); for (const sx of [-1, 1]) { ctx.fillStyle = '#FFE9A8'; rr(ctx, x + sx * 92 - 28, y - 124, 56, 50, 6); ctx.fill(); ctx.fillStyle = 'rgba(60,34,12,.5)'; ctx.fillRect(x + sx * 92 - 2, y - 124, 4, 50); }
      ctx.fillStyle = '#7A5231'; ctx.beginPath(); ctx.moveTo(x - w / 2 - 30, y - h + 10); ctx.lineTo(x, y - h - 150); ctx.lineTo(x + w / 2 + 30, y - h + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = sideGrad(ctx, x - 190, x + 190, '#FFFFFF', 0, 0.14); ctx.beginPath(); ctx.moveTo(x - w / 2 - 44, y - h + 6); ctx.quadraticCurveTo(x - 70, y - h - 96, x, y - h - 170); ctx.quadraticCurveTo(x + 70, y - h - 96, x + w / 2 + 44, y - h + 6); ctx.quadraticCurveTo(x + 110, y - h - 10, x + 80, y - h - 34); ctx.lineTo(x, y - h - 118); ctx.lineTo(x - 80, y - h - 34); ctx.quadraticCurveTo(x - 110, y - h - 10, x - w / 2 - 44, y - h + 6); ctx.fill();
      ctx.fillStyle = '#6B4A2E'; ctx.fillRect(x + 70, y - h - 150, 34, 70); ctx.fillStyle = '#FFFFFF'; rr(ctx, x + 64, y - h - 162, 46, 18, 8); ctx.fill();
    },
    snowman(ctx, scarf) {                                // 200 x 230, its foot at (100, 218)
      const x = 100, y = 218; ctx.fillStyle = 'rgba(120,150,190,.35)'; ctx.beginPath(); ctx.ellipse(x, y - 6, 74, 16, 0, 0, 7); ctx.fill();
      soft(ctx, x, y - 54, 54, '#F4F8FE'); soft(ctx, x, y - 126, 40, '#F4F8FE'); soft(ctx, x, y - 182, 28, '#F4F8FE');
      ctx.fillStyle = scarf; rr(ctx, x - 32, y - 162, 64, 14, 7); ctx.fill(); rr(ctx, x + 12, y - 158, 14, 40, 6); ctx.fill();
      ctx.fillStyle = '#F4701F'; ctx.beginPath(); ctx.moveTo(x + 2, y - 184); ctx.lineTo(x + 34, y - 178); ctx.lineTo(x + 2, y - 174); ctx.fill(); ctx.fillStyle = '#1B1F33'; for (const sx of [-10, 10]) { ctx.beginPath(); ctx.arc(x + sx, y - 192, 4, 0, 7); ctx.fill(); }
      rr(ctx, x - 22, y - 222, 44, 20, 5); ctx.fill(); ctx.fillRect(x - 32, y - 206, 64, 6);
    },
    snowlog(ctx) {                                       // 260 x 190, its foot at (130, 180)
      const x = 130, y = 180, w = 232; const g = ctx.createLinearGradient(0, y - 92, 0, y - 20); g.addColorStop(0, '#C89057'); g.addColorStop(0.5, '#9A6534'); g.addColorStop(1, '#5E3A1D'); rr(ctx, x - w / 2, y - 92, w, 68, 34); ctx.fillStyle = g; ctx.fill();
      ctx.fillStyle = '#E2B985'; ctx.beginPath(); ctx.ellipse(x - w / 2 + 24, y - 58, 18, 30, 0, 0, 7); ctx.fill(); ctx.fillStyle = sideGrad(ctx, 0, 260, '#FFFFFF', 0, 0.12); rr(ctx, x - w / 2 + 36, y - 108, w - 50, 36, 18); ctx.fill();
    },
    stone(ctx, col) { ctx.translate(2.5, 59); ctx.scale(0.75, 0.75); RoadArt.rock(ctx, col); },   // a rock one lane wide: 200 x 230, its foot at (100, 218)
    rock(ctx, col) {                                     // 260 x 220, its foot at (130, 212)
      const x = 130, y = 212; ctx.fillStyle = sh(col, 0.3); ctx.beginPath(); ctx.moveTo(x - 110, y); ctx.lineTo(x - 86, y - 96); ctx.lineTo(x - 20, y - 172); ctx.lineTo(x + 62, y - 150); ctx.lineTo(x + 112, y - 60); ctx.lineTo(x + 104, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 110, y); ctx.lineTo(x - 86, y - 96); ctx.lineTo(x - 20, y - 172); ctx.lineTo(x + 6, y - 90); ctx.lineTo(x - 30, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = lt(col, 0.3); ctx.beginPath(); ctx.moveTo(x - 86, y - 96); ctx.lineTo(x - 20, y - 172); ctx.lineTo(x + 6, y - 90); ctx.closePath(); ctx.fill();
    },
    cactus(ctx, col) {                                   // 220 x 380, its foot at (110, 372)
      const x = 110, y = 372, arm = (sx, ay, h) => { ctx.fillStyle = sideGrad(ctx, x + sx * 78 - 20, x + sx * 78 + 20, col, 0.25, 0.3); rr(ctx, x + sx * 78 - 20, ay - h, 40, h, 20); ctx.fill(); ctx.fillRect(Math.min(x, x + sx * 78), ay - 34, 78, 30); };
      arm(-1, y - 150, 110); arm(1, y - 200, 96); ctx.fillStyle = sideGrad(ctx, x - 32, x + 32, col, 0.28, 0.32); rr(ctx, x - 32, y - 350, 64, 350, 32); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.22)'; for (const dx of [-14, 2]) ctx.fillRect(x + dx, y - 330, 4, 318); ball(ctx, x, y - 352, 12, '#FF7FA0');
    },
    mesa(ctx, col) {                                     // 600 x 440, its foot at (300, 432): a flat-topped butte
      const x = 300, y = 432; for (const [w0, w1, y0, y1, k] of [[560, 470, 0, 150, 0.12], [430, 380, 150, 300, 0], [330, 300, 300, 400, -0.1]]) { ctx.fillStyle = sideGrad(ctx, x - w0 / 2, x + w0 / 2, k < 0 ? lt(col, -k) : sh(col, k), 0.22, 0.3); ctx.beginPath(); ctx.moveTo(x - w0 / 2, y - y0); ctx.lineTo(x - w1 / 2, y - y1); ctx.lineTo(x + w1 / 2, y - y1); ctx.lineTo(x + w0 / 2, y - y0); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.14)'; for (const yy of [110, 200, 262, 350]) ctx.fillRect(x - 220, y - yy, 440, 8); ctx.fillStyle = 'rgba(60,20,0,.12)'; for (const yy of [60, 180, 330]) ctx.fillRect(x - 250, y - yy, 500, 10);
    },
    sofa(ctx, col) {                                     // 440 x 300, its foot at (220, 292)
      const x = 220, y = 292; ctx.fillStyle = '#6B4A2E'; for (const sx of [-150, 150]) ctx.fillRect(x + sx - 8, y - 24, 16, 24);
      ctx.fillStyle = sideGrad(ctx, x - 190, x + 190, sh(col, 0.08), 0.2, 0.25); rr(ctx, x - 184, y - 250, 368, 170, 28); ctx.fill();
      ctx.fillStyle = sideGrad(ctx, x - 200, x + 200, col, 0.25, 0.22); rr(ctx, x - 200, y - 130, 400, 110, 26); ctx.fill(); for (const sx of [-1, 1]) { rr(ctx, x + sx * 176 - 34, y - 190, 68, 170, 28); ctx.fill(); }
      ctx.fillStyle = 'rgba(11,18,32,.14)'; ctx.fillRect(x - 3, y - 126, 6, 100); ctx.fillStyle = 'rgba(255,255,255,.3)'; rr(ctx, x - 150, y - 122, 300, 12, 6); ctx.fill();
    },
    plant(ctx, pot) {                                    // 240 x 420, its foot at (120, 412)
      const x = 120, y = 412; for (const [a, len, k] of [[-2.5, 150, 0.1], [-0.6, 150, 0.2], [-2.0, 190, 0], [-1.1, 190, 0.08], [-1.57, 220, 0.04]]) { ctx.save(); ctx.translate(x, y - 130); ctx.rotate(a); const g = ctx.createLinearGradient(0, -40, 0, 40); g.addColorStop(0, lt('#3FA35C', 0.25 - k)); g.addColorStop(1, sh('#3FA35C', 0.2 + k)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -58, len, 0); ctx.quadraticCurveTo(len * 0.5, 40, 0, 0); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = sideGrad(ctx, x - 60, x + 60, pot, 0.3, 0.28); ctx.beginPath(); ctx.moveTo(x - 62, y - 140); ctx.lineTo(x + 62, y - 140); ctx.lineTo(x + 44, y); ctx.lineTo(x - 44, y); ctx.closePath(); ctx.fill(); ctx.fillStyle = lt(pot, 0.3); rr(ctx, x - 68, y - 152, 136, 22, 8); ctx.fill();
    },
    floorlamp(ctx, shade) {                              // 220 x 520, its foot at (110, 512)
      const x = 110, y = 512; const gl = ctx.createRadialGradient(x, y - 400, 10, x, y - 400, 110); gl.addColorStop(0, 'rgba(255,236,170,.75)'); gl.addColorStop(1, 'rgba(255,236,170,0)'); ctx.fillStyle = gl; ctx.fillRect(0, y - 512, 220, 230);
      ctx.fillStyle = '#3B4460'; ctx.fillRect(x - 5, y - 380, 10, 372); rr(ctx, x - 44, y - 14, 88, 14, 7); ctx.fill();
      ctx.fillStyle = sideGrad(ctx, x - 70, x + 70, shade, 0.4, 0.15); ctx.beginPath(); ctx.moveTo(x - 46, y - 470); ctx.lineTo(x + 46, y - 470); ctx.lineTo(x + 72, y - 370); ctx.lineTo(x - 72, y - 370); ctx.closePath(); ctx.fill();
    },
    bookshelf(ctx, wood) {                               // 380 x 560, its foot at (190, 552)
      const x = 190, y = 552, w = 320, h = 520; ctx.fillStyle = sideGrad(ctx, x - w / 2, x + w / 2, wood, 0.25, 0.3); rr(ctx, x - w / 2, y - h, w, h, 8); ctx.fill(); ctx.fillStyle = sh(wood, 0.45); ctx.fillRect(x - w / 2 + 16, y - h + 16, w - 32, h - 32);
      const cols = ['#E5574B', '#3F7FD9', '#F2C14E', '#5BB98C', '#F2F2F2', '#9B6BD3'];
      for (let r = 0; r < 4; r++) { const y0 = y - h + 16 + r * 122; let bx = x - w / 2 + 22, i = r * 5; while (bx < x + w / 2 - 44) { const bw = 20 + rnd(i) * 18, bh = 78 + rnd(i + 9) * 28; ctx.fillStyle = sideGrad(ctx, bx, bx + bw, cols[Math.floor(rnd(i + 3) * cols.length)], 0.2, 0.2); ctx.fillRect(bx, y0 + 108 - bh, bw, bh); bx += bw + 3; i++; } ctx.fillStyle = lt(wood, 0.2); ctx.fillRect(x - w / 2 + 12, y0 + 108, w - 24, 14); }
    },
    promo(ctx, a, b) {                                   // 340 x 380, its foot at (170, 372): a pyramid of boxes with a price star
      const x = 170, y = 372, bw = 92, bh = 74; for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) { const bx = x - (3 - r) * bw / 2 + i * bw, by = y - (r + 1) * bh; ctx.fillStyle = sideGrad(ctx, bx, bx + bw, (i + r) % 2 ? a : b, 0.28, 0.25); rr(ctx, bx + 2, by, bw - 4, bh - 2, 6); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.75)'; rr(ctx, bx + 16, by + 22, bw - 32, 26, 6); ctx.fill(); }
      ctx.save(); ctx.translate(x + 96, y - 262); ctx.rotate(0.2); ctx.fillStyle = '#FFE14D'; ctx.beginPath(); for (let i = 0; i < 20; i++) { const an = i * Math.PI / 10, q = i % 2 ? 40 : 56; ctx.lineTo(Math.cos(an) * q, Math.sin(an) * q); } ctx.closePath(); ctx.fill(); ctx.fillStyle = '#E5383B'; rr(ctx, -22, -8, 44, 16, 6); ctx.fill(); ctx.restore();
    },
    hangsign(ctx, col) {                                 // 320 x 240, hangs from (160, 0)
      ctx.strokeStyle = 'rgba(120,130,150,.9)'; ctx.lineWidth = 4; for (const sx of [-90, 90]) { ctx.beginPath(); ctx.moveTo(160 + sx, 0); ctx.lineTo(160 + sx, 100); ctx.stroke(); }
      ctx.fillStyle = sideGrad(ctx, 20, 300, col, 0.25, 0.22); rr(ctx, 20, 96, 280, 120, 16); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(ctx, 44, 126, 232, 22, 8); ctx.fill(); rr(ctx, 44, 162, 150, 22, 8); ctx.fill();
    },
    reeds(ctx) {                                         // 220 x 280, its foot at (110, 272)
      const x = 110, y = 272; for (const [dx, h, lean] of [[-60, 190, -16], [-30, 240, -6], [0, 262, 4], [30, 220, 12], [58, 180, 22], [-12, 170, -18]]) { ctx.strokeStyle = '#4E9A4A'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.quadraticCurveTo(x + dx + lean * 0.3, y - h * 0.5, x + dx + lean, y - h); ctx.stroke(); if (h > 200) { ctx.fillStyle = '#7A4E2A'; rr(ctx, x + dx + lean - 9, y - h - 8, 18, 54, 9); ctx.fill(); } }
    },
    island(ctx, sand) {                                  // 700 x 360, its foot at (350, 330): a sandbar with green on it
      const x = 350, y = 330; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(x, y - 10, 340, 34, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(120,225,225,.6)'; ctx.beginPath(); ctx.ellipse(x, y - 14, 318, 28, 0, 0, 7); ctx.fill();
      const g = ctx.createLinearGradient(0, y - 90, 0, y); g.addColorStop(0, lt(sand, 0.3)); g.addColorStop(1, sh(sand, 0.12)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 290, y - 12); ctx.quadraticCurveTo(x - 180, y - 100, x, y - 96); ctx.quadraticCurveTo(x + 190, y - 100, x + 290, y - 12); ctx.quadraticCurveTo(x, y + 6, x - 290, y - 12); ctx.fill();
      for (const [dx, dy, r] of [[-120, -110, 54], [-40, -140, 70], [60, -130, 62], [140, -104, 48], [0, -100, 50]]) ball(ctx, x + dx, y + dy, r, '#3E9B57');
      ctx.save(); ctx.translate(x - 30, y - 96); ctx.scale(0.62, 0.62); ctx.translate(-160, -432 + 20); RoadArt.palm(ctx, '#2F8F4E'); ctx.restore();
    },
    reef(ctx) {                                          // 260 x 190, its foot at (130, 180): rocks breaking the surface
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(130, 170, 124, 16, 0, 0, 7); ctx.fill();
      for (const [dx, w, h] of [[-66, 80, 78], [0, 104, 118], [70, 76, 66]]) { const x = 130 + dx, y = 172; ctx.fillStyle = sideGrad(ctx, x - w / 2, x + w / 2, '#6A7284', 0.28, 0.35); ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w * 0.3, y - h * 0.8); ctx.lineTo(x + w * 0.05, y - h); ctx.lineTo(x + w * 0.4, y - h * 0.55); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill(); }
    },
    skyscraper(ctx, col) {                               // 300 x 780, its foot at (150, 772): its foot is hidden in cloud by the row in front
      const x = 150, y = 772; for (const [dx, w, h, k] of [[44, 120, 560, 0.14], [-30, 150, 720, 0]]) { const c = sh(col, k); ctx.fillStyle = sideGrad(ctx, x + dx - w / 2, x + dx + w / 2, c, 0.3, 0.25); rr(ctx, x + dx - w / 2, y - h, w, h, 6); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.42)'; for (let r = 0; r < Math.floor((h - 40) / 34); r++) for (let i = 0; i < 4; i++) if (rnd(r * 5 + i + dx) > 0.2) ctx.fillRect(x + dx - w / 2 + 12 + i * (w - 24) / 4, y - h + 22 + r * 34, (w - 24) / 4 - 6, 20); }
      ctx.fillStyle = '#E9EDF5'; ctx.fillRect(x - 34, y - 772, 6, 54); ball(ctx, x - 31, y - 772, 7, '#E5383B');
    },
    blocks(ctx, a, b) {                                  // 200 x 230, its foot at (100, 218): toy blocks
      const cube = (x, y, s, c) => { ctx.fillStyle = sideGrad(ctx, x - s / 2, x + s / 2, c, 0.3, 0.28); rr(ctx, x - s / 2, y - s, s, s, 10); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; rr(ctx, x - s / 2 + 12, y - s + 12, s - 24, s - 24, 8); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y - s / 2, s * 0.17, 0, 7); ctx.fill(); };
      cube(54, 218, 88, a); cube(146, 218, 88, b); cube(100, 132, 88, '#5BB98C');
    },
    ottoman(ctx, col) {                                  // 260 x 190, its foot at (130, 180)
      ctx.fillStyle = '#6B4A2E'; for (const sx of [-84, 84]) ctx.fillRect(130 + sx - 7, 150, 14, 30); ctx.fillStyle = sideGrad(ctx, 14, 246, col, 0.28, 0.25); rr(ctx, 14, 70, 232, 92, 34); ctx.fill(); ctx.fillStyle = lt(col, 0.25); rr(ctx, 22, 56, 216, 48, 24); ctx.fill(); ctx.fillStyle = sh(col, 0.2); for (const dx of [-52, 0, 52]) { ctx.beginPath(); ctx.arc(130 + dx, 80, 5, 0, 7); ctx.fill(); }
    },
    wetsign(ctx) {                                       // 200 x 230, its foot at (100, 218): a yellow floor sign
      ctx.fillStyle = sideGrad(ctx, 30, 170, '#FFD21F', 0.3, 0.25); ctx.beginPath(); ctx.moveTo(74, 30); ctx.lineTo(126, 30); ctx.lineTo(168, 218); ctx.lineTo(32, 218); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#1B1F33'; rr(ctx, 84, 16, 32, 20, 8); ctx.fill();
      ctx.beginPath(); ctx.moveTo(100, 76); ctx.lineTo(140, 150); ctx.lineTo(60, 150); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#FFD21F'; ctx.fillRect(96, 98, 8, 28); ctx.beginPath(); ctx.arc(100, 138, 5, 0, 7); ctx.fill();
    },
    pallet(ctx) {                                        // 260 x 190, its foot at (130, 180): boxes on a pallet
      ctx.fillStyle = '#B98A5E'; ctx.fillRect(14, 156, 232, 12); for (const dx of [14, 116, 232]) ctx.fillRect(dx, 168, 14, 12);
      for (const [x, y, w, h] of [[22, 84, 104, 72], [134, 96, 104, 60], [70, 22, 112, 64]]) { ctx.fillStyle = sideGrad(ctx, x, x + w, '#D9A86C', 0.25, 0.25); rr(ctx, x, y, w, h, 5); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + w / 2 - 8, y, 16, h); }
    },
    /** the plain cart: what is steered when the ride's picture is hidden */
    cart(ctx, col) {                                     // 380 x 150, its foot at (190, 142)
      const x = 190, y = 142, s = 2, cw = 152 * s, ch = 62 * s;
      for (const sx of [-1, 1]) { ctx.fillStyle = '#151A2E'; rr(ctx, x + sx * 78 * s - 12 * s, y - 42 * s, 24 * s, 46 * s, 10 * s); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.2)'; rr(ctx, x + sx * 78 * s - 8 * s, y - 38 * s, 5 * s, 38 * s, 3 * s); ctx.fill(); }
      const body = lumOf(col) > 0.75 ? mixHex(col, '#000000', 0.1) : col, g = ctx.createLinearGradient(0, y - ch - 6 * s, 0, y); g.addColorStop(0, lt(body, 0.34)); g.addColorStop(0.22, body); g.addColorStop(1, sh(body, 0.34));
      rr(ctx, x - cw / 2, y - ch - 6 * s, cw, ch, 13 * s); ctx.fillStyle = g; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; rr(ctx, x - cw / 2 + 7 * s, y - ch - 2 * s, cw - 14 * s, 7 * s, 4 * s); ctx.fill();
      ctx.fillStyle = 'rgba(11,18,32,.14)'; for (const sx of [-25, 25]) ctx.fillRect(x + sx * s - 1.5 * s, y - ch + 9 * s, 3 * s, ch - 20 * s);
      ctx.fillStyle = 'rgba(11,18,32,.2)'; rr(ctx, x - cw / 2, y - 17 * s, cw, 11 * s, 5 * s); ctx.fill();
    },
    flag(ctx) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 6, 60); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { ctx.fillStyle = (i + j) % 2 ? '#16204A' : '#fff'; ctx.fillRect(6 + i * 12, j * 12, 12, 12); } },
    star(ctx) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 7.4 : 16; ctx.lineTo(16 + Math.cos(a) * q, 16 + Math.sin(a) * q); } ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); },
    /** the solid part of a picture: its box in the picture's own pixels (Brand Run's measure, the box only) */
    measure(img) {
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      if (!iw || !ih) return null;
      try {
        const n = 128, cv = document.createElement('canvas'); cv.width = cv.height = n;
        const c = cv.getContext('2d', { willReadFrequently: true }), s = Math.min(n / iw, n / ih), w = iw * s, h = ih * s, ox = (n - w) / 2, oy = (n - h) / 2;
        c.drawImage(img, ox, oy, w, h);
        const d = c.getImageData(0, 0, n, n).data; let x0 = n, y0 = n, x1 = -1, y1 = -1;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 96) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) return null;
        const box = { x: clamp((x0 - ox) / s, 0, iw), y: clamp((y0 - oy) / s, 0, ih), w: 0, h: 0 };
        box.w = clamp((x1 + 1 - ox) / s, 1, iw) - box.x; box.h = clamp((y1 + 1 - oy) / s, 1, ih) - box.y;
        return box;
      } catch (e) { return null; }
    },
    // from Open Road (its street, 26 Nov), so the street place draws here too
    bin(ctx, col) {                                      // 200 x 230, its foot at (100, 218): a wheelie bin, lit from the upper left
      const x = 100, y = 218;
      ctx.fillStyle = 'rgba(8,14,30,.26)'; ctx.beginPath(); ctx.ellipse(x, y - 4, 68, 12, 0, 0, 7); ctx.fill();
      for (const sx of [-1, 1]) { ctx.fillStyle = '#1B2030'; ctx.beginPath(); ctx.arc(x + sx * 44, y - 17, 17, 0, 7); ctx.fill(); ctx.fillStyle = '#8A93A6'; ctx.beginPath(); ctx.arc(x + sx * 44, y - 17, 6, 0, 7); ctx.fill(); }
      const body = ctx.createLinearGradient(x - 62, 0, x + 62, 0); body.addColorStop(0, lt(col, 0.3)); body.addColorStop(0.45, col); body.addColorStop(1, sh(col, 0.36));
      ctx.beginPath(); ctx.moveTo(x - 62, y - 150); ctx.lineTo(x + 62, y - 150); ctx.lineTo(x + 50, y - 16); ctx.quadraticCurveTo(x, y - 8, x - 50, y - 16); ctx.closePath(); ctx.fillStyle = body; ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.24)'; ctx.fillRect(x - 44, y - 150, 13, 140); ctx.fillStyle = 'rgba(11,18,32,.16)'; for (const dx of [-12, 16]) ctx.fillRect(x + dx - 2, y - 124, 4, 92); ctx.fillStyle = 'rgba(11,18,32,.2)'; ctx.fillRect(x - 70, y - 150, 140, 9); ctx.restore();
      const lid = ctx.createLinearGradient(0, y - 186, 0, y - 146); lid.addColorStop(0, lt(col, 0.42)); lid.addColorStop(1, sh(col, 0.2)); rr(ctx, x - 70, y - 184, 140, 37, 12); ctx.fillStyle = lid; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; rr(ctx, x - 58, y - 179, 116, 7, 4); ctx.fill();
      ctx.fillStyle = sh(col, 0.5); rr(ctx, x - 22, y - 198, 44, 17, 6); ctx.fill();
    },
    mailbox(ctx, col) {                                  // 140 x 240, its foot at (70, 232): a post box on its post
      const x = 70, y = 232;
      ctx.fillStyle = '#E9EDF5'; ctx.fillRect(x - 7, y - 122, 14, 122); ctx.fillStyle = 'rgba(11,18,32,.18)'; ctx.fillRect(x, y - 122, 7, 122);
      const box = ctx.createLinearGradient(x - 46, 0, x + 46, 0); box.addColorStop(0, lt(col, 0.32)); box.addColorStop(0.45, col); box.addColorStop(1, sh(col, 0.36));
      ctx.beginPath(); ctx.moveTo(x - 46, y - 116); ctx.lineTo(x - 46, y - 176); ctx.quadraticCurveTo(x - 46, y - 222, x, y - 222); ctx.quadraticCurveTo(x + 46, y - 222, x + 46, y - 176); ctx.lineTo(x + 46, y - 116); ctx.closePath(); ctx.fillStyle = box; ctx.fill();
      ctx.fillStyle = 'rgba(11,18,32,.45)'; rr(ctx, x - 26, y - 178, 52, 9, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; rr(ctx, x - 36, y - 208, 10, 78, 5); ctx.fill();
      ctx.fillStyle = 'rgba(11,18,32,.22)'; ctx.fillRect(x - 46, y - 127, 92, 11);
    },
    /** the plain cart: what is steered when the ride's picture is hidden */
  };
  window.RoadArt = RoadArt;
  /** the places, for template.js: the Start card's avoid tile shows the place's own obstacle */
  const RoadPlaces = { PLACES, PLACE_DEFAULT, PLACE_ORDER, BOX,
    paintArt(ctx, name, cols = []) { if (name === 'storm' || name === 'stormwide') RoadArt.storm(ctx, name === 'stormwide', cols[0] || '#5A6377'); else RoadArt[name](ctx, ...cols); },
    /** the first obstacle of a place, in its own colours unless one is given; accents = [A, B] */
    paintHazard(ctx, id, col, accents = ['#2F6BDB', '#FFC21A']) { const PL = PLACES[id] || PLACES[PLACE_DEFAULT], cols = (PL.hazCols[0] || []).map((v) => (v === 'A' ? accents[0] : v === 'B' ? accents[1] : v)); if (isHex(col) && cols.length) cols[0] = col; RoadPlaces.paintArt(ctx, PL.hazards[0], cols); } };
  window.RoadPlaces = RoadPlaces;

  class RoadScene extends Phaser.Scene {
    constructor() { super({ key: 'OpenSky' }); }

    preload() {
      this.load.image('item-0', assetUrl('wrap.webp')); this.load.image('item-1', assetUrl('fries.webp')); this.load.image('item-2', assetUrl('cup.webp'));   // each cut-out matches its own counter on the ticket
      this.load.image('logo', assetUrl('logo.webp'));
      for (const key of ['runner-1', 'runner-2', 'runner-3', 'skyline', 'storefront', 'park-tree', 'corner-shop', 'cone', 'barrier']) this.load.image(key, assetUrl(key + '.webp'));
      for (const k of Object.keys(AUDIO_FILES)) {
        if (k === 'music' && window.PcsDeferMusic) continue;
        this.load.audio(AUDIO_CACHE_KEY(k), assetUrl(AUDIO_FILES[k]));
      }
      if (window.PcsDeferMusic && window.PcsOnReveal) window.PcsOnReveal(() => {
        const custom = this.gameState && this.gameState.tracks && this.gameState.tracks.music && this.gameState.tracks.music.src;
        if (!custom && !this.cache.audio.exists(AUDIO_CACHE_KEY('music'))) this._reloadAudio('bgm', assetUrl(AUDIO_FILES.music));
      });
    }

    /** pictures that are drawn far smaller than they are get a power-of-two canvas: only then can the GPU shrink them smoothly (mipmaps) */
    _mipReady() {
      const pot = (n) => { let p = 1; while (p < n) p *= 2; return p; }, res = this.game.renderScale || 1;
      // [key, the longest side it is ever drawn at on the 640 stage (0 = keep the picture's own size)]. The food files stay large because the start and end frames show them large.
      for (const [key, most] of [['item-0', 256], ['item-1', 300], ['item-2', 312], ['storefront', 0], ['park-tree', 0], ['corner-shop', 0], ['cone', 240], ['barrier', 340]]) {
        if (!this.textures.exists(key)) continue; const t = this.textures.get(key); if (t.customData.pot) continue;
        let img = t.getSourceImage(), w = img.width, h = img.height; const f = most ? Math.min(1, most * res / Math.max(w, h)) : 1, tw = Math.round(w * f), th = Math.round(h * f);
        while (w / 2 >= tw) { const half = document.createElement('canvas'); half.width = w = Math.round(w / 2); half.height = h = Math.round(h / 2); half.getContext('2d').drawImage(img, 0, 0, w, h); img = half; }   // halve first: one big shrink is rough in some browsers
        const c = document.createElement('canvas'); c.width = pot(tw); c.height = pot(th); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, tw, th);
        this.textures.remove(key); const n = this.textures.addCanvas(key, c); n.get().setSize(tw, th, 0, 0); n.customData.pot = true;
      }
    }
    /** the game may be drawn at twice its size for sharp screens (main.js decides, and drops back if frames run slow): the camera magnifies, every position stays in 640 x 960 */
    _lens() { this.cameras.main.setOrigin(0, 0).setZoom(this.game.renderScale || 1); }
    create() {
      this._mipReady(); this._lens();
      this.gameState = {
        stageWorld: true, score: 0, timerSetting: 35, difficulty: 'normal', lanes: 3, hazards: true, bonus: true, turbo: false, turboAt: 6, lose: 'none',
        isDemo: true, gameOver: false, paused: false, showCast: false, sound: 'on', tracks: {},
        clouds: false, showRoadside: true, showPath: false, journey: ['', ''], bar: { color: '#FFC21A', track: '#16204A' },
        place: PLACE_DEFAULT, air: true, accent: { a: KV.green, b: KV.red }, walls: { color: '' },   // the place (D17); 'A' and 'B' in its pack are these two accents
        road: { color: '', marks: '', kerb: '' }, field: { color: '' },   // empty = the place's own
        hazard: { color: '' }, finish: { color: '#FFC21A', show: true }, bonusRing: { color: '#FFF6DC', text: '+{n}' },
        pickups: [{ key: 'item-0', scale: 1.16, custom: true }, { key: 'item-1', scale: 1.36, custom: true }, { key: 'item-2', scale: 1.43, custom: true }], bonusPic: { key: 'item-0', scale: 1, custom: true }, hazardPics: ['cone', 'barrier'],
        ride: { key: 'runner-2', box: null, scale: 1, showLogo: false, plateY: 0.72, plateW: MEDIUM.plateW, show: true, custom: true },   // the player is a three-frame character: runner-1, -2, -3 (the passing frame is the one measured and held when it stands)
        words: { level1: 'BUILD YOUR MEAL!', meal: 'MEAL COMPLETE!', oops: 'OOPS!', nice: 'NICE!', roll: 'ON A ROLL!' },
        logoKey: 'logo',
      };
      const q = new URLSearchParams(window.location.search);
      this._isThumb = q.has('thumb');
      this._domOverlay = document.getElementById('dom-overlay');
      this._stage = document.getElementById('stage');
      const seed = Number(q.get('seed'));
      this._seed = Number.isFinite(seed) && seed > 0 ? seed : 0;   // ?seed=n replays a round (the checks)
      this._debugBot = q.has('debug') ? q.get('bot') : null;       // ?debug=1&bot=average: the scripted player plays (the checks)
      this._round = 0; this._sq = 0; this._shake = 0; this._clock = 0; this._lt = 0;
      this.engine = new RoadEngine({}); this.engine.over = true;
      this.attract = null;                                          // the Splash's and the End's own road: nothing to judge (made once the pictures are measured, below)

      // ── The sky: the brand colour as a painted sky, or the one picture (it shows above the horizon) ──
      this.bgColor = KV.yellow;
      this.bg = this.add.image(CANVAS_W / 2, CANVAS_H / 2, this._buildBgTexture(this.bgColor)).setOrigin(0.5).setDepth(DEPTH.bg).setDisplaySize(CANVAS_W, CANVAS_H);
      this._placeBg(CANVAS_W, CANVAS_H);
      this._canvasTex('os-cloud', 176, 76, (ctx) => RoadArt.cloud(ctx));
      this.clouds = [[70, 168, 0.74, 5], [400, 214, 0.97, 3], [590, 140, 0.62, 7], [250, 122, 0.52, 4]].map(([x, y, k, sp]) => { const im = this.add.image(x, y, 'os-cloud').setDepth(DEPTH.cloud).setScale(k); im.x0 = x; im.sp = sp; return im; });
      // ── The field and the road ──
      this.fieldImg = this.add.image(0, HY, this._canvasTex('os-field', 8, CANVAS_H - HY, (ctx) => RoadArt.field(ctx, 8, CANVAS_H - HY, this.gameState.field.color)).key).setOrigin(0, 0).setDisplaySize(CANVAS_W, CANVAS_H - HY).setDepth(DEPTH.field);
      this.g = this.add.graphics().setDepth(DEPTH.road);
      this.ui = this.add.graphics().setDepth(DEPTH.ui);
      this._paintAll();
      const rnd = RoadEngine.seeded(99);
      this.tufts = Array.from({ length: 40 }, () => ({ im: this.add.image(0, 0, 'os-tuft').setDepth(DEPTH.tuft), wx: (rnd() < 0.5 ? -1 : 1) * (ROAD + 0.5 + rnd() * 5.2), z0: rnd() * 84, r: 9 + rnd() * 15, li: rnd() < 0.5 }));
      this.hazeImg = this.add.image(0, HY - 30, 'os-haze').setOrigin(0, 0).setDisplaySize(CANVAS_W, 94).setDepth(DEPTH.haze);
      // ── The build's world (phase 3 of the world plan): a ground picture in perspective, picture rows, picture obstacles ──
      this.gameState.world = null; this._worldKeys = {};
      this.groundShader = this._makeGroundShader();
      this.worldTint = this.add.rectangle(0, 0, CANVAS_W, CANVAS_H, 0xFFFFFF, 0).setOrigin(0, 0).setDepth(DEPTH.ride - 0.2).setVisible(false);
      this.vig = this.add.image(0, 0, 'os-vig').setOrigin(0, 0).setDisplaySize(CANVAS_W, CANVAS_H).setDepth(DEPTH.vig).setAlpha(0);
      this.archImg = this.add.image(CANVAS_W / 2, HY + 7, 'os-arch').setOrigin(0.5, 1).setDepth(DEPTH.arch);
      this._makeDoorFrames();
      this.storeDoor = this.add.image(doorCentreX, doorSillY, 'store-door-1')
        .setOrigin(0.5, 1).setScale(STORE.scale).setDepth(DEPTH.arch + 0.01).setVisible(false);
      this.flagImg = this.add.image(BAR.x + BAR.w + 6, BAR.y - 12, 'os-flag').setOrigin(0, 0).setDisplaySize(21, 30).setDepth(DEPTH.ui).setVisible(false);
      this.barStars = [0, 1].map(() => this.add.image(0, 0, 'os-star').setDepth(DEPTH.ui + 0.1).setVisible(false));
      this.barWords = [0, 1].map((i) => this.add.text(i ? BAR.x + BAR.w + 26 : BAR.x, BAR.y + 30, '', { fontFamily: 'Flame, system-ui, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#FFFFFF', resolution: 2 }).setOrigin(i ? 1 : 0, 0.5).setStroke('#0D183A', 3).setDepth(DEPTH.ui).setVisible(false));
      this.pools = {}; this._used = {};

      // ── The ride: a shadow under it, and one group that leans: the ride's picture and the logo on its plate. Nothing rides in it. ──
      this.shadow = this.add.image(0, 0, 'os-shadow').setDepth(DEPTH.ride - 0.1).setVisible(false);
      this.rideImg = this.add.image(0, 0, 'runner-2').setOrigin(0, 0);
      this.plateLogo = this.add.image(0, 0, 'runner-2').setVisible(false);
      this.car = this.add.container(0, 0, [this.rideImg, this.plateLogo]).setDepth(DEPTH.ride).setVisible(false);
      this._measureRide();
      this.hand = this.add.image(0, 0, 'os-puff').setOrigin(0.08, 0.04).setDepth(DEPTH.ride + 0.2).setVisible(false);   // the Splash's hand: under the ride, showing the drag
      this._startAttract('weave');
      const logoEl = document.getElementById('game-logo-img'), logoSrc = logoEl && logoEl.getAttribute('src');
      if (logoSrc) this.setLogoFromUrl(logoSrc);

      // ── Input. A SWIPE moves the runner ONE lane, left or right, wherever on the screen it starts and however long it is.
      //    With the finger kept down, every new swipe is one more lane, and moving it slowly DRAGS the runner a lane for each lane's width.
      //    A touch that does not travel sideways does nothing. The arrow keys step a lane too. ──
      const live = () => !(this.gameState.isDemo || this.gameState.gameOver || this.gameState.paused || this.engine.posed || this.engine.away() || this.engine.lead > 0) && performance.now() >= (this._armAt || 0);   // lead: the count-in holds the game still
      const steer = (l) => { const b = this.engine.lane; this.engine.steer(l); if (this.engine.lane !== b && !this._steered) { this._steered = true; if (window.PlayableTemplate && window.PlayableTemplate.showHint) window.PlayableTemplate.showHint(false); } };
      // shares of the stage's width: SWIPE the first step of a touch, AGAIN a later swipe in the same touch, DRAG each step of a drag (about one lane on screen).
      // FAST: stage-widths a second; quicker is a swipe, slower a drag. PAUSE: ms the finger must rest or crawl for a swipe to be over.
      // Tuned for easier play on 9 Dec (Sanket: "tune the controls to work easier better, shorter swipe or drags should also switch lanes"):
      // SWIPE 0.05 → 0.03 (about 12 px on a phone), AGAIN 0.07 → 0.035, DRAG 0.24 → 0.11 (about 43 px, under half a lane on screen), FAST 2.2 → 1.3,
      // and SIDE: a move counts as sideways up to about 55° from level (it had to be under 45°), for a thumb's natural arc.
      const SWIPE = 0.03, AGAIN = 0.035, DRAG = 0.11, FAST = 1.3, PAUSE = 90, SIDE = 0.7;
      const track = (ev) => ({ x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, px: ev.clientX, py: ev.clientY, pt: ev.timeStamp || performance.now(), dir: 0, fired: false, slow: 0, steps: 0, trail: [] });
      const swipe = (ev) => {
        if (!this._pressed) return;
        if (ev.pointerType === 'mouse' && ev.type === 'pointermove' && ev.buttons === 0) { this._pressed = false; this._down = false; return; }   // the button came up somewhere we did not hear it
        if (!live()) { this._down = false; this._rest = [ev.clientX, ev.clientY]; return; }   // held (the count-in): the touch will count from where the finger rests when play begins
        if (!this._down) this._down = track({ clientX: this._rest ? this._rest[0] : ev.clientX, clientY: this._rest ? this._rest[1] : ev.clientY, timeStamp: (ev.timeStamp || performance.now()) - 34 });
        const d = this._down, w = this._stage.getBoundingClientRect().width || 1, now = ev.timeStamp || performance.now(), gap = now - d.pt;
        // Speed is read over the last 80 ms of the finger's trail, not from one event to the next: browsers hand moves over in uneven
        // bunches, and two bunched moves of a slow drag look like a swipe. After a rest (no trail left) the move itself is recent.
        // The trail starts again when the finger turns round: across a turn the net movement is nothing, which would read as resting.
        // A drag counts back from where the finger turned, not from where its last lane was given.
        { const turn = ev.clientX < d.px ? -1 : ev.clientX > d.px ? 1 : 0; if (turn && d.turn && turn !== d.turn) { d.trail = []; d.x = d.px; d.y = d.py; } if (turn) d.turn = turn; }
        d.trail = d.trail.filter((p) => now - p[0] <= 80); const from = d.trail[0];
        const step = (ev.clientX - d.px) / w, span = from ? (ev.clientX - from[1]) / w : step, v = Math.abs(span) / (from ? Math.max(12, now - from[0]) / 1000 : Math.min(34, Math.max(4, gap)) / 1000), fromX = d.px, fromY = d.py;
        d.trail.push([d.pt, d.px]); if (d.trail.length > 12) d.trail.shift();
        d.px = ev.clientX; d.py = ev.clientY; d.pt = now;
        // The swipe is over when the finger rested (a long gap with little travel in it) or has crawled long enough. A long gap with a big
        // move in it is the phone stalling mid-swipe, not a rest: one swipe must never become two lanes because a frame was late.
        if (d.dir && ((gap >= PAUSE && Math.abs(step) / (gap / 1000) < FAST * 0.5) || (d.slow && now - d.slow >= PAUSE))) d.dir = 0;
        if (v > FAST) {                                                          // swiping
          const dir = (span || step) < 0 ? -1 : 1;
          if (d.dir !== dir) { d.dir = dir; d.sx = fromX; d.sy = fromY; d.fired = false; }    // a new swipe: from rest, or the other way
          d.slow = 0;
          if (d.fired) { d.x = ev.clientX; d.y = ev.clientY; return; }           // this swipe has had its lane, however far it goes on (and its travel is never drag travel)
          const sx = (ev.clientX - d.sx) / w, sy = (ev.clientY - d.sy) / w;
          if (Math.abs(sx) < (d.steps ? AGAIN : SWIPE) || Math.abs(sx) <= Math.abs(sy) * SIDE) return;
          d.fired = true; d.steps++; d.x = ev.clientX; d.y = ev.clientY; steer(this.engine.lane + dir); return;
        }
        if (d.dir && d.fired) { if (!d.slow) d.slow = now; d.x = ev.clientX; d.y = ev.clientY; return; }   // the tail of a swipe that has had its lane, slowing down: not a drag yet
        d.dir = 0;                                                               // a quick start that slowed before it was long enough is a drag: its travel counts
        const dx = (ev.clientX - d.x) / w, dy = (ev.clientY - d.y) / w;           // dragging
        if (Math.abs(dx) < (d.steps ? DRAG : SWIPE) || (!d.steps && Math.abs(dx) <= Math.abs(dy) * SIDE)) return;   // not far enough yet, or (for the first step) more up-and-down than sideways
        d.steps++; d.x = ev.clientX; d.y = ev.clientY; steer(this.engine.lane + (dx < 0 ? -1 : 1));
      };
      this._onDown = (ev) => { this._pressed = true; this._rest = [ev.clientX, ev.clientY]; this._down = live() ? track(ev) : false; };
      this._onMove = (ev) => { swipe(ev); };
      this._onUp = (ev) => { if (ev && ev.type === 'pointerup' && this._down && !this._down.steps) swipe(ev); this._pressed = false; this._down = false; };   // a quick flick can end before any move is seen
      this._onKeyDown = (ev) => { if (!live()) return; if (ev.code === 'ArrowLeft') steer(this.engine.lane - 1); else if (ev.code === 'ArrowRight') steer(this.engine.lane + 1); };
      window.addEventListener('pointerdown', this._onDown, { passive: true });
      window.addEventListener('pointermove', this._onMove, { passive: true });
      window.addEventListener('pointerup', this._onUp, { passive: true });
      window.addEventListener('pointercancel', this._onUp, { passive: true });
      window.addEventListener('keydown', this._onKeyDown);
      // ── Audio (Catch's): unlocked by the first touch, music on the Game and the End, effects warmed once unlocked ──
      this._sfx = {}; this._sfxWarmed = false;
      this._resumeAudio = () => { const c = this.sound && this.sound.context; if (c && c.state === 'suspended') c.resume(); };
      const actx = this.sound && this.sound.context;
      if (actx) { this._onCtxState = () => this._reconcileAudio(); actx.addEventListener('statechange', this._onCtxState); }
      const UNLOCK = ['pointerdown', 'touchstart', 'pointerup', 'touchend', 'click', 'keydown'];
      if (!this._isThumb) UNLOCK.forEach((ev) => window.addEventListener(ev, this._resumeAudio, { passive: true }));
      this._reconcileAudio();
      this.events.once('shutdown', () => {
        UNLOCK.forEach((ev) => window.removeEventListener(ev, this._resumeAudio));
        if (actx && this._onCtxState) actx.removeEventListener('statechange', this._onCtxState);
        if (this._bgm) { this._bgm.stop(); this._bgm.destroy(); this._bgm = null; }
        window.removeEventListener('pointerdown', this._onDown); window.removeEventListener('pointermove', this._onMove); window.removeEventListener('pointerup', this._onUp); window.removeEventListener('pointercancel', this._onUp);
        window.removeEventListener('keydown', this._onKeyDown);
      });
      if (q.has('debug')) window.__ROAD_SCENE__ = this;
      this._render();
    }

    // ---- Textures drawn in code: one of each, repainted in place when a colour or the logo changes ----
    _canvasTex(key, w, h, paint) {
      let tex = this.textures.exists(key) ? this.textures.get(key) : null;
      if (tex && (tex.width !== w || tex.height !== h)) { this.textures.remove(key); tex = null; }
      if (!tex) tex = this.textures.createCanvas(key, w, h);
      const ctx = tex.getContext(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); ctx.save(); paint(ctx); ctx.restore(); tex.refresh(); return tex;
    }
    _makeDoorFrames() {
      const art = this.textures.get('storefront').getSourceImage();
      const { x, y, w, h, frames } = DOOR, half = w / 2;
      for (let i = 1; i <= frames; i++) {
        const slide = Math.round(half * 0.91 * i / frames);
        this._canvasTex('store-door-' + i, w, h, (ctx) => {
          const light = ctx.createLinearGradient(0, 0, 0, h);
          light.addColorStop(0, '#553124'); light.addColorStop(0.72, '#9C5732'); light.addColorStop(0.74, '#D99755'); light.addColorStop(1, '#E7AF70');
          ctx.fillStyle = light; ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#F8C48D'; ctx.fillRect(w * 0.23, h * 0.14, w * 0.54, 3);
          ctx.drawImage(art, x, y, half, h, -slide, 0, half, h);
          ctx.drawImage(art, x + half, y, half, h, half + slide, 0, half, h);
        });
      }
    }
    _paintAll() { this._paintRoad(); this._paintField(); this._paintHazards(); this._paintRoadside(); this._paintBonus(); this._paintArch(); this._paintBits(); }
    /** the colours that depend on the far end's light: the ground's slices, the walls' haze, the haze itself */
    _paintRoad() { const far = this._hazeCol(); this._slc = new Map(); this._rgbc = new Map(); this._hazeRgb = hexToRgb(far); this._canvasTex('os-haze', 16, 94, (ctx) => RoadArt.haze(ctx, far)); }
    _paintField() { const gs = this.gameState, col = isHex(gs.field.color) ? gs.field.color : this._place().ground.field; if (this.textures.exists('os-field')) this._canvasTex('os-field', 8, CANVAS_H - HY, (ctx) => RoadArt.field(ctx, 8, CANVAS_H - HY, col)); }
    /** the place's two obstacles: the first takes one lane (the cone's slot), the second two (the barrier's) */
    _paintHazards() {
      const W2 = this.gameState.world, PL = this._place(), ov = this.gameState.hazard.color;
      // a world without obstacle pictures gets its way's own code art (a road's cone and barrier, water's buoy and log, the air's storms)
      const HZ = { road: [['cone', 'bar'], [['#F08A24'], ['#E5383B']]], water: [['buoy', 'log'], [['#E5383B'], []]], air: [['storm', 'stormwide'], [['#5A6377'], ['#5A6377']]] }, [names, hcols] = W2 ? HZ[W2.way] : [PL.hazards, PL.hazCols];
      names.forEach((name, i) => { const cols = this._cols(hcols[i]); if (isHex(ov) && cols.length) cols[0] = ov; this._canvasTex(i ? 'os-bar' : 'os-cone', i ? 260 : 200, i ? 190 : 230, (ctx) => RoadPlaces.paintArt(ctx, name, cols)); });
    }
    /** the place's rows of standing things: one texture a row (two when every other one differs) */
    _paintRoadside() {
      const one = (art, cols, key) => { if (this.textures.exists(art)) return; const b = BOX[art]; this._canvasTex(key, b[0], b[1], (ctx) => RoadPlaces.paintArt(ctx, art, this._cols(cols))); };
      this._place().rows.forEach((row, i) => { one(row.art, row.cols, 'os-r' + i); if (row.alt) one(row.alt, row.altCols || row.cols, 'os-r' + i + 'b'); });
    }
    _paintBonus() {
      const b = this.gameState.bonusRing; this._canvasTex('os-ring', 220, 220, (ctx) => RoadArt.ring(ctx, b.color)); this._canvasTex('os-glow', 256, 256, (ctx) => RoadArt.glow(ctx, b.color));
      this._canvasTex('os-tag', 160, 80, (ctx) => RoadArt.tag(ctx, b.color, String(b.text || '').replace('{n}', ''), b.font));
    }
    _paintArch() {
      const f = this.gameState.finish, src = this.gameState.logoKey && this.textures.exists(this.gameState.logoKey) ? this.textures.get(this.gameState.logoKey).getSourceImage() : null;
      this._canvasTex('os-arch', 512, 640, (ctx) => RoadArt.arch(ctx, f.color, src, this._place().gate));
      this._canvasTex('os-arch-plain', 512, 640, (ctx) => RoadArt.arch(ctx, f.color, null, this._place().gate));   // the End: its own logo plate stands over the gate's sign, so the sign is blank there
      this._canvasTex('os-cart', 380, 150, (ctx) => RoadArt.cart(ctx, this.gameState.accent.b));
    }
    _paintBits() {
      this._canvasTex('os-warn', 96, 96, (ctx) => RoadArt.warn(ctx)); this._canvasTex('os-shadow', 128, 32, (ctx) => RoadArt.shadow(ctx)); this._canvasTex('os-tuft', 128, 32, (ctx) => RoadArt.tuft(ctx));
      this._canvasTex('os-puff', 48, 48, (ctx) => RoadArt.puff(ctx)); this._canvasTex('os-vig', 320, 480, (ctx) => RoadArt.vig(ctx)); this._canvasTex('os-flag', 42, 60, (ctx) => RoadArt.flag(ctx)); this._canvasTex('os-star', 32, 32, (ctx) => RoadArt.star(ctx));
    }

    // ---- Sound (Catch's) ----
    _warmSfx() {
      if (this._sfxWarmed || this._isThumb) return;
      const c = this.sound && this.sound.context;
      if (!c || c.state !== 'running') return;
      this._sfxWarmed = true;
      SFX.forEach((k) => {
        if (this._sfx[k] || !this.cache.audio.exists(k)) return;
        const s = this.sound.add(k); this._sfx[k] = s;
        try { s.play({ volume: 0 }); } catch (e) { /* best-effort */ }
      });
    }
    _reconcileAudio() {
      if (this._isThumb) return;
      const c = this.sound && this.sound.context;
      if (c && c.state === 'suspended') c.resume();
      const unlocked = !!(c && c.state === 'running');
      if (unlocked) this._warmSfx();
      const active = this._domOverlay && this._domOverlay.dataset.activeScene;
      const wantBgm = unlocked && this.gameState.sound === 'on' && this._trackGain('music') > 0
        && (active === 'Game' || active === 'End') && this.cache.audio.exists('bgm');
      if (wantBgm) {
        if (!this._bgm) this._bgm = this.sound.add('bgm', { loop: true, volume: BGM_VOLUME * this._trackGain('music') });
        if (!this._bgm.isPlaying) { if (this._bgm.isPaused) this._bgm.resume(); else this._bgm.play(); }
      } else if (this._bgm && this._bgm.isPlaying) {
        this._bgm.pause();
      }
    }
    _track(key) { return (this.gameState.tracks && this.gameState.tracks[key]) || { src: null, on: true, volume: 100 }; }
    _trackGain(key) { const t = this._track(key); return t.on ? Math.max(0, Math.min(100, t.volume)) / 100 : 0; }
    setAudioTrack(key, v) {
      if (!AUDIO_FILES[key]) return;
      const prev = this._track(key);
      const next = {
        src: v && typeof v.src === 'string' && /^https?:/.test(v.src) ? v.src : null,
        on: !v || v.on !== false,
        volume: v && Number.isFinite(Number(v.volume)) ? Math.max(0, Math.min(100, Number(v.volume))) : 100,
      };
      this.gameState.tracks[key] = next;
      if (next.src !== prev.src) this._reloadAudio(AUDIO_CACHE_KEY(key), next.src || assetUrl(AUDIO_FILES[key]));
      if (key === 'music' && this._bgm) this._bgm.setVolume(BGM_VOLUME * this._trackGain('music'));
      this._reconcileAudio();
    }
    _reloadAudio(cacheKey, url) {
      try {
        if (this._sfx[cacheKey]) { this._sfx[cacheKey].destroy(); delete this._sfx[cacheKey]; }
        if (cacheKey === 'bgm' && this._bgm) { this._bgm.stop(); this._bgm.destroy(); this._bgm = null; }
        if (this.cache.audio.exists(cacheKey)) this.cache.audio.remove(cacheKey);
        this.load.audio(cacheKey, url);
        this.load.once('complete', () => this._reconcileAudio());
        this.load.start();
      } catch (e) { /* stay on whatever is loaded */ }
    }
    _playSfx(key, volume, detune = 0) {
      try {
        if (this._isThumb || this.gameState.sound !== 'on' || !this.gameState.showCast || this.gameState.isDemo) return;
        const gain = this._trackGain(key);
        if (gain <= 0) return;
        const ctx = this.sound && this.sound.context;
        if (ctx && ctx.state === 'suspended') ctx.resume();
        if (ctx && ctx.state !== 'running') return;
        let s = this._sfx[key];
        if (!s) { if (!this.cache.audio.exists(key)) return; s = this._sfx[key] = this.sound.add(key); }
        s.play({ volume: volume * gain, detune });
      } catch (e) { /* audio locked/unsupported: stay silent */ }
    }

    // ---- The picture: the ride's solid part ----
    /** the way the ride travels: the world's, else the place's own; it sets how the ride sits and which default ride shows */
    _syncWay() {
      const gs = this.gameState, PL = this._place(), way = gs.world ? gs.world.way : PL.medium === 'sky' ? 'air' : PL.medium === 'water' ? 'water' : 'road';
      MEDIUM = MEDIA[way]; RIDE_W = MEDIUM.rideW; const r = gs.ride;
      if (!r.custom) { const key = way === 'road' ? 'ride-road' : way === 'water' ? 'ride-water' : 'plane'; if (r.key !== key && this.textures.exists(key)) { r.key = key; r.lit = null; } }
      this._measureRide();
    }
    _measureRide() {
      const r = this.gameState.ride;
      if (!this.textures.exists(r.key)) return;
      const src = this.textures.get(r.key).getSourceImage(), d = textureNativeDims(this, r.key);
      r.box = RoadArt.measure(src) || { x: 0, y: 0, w: d.w || 1, h: d.h || 1 }; r.tw = d.w || 1; r.th = d.h || 1;
      // A plane is thin and often pale, and it flies over white cloud (journal D10): the picture is baked once with a soft dark rim, so any plane stands out.
      r.lit = null;
      if (r.rim) try { const blur = Math.max(6, r.box.w * 0.028), P = Math.ceil(blur * 1.7);   // optional dark outline
        this._canvasTex('os-ride-lit', r.tw + P * 2, r.th + P * 2, (ctx) => { ctx.shadowColor = 'rgba(13,24,58,.88)'; ctx.shadowBlur = blur; ctx.drawImage(src, P, P, r.tw, r.th); ctx.drawImage(src, P, P, r.tw, r.th); ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.drawImage(src, P, P, r.tw, r.th); });
        r.lit = 'os-ride-lit'; r.box = { x: r.box.x + P, y: r.box.y + P, w: r.box.w, h: r.box.h }; r.tw += P * 2; r.th += P * 2;
      } catch (e) { r.lit = null; }
      this.rideImg.setTexture(r.lit || r.key);
    }

    // ---- The round ----
    /** the engine on screen: the round's, or (on the Splash and the End) a quiet road of its own */
    _eng() { return this.gameState.isDemo && this.attract && !this.engine.posed ? this.attract : this.engine; }
    update(time, delta) {
      const gs = this.gameState, e = this.engine;
      if (gs.paused) return;
      const dt = Math.min(0.05, delta / 1000);
      if (!(e.lead > 0)) this._clock += dt; this._sq = Math.max(0, this._sq - dt * 5); this._shake = Math.max(0, this._shake - dt * 3);
      if (!gs.isDemo && !gs.gameOver && !e.over && !e.posed) {
        for (let rest = dt; rest > 1e-6 && !e.over;) { const q = Math.min(rest, 1 / 120); if (this._debugBot) e.autopilot(this._debugBot, q); e.step(q); rest -= q; }
        const left = e.left(); if (left !== this._shownTime) { this._shownTime = left; if (window.PlayableTemplate) window.PlayableTemplate.updateTimerDisplay(left); }
        this._handleEvents();
        if (!this._steered && e.steers > 0) { this._steered = true; if (window.PlayableTemplate && window.PlayableTemplate.showHint) window.PlayableTemplate.showHint(false); }
      } else if (gs.isDemo && this.attract && !e.posed) {
        const a = this.attract; for (let rest = dt * 0.62; rest > 1e-6;) { const q = Math.min(rest, 1 / 120); if (a.mode === 'weave') a.autopilot('perfect', q); a.step(q); rest -= q; }
        a.drain(); if (a.mode !== 'finish' && (a.t > a.cfg.round - 4 || a.over)) this._startAttract(a.mode);
      }
      this._render();
    }
    _startAttract(mode) {                                           // 'weave': the Splash, a trail to follow; 'finish': the End, the road stopped at the gate
      const gs = this.gameState;
      this.attract = new RoadEngine({ round: 60, lanes: gs.lanes, hazards: false, bonus: false, turbo: false, rand: RoadEngine.seeded(5), botRand: RoadEngine.seeded(6) });
      this.attract.mode = mode; if (mode === 'finish') this.attract.poseFinish();
    }

    _handleEvents() {
      const PT = window.PlayableTemplate, e = this.engine, gs = this.gameState, W = gs.words;
      for (const ev of e.drain()) {
        // a grab: the runner squashes, stars burst, the sound rises, and the ticket's dot fills. The food no longer flies up to the ticket (Sanket, 8 Dec: it "doesnt look good also it isnt required")
        if (ev.type === 'collect') { this._sq = 1; this._sparkle(e.laneX(ev.lane)); this._playSfx('collect', 0.5, [0, 2, 4, 5, 7, 9, 12][Math.min(6, (ev.streak || 1) - 1)] * 100); if (ev.streak === 5) this._note(W.nice); else if (ev.streak === 10) this._note(W.roll); gs.score = e.score; if (PT && PT.onCollect) PT.onCollect(ev); }
        else if (ev.type === 'slot') { if (!e.meal) this._playSfx('slot', 0.6); if (PT && PT.onSlot) PT.onSlot(ev.slot); }
        else if (ev.type === 'meal') { this._playSfx('meal', 0.8); if (PT && PT.onMeal) PT.onMeal(); }
        else if (ev.type === 'bump') { this._shake = 1; this.cameras.main.shake(240, 0.007); this._note(W.oops, '#FFF3DC'); this._playSfx('bump', 0.7); this._puffs(8); if (PT && PT.onBump) PT.onBump(ev); }
        else if (ev.type === 'drop') { this._spill(ev.slot); this._playSfx('drop', 0.6); if (PT && PT.onDrop) PT.onDrop(ev); }
        else if (ev.type === 'count') { this._playSfx('count', 0.5); if (PT && PT.onCount) PT.onCount(ev.n); }      // 3, 2, 1 (main.js draws the numbers)
        else if (ev.type === 'go') { this._playSfx('go', 0.6); if (PT && PT.onCount) PT.onCount(0); }
        else if (ev.type === 'arch') { if (PT && PT.onFinishRun) PT.onFinishRun(); }
        else if (ev.type === 'away') this._playSfx('door', 0.6);
        else if (ev.type === 'end') this.endGame();
      }
    }

    // ---- Drawing ----
    _spr(key, depth) {
      const pool = this.pools[key] || (this.pools[key] = []), i = this._used[key] || 0; this._used[key] = i + 1;
      const im = pool[i] || (pool[i] = this.add.image(0, 0, key));
      return im.setTexture(key).setDepth(depth).setVisible(true).setAlpha(1).setRotation(0);
    }
    _endFrame() { for (const key in this.pools) { const pool = this.pools[key], n = this._used[key] || 0; for (let i = n; i < pool.length; i++) if (pool[i].visible) pool[i].setVisible(false); } this._used = {}; }
    _quad(col, a, x0, y0, x1, y1, x2, y2, x3, y3) { const g = this.g; g.fillStyle(col, a); g.fillTriangle(x0, y0, x1, y1, x2, y2); g.fillTriangle(x0, y0, x2, y2, x3, y3); }

    // ── The build's world (world plan, phase 3, 26 Nov 2026) ──
    // A world is the build's own environment, drawn from the game's camera: the far end is the background picture (its
    // middle row on the horizon), the ground one calm picture laid in perspective at the world's depth below the ride (0
    // for a road or water, the flying height for air), 2 or 3 rows of picture scenery at the edges, picture obstacles,
    // and one light (a fog colour and a light tint). No world, a picture that fails, or no WebGL for the ground: the
    // place is drawn as before.
    /** the ground in perspective: for each pixel below the horizon, the point of the ground under it, its picture mirrored to repeat, fogged by distance */
    _makeGroundShader() {
      if (!this.game || !this.game.renderer || this.game.renderer.type !== Phaser.WEBGL || !Phaser.Display || !Phaser.Display.BaseShader) return null;
      const frag = [
        '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
        'uniform vec2 resolution; uniform sampler2D iChannel0;',
        'uniform float uDist; uniform float uCam; uniform float uDepth; uniform float uTexW; uniform float uAspect; uniform vec3 uFog; uniform float uFogFar; uniform float uFogMax;',
        'varying vec2 fragCoord;',
        'float mirror(float u) { float m = mod(u, 2.0); return m < 1.0 ? m : 2.0 - m; }',
        'void main() {',
        `  float dx = fragCoord.x - ${CANVAS_W / 2}.0; float dy = (resolution.y - fragCoord.y) + 0.5;`,
        `  float t = (${BY - HY}.0 + uDepth) / dy; float z = ${T.D}.0 * t - ${T.D}.0;`,
        '  float u = mirror((dx * t + uCam) / uTexW + 0.5); float v = mirror((z + uDist) * 100.0 / (uTexW * uAspect));',
        '  vec3 c = texture2D(iChannel0, vec2(u, v)).rgb; float f = clamp(z / uFogFar, 0.0, uFogMax);',
        '  gl_FragColor = vec4(mix(c, uFog, f), 1.0);',
        '}'].join('\n');
      try {
        const base = new Phaser.Display.BaseShader('ow-ground', frag, undefined, { uDist: { type: '1f', value: 0 }, uCam: { type: '1f', value: 0 }, uDepth: { type: '1f', value: 0 }, uTexW: { type: '1f', value: 2400 }, uAspect: { type: '1f', value: 4 / 3 },
          uFog: { type: '3f', value: { x: 0.9, y: 0.9, z: 0.92 } }, uFogFar: { type: '1f', value: 450 }, uFogMax: { type: '1f', value: 0.8 } });
        return this.add.shader(base, 0, HY, CANVAS_W, CANVAS_H - HY).setOrigin(0, 0).setDepth(DEPTH.field + 0.05).setVisible(false);
      } catch (err) { console.warn('[open-world] no ground shader:', err && err.message); return null; }
    }
    /** the world: its way, depth, fog, ground picture, scenery rows and obstacle pictures. null clears it (the place returns) */
    setWorld(w) {
      const gs = this.gameState, ok = !!w && typeof w === 'object' && !Array.isArray(w), num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
      gs.world = ok ? { way: MEDIA[w.way] ? w.way : 'air', depth: Math.max(0, num(w.depth, 0)), texW: Math.max(200, num(w.texW, 2400)), aspect: Math.max(0.2, num(w.aspect, 4 / 3)),
        fog: { far: Math.max(10, num(w.fog && w.fog.far, 450)), max: clamp(num(w.fog && w.fog.max, 0.8), 0, 1), col: isHex(w.fog && w.fog.col) ? w.fog.col : '#E6E9EF' },
        marks: isHex(w.marks) ? w.marks : '#FFFFFF', tint: clamp(num(w.tint, 0.07), 0, 0.3), groundCol: isHex(w.groundCol) ? w.groundCol : '',
        ground: typeof w.ground === 'string' ? w.ground : '', rows: Array.isArray(w.rows) ? w.rows.slice(0, 4) : [], hazards: Array.isArray(w.hazards) ? w.hazards.slice(0, 2) : [] } : null;
      this._worldKeys = {}; this._syncWay();
      if (!gs.world) { this._applyBg(); this._paintRoad(); this._paintHazards(); this._redraw(); return; }
      const W2 = gs.world, put = (slot, url) => { if (!url || typeof url !== 'string') return; const key = this._urlToKey('ow-' + slot, url); this._loadTextureFromUrl(url, key, () => { if (this.gameState.world !== W2) return; this._worldKeys[slot] = key; if (slot === 'ground' && this.groundShader) this.groundShader.setChannel0(key); this._redraw(); }); };
      put('ground', W2.ground); W2.rows.forEach((r, i) => put('row' + i, r && r.url)); W2.hazards.forEach((u, i) => put('hz' + i, u));
      if (!this.groundShader && W2.groundCol) { gs.field.color = W2.groundCol; this._paintField(); }   // no WebGL: the ground's own colour, in today's bands
      this._paintRoad(); this._paintHazards(); this._applyBg(); this._measureRide(); this._redraw();
    }
    /** the world's ground and one light, each frame */
    _worldFrame(dist, cam) {
      const W2 = this.gameState.world, gk = W2 && this._worldKeys.ground, sh = this.groundShader, on = !!(gk && sh);
      if (sh) { sh.setVisible(on); if (on) { const per = (2 * W2.texW * W2.aspect) / 100, f = hexToRgb(W2.fog.col);
        sh.setUniform('uDist.value', ((dist % per) + per) % per); sh.setUniform('uCam.value', cam); sh.setUniform('uDepth.value', W2.depth); sh.setUniform('uTexW.value', W2.texW); sh.setUniform('uAspect.value', W2.aspect);
        sh.setUniform('uFog.value', { x: f[0] / 255, y: f[1] / 255, z: f[2] / 255 }); sh.setUniform('uFogFar.value', W2.fog.far); sh.setUniform('uFogMax.value', W2.fog.max); } }
      this.fieldImg.setVisible(!on);
      this.worldTint.setVisible(!!W2); if (W2) this.worldTint.setFillStyle(hexToNum(W2.fog.col), W2.tint);
    }
    /** the world's scenery: 2 or 3 picture rows at the edges, each piece a little larger or smaller, mirrored on the right so fronts face the lanes */
    _worldRows(P, dist, depthOf) {
      const W2 = this.gameState.world;
      W2.rows.forEach((row, i) => { const key = this._worldKeys['row' + i]; if (!key || !row) return;
        const dm = textureNativeDims(this, key), wpx = Math.max(8, Number(row.w) || 200), kk = wpx / (dm.w || 1), gap = Math.max(2, Number(row.gap) || 20), at = Number(row.at) || 1, off = Number(row.off) || 3, lift0 = Number(row.lift) || 0, grounded = row.grounded !== false;
        for (const sg of [-1, 1]) { const at2 = at + (sg > 0 ? gap / 2 : 0);
          for (let k = Math.ceil((dist + NEAR - at2) / gap); ; k++) {
            const z = k * gap + at2 - dist; if (z > 82) break; const q = P(sg * (ROAD + off) * LANE, z), j = rnd(k * 7 + i * 31 + (sg > 0 ? 3 : 0)), sc = q.s * kk * (0.9 + 0.2 * j);
            if (Math.abs(q.x - CANVAS_W / 2) > CANVAS_W / 2 + (dm.w || 1) * sc / 2) continue;
            const a = clamp((82 - z) / 14, 0, 1) * (1 - 0.35 * clamp(z / 60, 0, 1)), dp = depthOf(z), lift = (lift0 + (row.bob ? Math.sin(this._clock * 1.3 + k) * 8 : 0)) * q.s;
            if (grounded && !lift0 && q.s > 0.2) this._spr('os-shadow', dp - 0.01).setPosition(q.x, q.y).setDisplaySize((dm.w || 1) * sc * 0.9, (dm.w || 1) * sc * 0.12).setAlpha(0.4 * a);
            this._spr(key, dp).setOrigin(0.5, grounded ? 1 : 0.5).setPosition(q.x, q.y - lift).setScale(sc).setFlipX(grounded ? sg > 0 : j > 0.5).setAlpha(a);
          } } });
    }

    _render() {
      const gs = this.gameState, PL = this._place(), e = this._eng(), cam = (e.fin ? e.fin.startX : e.wx) * T.CAM, show = gs.showCast || (gs.isDemo && !!this.attract);
      const P = (wpx, z) => RoadEngine.project(wpx, z, cam), dist = e.dist, t = this._clock, live = e === this.engine;
      for (const c of this.clouds) { c.setVisible(gs.clouds && !gs.bgCustomTexture && !PL.indoor).setX(((c.x0 + t * c.sp - cam * 0.04) % (CANVAS_W + 260) + CANVAS_W + 260) % (CANVAS_W + 260) - 130); }
      // the road, on one Graphics: slices of its colour, soft bands, lane marks, kerbs (each a pair of triangles)
      const g = this.g; g.clear();
      this._worldFrame(dist, cam);   // the build's world, when there is one: its ground picture and its light
      const roadEnd = PL.gate === 'store' && gs.finish.show !== false ? T.D * ((BY - HY) / (STORE.floor - HY) - 1) : Infinity;
      this._ground(e, cam, P, roadEnd);   // the place: its ground, its lines, its walls (a world: its lane marks only)
      const strip = (wa, wb, z0, z1, col, a) => { z0 = Math.max(z0, NEAR); if (z1 <= z0) return; const p0 = P(wa * LANE, z0), p1 = P(wb * LANE, z0), p2 = P(wb * LANE, z1), p3 = P(wa * LANE, z1); this._quad(col, a, p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y); };
      if (e.turbo > 0 && live) { const a = clamp(e.turbo / 0.5, 0, 1) * 0.3; for (let i = 0; i < 10; i++) { const wx = (i < 5 ? -1 : 1) * (2.7 + (i % 5) * 0.8), ph = (dist * 0.09 + i * 0.37) % 1, z = 40 * (1 - ph); strip(wx - 0.012 - 0.02 * ph, wx + 0.012 + 0.02 * ph, Math.max(NEAR, z - 3 - 4 * ph), z, 0xFFFFFF, a); } }
      { const sp = PL.ground.specks || PL.ground.gaps, big = PL.ground.gaps ? 3 : 1, tint = sp ? hexToNum(sp.col) : 0;   // soft marks on the ground beside the strip: the place says which, if any
        for (const tf of this.tufts) { const z = ((tf.z0 - dist) % 84 + 84) % 84 - 2.5, q = P(tf.wx * LANE, z); tf.im.setVisible(!!sp && !gs.world && q.x > -90 && q.x < CANVAS_W + 90).setPosition(q.x, q.y).setDisplaySize(tf.r * q.s * 4.4 * big, tf.r * q.s * 1.2 * big).setTint(tint).setAlpha((sp ? sp.a : 0) * clamp((70 - z) / 20, 0, 1)); } }
      this.hazeImg.setVisible(true).setAlpha(PL.gate === 'store' ? 0.22 : 1);

      const isStore = PL.gate === 'store', showArch = gs.finish.show !== false;
      const arch = this.archImg;
      if (isStore) {
        arch.setTexture('storefront').setPosition(STORE.x, STORE.floor)
          .setDisplaySize(STORE.w * STORE.scale, STORE.h * STORE.scale);
      } else {
        const w = 56 + (live ? 28 * e.progress() : 0);
        arch.setTexture(e.mode === 'finish' ? 'os-arch-plain' : 'os-arch').setPosition(CANVAS_W / 2, HY + 7).setDisplaySize(w, w * 640 / 512);
      }
      arch.setVisible(showArch).setAlpha(1).setDepth(DEPTH.arch);
      const doorFrame = Math.round(clamp((e.finishProgress() - 0.72) / 0.20, 0, 1) * DOOR.frames);
      this.storeDoor.setVisible(isStore && showArch && doorFrame > 0);
      if (doorFrame > 0) this.storeDoor.setTexture('store-door-' + doorFrame);

      // everything on and beside the road, ordered by how far away it is
      const depthOf = (z) => DEPTH.world + 10 * (1 - z / ZFAR);
      if (gs.showRoadside) { if (gs.world) this._worldRows(P, dist, depthOf); else this._scenery(P, dist, depthOf); }
      if (show) for (const ob of e.objs) {
        const q = P(e.laneX(ob.lane), ob.z), s = q.s, a = clamp((ZFAR - ob.z) / 12, 0, 1) * clamp(1 + ob.z / 2.2, 0, 1), d = depthOf(ob.z);
        if (ob.kind === 'c') {
          const collectible = true, pk = gs.pickups[ob.v] || gs.pickups[0];   // every food on the road can be grabbed and looks the same, needed or not (Sanket, 8 Dec: "let it get collected even when the bar is full")
          const m = pk.scale * (collectible ? 1 : 0.90), y = q.y - ((collectible ? 53 : 34) + Math.sin(t * 5 + ob.bob) * 5) * s, dm = textureNativeDims(this, pk.key), k = Math.min(ITEM * s * m / (dm.w || 1), ITEM * s * m / (dm.h || 1));
          this._spr('os-shadow', d - 0.02).setPosition(q.x, q.y).setDisplaySize(68 * s, 16 * s).setAlpha((gs.world ? gs.world.way === 'air' : PL.noShadow) ? 0 : 0.7 * a);
          if (collectible && ob.z < 36) {
            const center = y - dm.h * k / 2, size = Math.max(dm.h, dm.w) * k;
            const glow = a * clamp((36 - ob.z) / 12, 0, 1);
            this._spr('os-glow', d - 0.01).setPosition(q.x, center).setDisplaySize(size * 1.48, size * 1.48).setAlpha(glow * 0.8);
            this._spr('os-ring', d - 0.005).setPosition(q.x, center).setDisplaySize(size * 1.22, size * 1.22).setRotation(t * 0.55).setAlpha(glow * 0.6);
          }
          const pic = this._spr(pk.key, d).setOrigin(0.5, 1).setPosition(q.x, y).setDisplaySize((dm.w || 1) * k, (dm.h || 1) * k).setAlpha(a); if (!collectible) pic.setAlpha(a * 0.45);
          if (ob.v === 0) pic.setOrigin(0.5).setPosition(q.x, y - dm.h * k / 2).setRotation(-0.30);
          pic.obRef = ob;
          if (ob.bonus) { this._spr('os-ring', d + 0.01).setPosition(q.x, y - 54 * s * m).setDisplaySize(162 * s, 162 * s).setRotation(t * 1.6).setAlpha(a); if (s > 0.2) this._spr('os-tag', d + 0.02).setPosition(q.x, y - 150 * s * m - 22 * s).setDisplaySize(80 * Math.max(0.36, s), 40 * Math.max(0.36, s)).setAlpha(a); }
        } else {
          const cone = ob.type === 'cone', hz = cone ? 1.5 : 1.7;
          this._spr('os-shadow', d - 0.02).setPosition(q.x + 6 * s, q.y).setDisplaySize((cone ? 88 : 124) * s * hz, (cone ? 20 : 26) * s * hz).setAlpha((gs.world ? gs.world.way : PL.medium) === 'road' ? 0.85 * a : 0);
          // the build's own obstacle picture (the cast sheet's), else the world's, else the way's code art; at the size the code art has
          const hk = gs.hazardPics[cone ? 0 : 1] || gs.hazardPics[0] || (gs.world && (this._worldKeys['hz' + (cone ? 0 : 1)] || this._worldKeys.hz0));
          let pic;
          if (hk) { const dm = textureNativeDims(this, hk), wpx = (cone ? 118 : 150) * s * hz, lift = MEDIUM.kind === 'sky' ? 40 * s : 0; pic = this._spr(hk, d).setOrigin(0.5, 1).setPosition(q.x, q.y - lift).setDisplaySize(wpx, wpx * (dm.h || 1) / (dm.w || 1)).setAlpha(a); }
          else pic = this._spr(cone ? 'os-cone' : 'os-bar', d).setOrigin(0.5, cone ? 218 / 230 : 180 / 190).setPosition(q.x, q.y).setScale(s / 2 * hz).setAlpha(a);
          pic.obRef = ob;
          const wa = clamp((ob.z - 5) / 6, 0, 1) * a; if (wa > 0) { const r = Math.max(13, 24 * s); this._spr('os-warn', d + 0.01).setPosition(q.x, q.y - (cone ? 104 : 88) * s * hz - r - 6 + Math.sin(t * 9) * 2).setDisplaySize(r * 2.2, r * 2.2).setAlpha(wa); }
        }
      }
      this._renderRide(show, e, cam);
      this._renderHud(e);
      this._air();
      this.vig.setTint(hexToNum(gs.accent.b)).setAlpha(live && e.turbo > 0 ? 0.3 * clamp(e.turbo / 0.5, 0, 1) : 0);
      this._endFrame();
    }

    // ── The place (journal D17) ──
    _place() { return PLACES[this.gameState.place] || PLACES[PLACE_DEFAULT]; }
    _c(v) { const a = this.gameState.accent; return v === 'A' ? a.a : v === 'B' ? a.b : v; }
    _cols(list) { return (list || []).map((v) => this._c(v)); }
    /** the light at the far end: the sky's own outdoors, the room's indoors */
    _hazeCol() { const PL = this._place(); if (PL.gate === 'store') return '#FFC482'; if (this.gameState.world) return this.gameState.world.fog.col; return PL.indoor ? PL.haze : mixHex(this.bgColor, '#FFFFFF', lumOf(this.bgColor) < 0.22 ? 0.44 : 0.62); }
    /** a colour as a number, hazed by how far away it is (s = its size on screen) and shaded: numbers only, it runs for every piece of a wall each frame */
    _hz(col, s, shade = 0) {
      let c = this._rgbc.get(col); if (!c) { c = hexToRgb(col); this._rgbc.set(col, c); }
      const h = this._hazeRgb, k = 0.62 * Math.pow(1 - clamp(s / 0.6, 0, 1), 1.6), d = 1 - shade, f = (i) => Math.round(c[i] * d + (h[i] - c[i] * d) * k);
      return (f(0) << 16) | (f(1) << 8) | f(2);
    }
    /** a ground colour as slices from the far end to the near edge: hazed far away, the colour itself near, a little shade at the foot */
    _sl(col) {
      let s = this._slc.get(col); if (s) return s;
      const far = this._hazeCol(), stops = [[0, mixHex(col, far, 0.62)], [0.22, mixHex(col, far, 0.16)], [0.6, col], [1, mixHex(col, '#000000', 0.14)]], N = 34; s = [];
      for (let i = 0; i < N; i++) { const u = Math.pow((i + 0.5) / N, 1.5); let a = stops[0], b = stops[stops.length - 1]; for (let k = 0; k < stops.length - 1; k++) if (u >= stops[k][0] && u <= stops[k + 1][0]) { a = stops[k]; b = stops[k + 1]; } s.push({ u0: Math.pow(i / N, 1.5), u1: Math.pow((i + 1) / N, 1.5), col: hexToNum(mixHex(a[1], b[1], (u - a[0]) / Math.max(1e-6, b[0] - a[0]))) }); }
      this._slc.set(col, s); return s;
    }
    /** a new place: its textures, its far end, its pooled pictures */
    setPlace(id) {
      const gs = this.gameState, next = PLACES[id] ? id : PLACE_DEFAULT; if (next === gs.place && this._placed) return; gs.place = next; this._placed = true; this._syncWay();
      for (const key of Object.keys(this.pools)) if (/^os-r\d/.test(key)) { this.pools[key].forEach((im) => im.destroy()); delete this.pools[key]; delete this._used[key]; }   // a row's texture changes size with the place
      this._paintAll(); this._repaintFar(); this._redraw();
    }
    _repaintFar() { this._applyBg(); }
    /** which picture is the far end: a planner's (or a build's) sky picture outdoors; in a room always the painted room, because a room has no sky */
    _applyBg() {
      const gs = this.gameState; if (!this.bg) return;
      if (gs.bgPictureKey && !this._place().indoor && this.textures.exists(gs.bgPictureKey)) { gs.bgCustomTexture = true; this.bg.setTexture(gs.bgPictureKey); const d = textureNativeDims(this, gs.bgPictureKey); this._placeBg(d.w, d.h); }
      else { gs.bgCustomTexture = false; this.bg.setTexture(this._buildBgTexture(this.bgColor)); this._placeBg(CANVAS_W, CANVAS_H); }
    }

    /** the ground of the place, on the one Graphics, far to near: bands of colour, then its lines */
    _ground(e, cam, P, roadEnd) {
      const gs = this.gameState, PL = this._place(), G = PL.ground, d = e.dist, R = gs.road, num = (v) => hexToNum(this._c(v)), marks = gs.lanes === 3 ? [-0.5, 0.5] : [0];
      if (gs.world && this._worldKeys.ground && this.groundShader) {   // a world draws its own ground: only the lane marks, in the tone that reads against it (dashes, floats or lights, by way)
        const W2 = gs.world, col = hexToNum(W2.marks), m = W2.way === 'road' ? [6, 2.4, 0.055] : W2.way === 'water' ? [3, 0.9, 0.047] : [1.6, 0.5, 0.04], o = d % m[0];
        const stripW = (wa, wb, z0, z1, a) => { z0 = Math.max(z0, NEAR); if (z1 <= z0) return; const p0 = P(wa * LANE, z0), p1 = P(wb * LANE, z0), p2 = P(wb * LANE, z1), p3 = P(wa * LANE, z1); this._quad(col, a, p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y); };
        for (let k = -1; k < Math.ceil(72 / m[0]); k++) { const z0 = k * m[0] - o; for (const wx of marks) stripW(wx - m[2], wx + m[2], z0, z0 + m[1], 0.85 * clamp((70 - z0) / 20, 0, 1) * (1 - clamp(z0 / W2.fog.far, 0, W2.fog.max))); }
        return;
      }
      const sb = (CANVAS_H + 30 - HY) / (BY - HY), ys = (s) => HY + (BY - HY) * s, xw = (w, s) => CANVAS_W / 2 + (w * LANE - cam) * s;
      const endScale = T.D / (T.D + roadEnd);
      const band = (wa, wb, col, a = 1) => { for (const sl of this._sl(col)) { const s0 = Math.max(endScale, sl.u0 * sb), s1 = sl.u1 * sb; if (s1 <= s0) continue; this._quad(sl.col, a, xw(wa, s0), ys(s0), xw(wb, s0), ys(s0), xw(wb, s1), ys(s1) + 0.6, xw(wa, s1), ys(s1) + 0.6); } };
      const strip = (wa, wb, z0, z1, col, a) => { z0 = Math.max(z0, NEAR); z1 = Math.min(z1, roadEnd); if (z1 <= z0) return; const p0 = P(wa * LANE, z0), p1 = P(wb * LANE, z0), p2 = P(wb * LANE, z1), p3 = P(wa * LANE, z1); this._quad(col, a, p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y); };
      if (G.boards || G.tiles) { const B2 = G.boards || G.tiles, col = hexToNum(B2.col); for (let k = -16; k <= 16; k++) strip(k * B2.every - 0.012, k * B2.every + 0.012, NEAR, 300, col, B2.a * 0.8);
        const o = d % B2.seam; for (let k = -1; k * B2.seam - o < 56; k++) { const z = k * B2.seam - o; if (G.tiles) strip(-8, 8, z, z + 0.05 + Math.max(0, z) * 0.004, col, B2.a * clamp((60 - z) / 30, 0, 1)); else for (let i = -9; i < 9; i++) { const zz = z + rnd(i + 200) * B2.seam; strip(i * B2.every, (i + 1) * B2.every, zz, zz + 0.06, col, B2.a * clamp((50 - zz) / 25, 0, 1)); } } }
      for (const sg of [-1, 1]) for (const [a, b, col] of G.bands || []) band(sg * (ROAD + a), sg * (ROAD + b), col);
      const rc = isHex(R.color) ? R.color : G.road;
      if (rc === 'rug') { band(-ROAD, ROAD, mixHex(this._c('A'), '#FFFFFF', 0.74)); const o = d % 3, pc = hexToNum(mixHex(this._c('A'), '#FFFFFF', 0.5)); for (let k = -1; k < 20; k++) { const z = k * 3 - o; for (const wx of [-1.2, 0, 1.2]) strip(wx - 0.16, wx + 0.16, z, z + 1.1, pc, 0.5); }
        const o2 = d % 0.8; for (const sg of [-1, 1]) for (let k = -2; k < 50; k++) { const z = k * 0.8 - o2; strip(sg * (ROAD + 0.1), sg * (ROAD + 0.2), z, z + 0.12, 0xF6EFE2, 0.9); } }   // a rug runner: its pattern, its tassels
      else if (rc === 'light') band(-ROAD, ROAD, '#FFFFFF', 0.2); else band(-ROAD, ROAD, rc);
      if (PL.gate === 'store') {
        // Paving panels and lane markings share the course distance and move together.
        const spacing = 5.2, first = Math.floor((d + NEAR) / spacing);
        for (let i = first; i * spacing - d < 70; i++) {
          const z = i * spacing - d;
          for (let lane = 0; lane < 3; lane++) {
            if ((i + lane) % 2 === 0) strip(lane === 0 ? -ROAD : lane - 1.5, lane === 2 ? ROAD : lane - 0.5, z, z + spacing, 0xffce70, 0.15);
          }
        }
      }
      if (G.waves) for (let i = 0; i < 30; i++) { const z = ((rnd(i + 300) * 80 - d) % 80 + 80) % 80 - 2, wx = (rnd(i + 340) * 2 - 1) * 9, w = 0.5 + rnd(i + 380) * 0.9; strip(wx - w, wx + w, z, z + 0.08 + z * 0.02, 0xFFFFFF, 0.22 * clamp((70 - z) / 20, 0, 1)); }
      if (G.grooves) { const gc = hexToNum(G.grooves.col); for (const wx of [-1.18, -0.82, -0.18, 0.18, 0.82, 1.18]) strip(wx - 0.03, wx + 0.03, NEAR, 300, gc, G.grooves.a); }
      if (G.edge) for (const sg of [-1, 1]) strip(sg * ROAD, sg * (ROAD + G.edge.w), NEAR, 300, hexToNum(G.edge.col), 0.9);
      if (G.kerb) { const kw = G.kerbW || 0.15, kc = isHex(R.kerb) ? [R.kerb, G.kerb[0] === G.kerb[1] ? R.kerb : '#FFFFFF'] : G.kerb.map((v) => this._c(v)), o = d % 8;
        for (let k = -1; k < 20; k++) { const z0 = k * 4 - o, col = kc[k & 1], s = T.D / (T.D + Math.max(0, z0 + 2)); for (const sg of [-1, 1]) { strip(sg * ROAD, sg * (ROAD + kw), z0, z0 + 4, this._hz(col, s), 1); if (kw > 0.1) strip(sg * (ROAD + kw), sg * (ROAD + kw + 0.07), z0, z0 + 4, this._hz(col, s, 0.34), 1); } }
        for (const sg of [-1, 1]) strip(sg * (ROAD - 0.02), sg * ROAD, NEAR, 300, 0x000000, 0.2); }
      if (G.lanes) { const L = G.lanes, o = d % L.every, col = isHex(R.marks) ? hexToNum(R.marks) : num(L.col); for (let k = -1; k < 12; k++) { const z0 = k * L.every - o; for (const wx of marks) strip(wx - L.w, wx + L.w, z0, z0 + L.len, col, L.a); } }
      if (G.floats) { const o = d % 2, i0 = Math.floor(d / 2), fc = isHex(R.kerb) ? [0xFFFFFF, hexToNum(R.kerb)] : G.floats.map(num); for (let k = -1; k < 36; k++) { const z0 = k * 2 - o; for (const wx of marks) strip(wx - 0.045, wx + 0.045, z0, z0 + 0.55, fc[(k + i0) & 1], 0.9); } for (const sg of [-1, 1]) strip(sg * ROAD, sg * (ROAD + 0.06), NEAR, 300, 0xFFFFFF, 0.4); }
      if (G.lights) { const o = d % 4, lc = isHex(R.kerb) ? [0xFFFFFF, hexToNum(R.kerb)] : G.lights.map(num); for (let k = -1; k < 19; k++) { const z0 = k * 4 - o, z1 = z0 + 0.5 + Math.max(0, z0) * 0.02; for (const wx of marks) strip(wx - 0.03, wx + 0.03, z0, z1, lc[0], 0.6); for (const sg of [-1, 1]) strip(sg * ROAD, sg * (ROAD + 0.08), z0, z1, lc[1], 0.95); } }
      if (G.glints) for (let i = 0; i < 12; i++) { const z = ((i * 6.3 + 1.7 - d) % 72 + 72) % 72, wx = (((i * 0.618) % 1) * 2 - 1) * (ROAD - 0.35); strip(wx - 0.24, wx + 0.24, z, z + 0.1 + z * 0.03, 0xFFFFFF, G.glints); }
      if (PL.indoor) { const yc = (s) => HY - (CEIL - (BY - HY)) * s, o = d % 6, light = hexToNum(PL.far.light);   // the ceiling lights run away overhead, and show in the floor
        for (let k = 12; k >= -1; k--) { const z0 = Math.max(NEAR, k * 6 - o), z1 = k * 6 - o + 2.4; if (z1 <= z0) continue; const s0 = T.D / (T.D + z0), s1 = T.D / (T.D + z1);
          for (const wx of PL.lights) { this._quad(light, 1, xw(wx - 0.34, s0), yc(s0), xw(wx + 0.34, s0), yc(s0), xw(wx + 0.34, s1), yc(s1), xw(wx - 0.34, s1), yc(s1)); strip(wx - 0.34, wx + 0.34, z0, z1, 0xFFFFFF, 0.22); } } }
      this._walls(e, cam, roadEnd);
    }
    /** the walls that run along the strip, bay by bay, far to near. A near bay is drawn in full; a far one in a few pieces (it is a few pixels) */
    _walls(e, cam, roadEnd) {
      const PL = this._place(), d = e.dist, wc = this.gameState.walls.color, own = isHex(wc); this._wallBoxes = [];
      for (const wall of PL.walls) { const wl = (ROAD + wall.off) * LANE, h = wall.h, k0 = Math.floor((d + NEAR) / wall.bay);
        for (let k = k0 + Math.ceil(84 / wall.bay); k >= k0; k--) { const z0 = Math.max(k * wall.bay - d, NEAR), z1 = Math.min((k + 1) * wall.bay - d, roadEnd); if (z1 <= z0 + 0.01) continue; const near = z0 < 22, sm = T.D / (T.D + (z0 + z1) / 2), idx = ((k % 6) + 6) % 6;
          for (const sg of [-1, 1]) { const lit = sg > 0 ? 0 : 0.1, wx = sg * wl - cam;
            const quad = (u0, u1, v0, v1, col, al = 1, flat = false) => { const sa = T.D / (T.D + z0 + (z1 - z0) * u0), sb2 = T.D / (T.D + z0 + (z1 - z0) * u1), xa = CANVAS_W / 2 + wx * sa, xb = CANVAS_W / 2 + wx * sb2, ya = HY + (BY - HY) * sa, yb = HY + (BY - HY) * sb2;
              this._quad(flat ? col : this._hz(col, sm, lit), al, xa, ya - h * v0 * sa, xb, yb - h * v0 * sb2, xb, yb - h * v1 * sb2, xa, ya - h * v1 * sa); };
            if (wall.style === 'campaign') {
              const cream = idx % 2 === 0, face = cream ? '#FFE5AA' : '#DF3E1B';
              quad(0, 1, 0, 1, face);
              quad(0, 1, 0, 0.18, '#A35A3A');
              quad(0, 1, 0.17, 0.22, '#EBAB70');
              quad(0, 1, 0.93, 1, cream ? '#FFF2CF' : '#FA7540');
              quad(0.98, 1, 0.2, 1, '#994623', 0.22);
              if (near && k * wall.bay - d >= NEAR) {
                const crown = [[0.30,0.70],[0.40,0.55],[0.50,0.78],[0.60,0.55],[0.70,0.70],[0.64,0.34],[0.36,0.34]];
                const color = cream ? 0xf1a139 : 0xffcf70;
                const corner = ([u,v]) => { const sc = T.D / (T.D + z0 + (z1-z0)*u); return [CANVAS_W/2 + wx*sc, HY + (BY-HY-h*v)*sc]; };
                const vertices = crown.map(corner);
                const g = this.g; g.fillStyle(color, 1);
                for (const [a,b,c] of [[0,1,6],[1,5,6],[1,3,5],[1,2,3],[3,4,5]]) g.fillTriangle(...vertices[a], ...vertices[b], ...vertices[c]);
              }
            } else if (wall.style === 'boards') { quad(0, 1, 0, 1, own ? wc : [this._c('B'), '#FFFFFF', this._c('A')][idx % 3]); quad(0, 1, 0.86, 1, 0xFFFFFF, 0.35, true); quad(0, 1, 0, 0.12, 0x0B1220, 0.18, true); if (near) quad(0.96, 1, 0, 1, 0x0B1220, 0.2, true); }
            else if (wall.style === 'snowbank') { quad(0, 1, 0, 1, own ? wc : '#DDE9F6'); quad(0, 1, 0.6, 1, '#FFFFFF'); }
            else if (wall.style === 'bank') { quad(0, 1, 0, 1, own ? wc : '#3F8F52'); quad(0, 1, 0.75, 1, '#7CC97A'); }
            else if (wall.style === 'room') { const w0 = own ? wc : PL.far.wall; quad(0, 1, 0, 1, w0); quad(0, 1, 0, 0.045, '#FFFFFF'); quad(0, 1, 0.3, 0.315, w0, 1); quad(0, 1, 0.3, 0.315, 0x0B1220, 0.1, true);
              if (idx % 2 === 0) { quad(0.2, 0.8, 0.42, 0.8, '#FFFFFF'); quad(0.24, 0.76, 0.445, 0.775, sg > 0 ? '#CFE9FF' : mixHex(this._c('B'), '#FFFFFF', 0.55)); if (sg > 0 && near) quad(0.49, 0.51, 0.445, 0.775, '#FFFFFF'); } }
            else if (wall.style === 'aisle') { const sv = 0.42, vh = (sv - 0.02) / 4, pal = AISLE; quad(0, 1, 0, 1, own ? wc : PL.far.wall); quad(0, 1, sv, sv + 0.05, this._c('A')); quad(0, 1, 0, sv, '#D5DCE7');
              for (let r = 0; r < 4; r++) { const v0 = 0.02 + r * vh;
                if (!near) { quad(0.01, 0.5, v0 + vh * 0.16, v0 + vh * 0.9, pal[(k * 3 + r * 5 + (sg > 0 ? 2 : 0) + 600) % pal.length]); quad(0.5, 0.99, v0 + vh * 0.16, v0 + vh * 0.9, pal[(k * 5 + r * 3 + (sg > 0 ? 4 : 1) + 600) % pal.length]); continue; }
                for (let i = 0; i < 4; i++) { const col = pal[Math.floor(rnd(k * 17 + r * 5 + i + (sg > 0 ? 90 : 0)) * (pal.length + 2))] || (i % 2 ? this._c('B') : this._c('A')); quad(i / 4 + 0.012, (i + 1) / 4 - 0.012, v0 + vh * 0.16, v0 + vh * 0.9, col); quad(i / 4 + 0.012, (i + 1) / 4 - 0.012, v0 + vh * 0.5, v0 + vh * 0.62, 0xFFFFFF, 0.5, true); }
                quad(0, 1, v0, v0 + vh * 0.14, '#FFFFFF'); quad(0, 1, v0 + vh * 0.02, v0 + vh * 0.09, this._c('B')); }
              if (near) quad(0, 0.02, 0, sv, '#9AA5B8'); if (idx % 3 === 0) { quad(0.2, 0.8, 0.6, 0.78, this._c('B')); quad(0.26, 0.74, 0.66, 0.7, '#FFFFFF'); } }
            if (z0 > 1 && z0 < 16) { const sa = T.D / (T.D + z0), sb2 = T.D / (T.D + z1), xa = CANVAS_W / 2 + wx * sa, xb = CANVAS_W / 2 + wx * sb2, ya = HY + (BY - HY) * sa, top = Math.max(120, Math.min(ya - h * sa, HY + (BY - HY) * sb2 - h * sb2)), x0 = clamp(Math.min(xa, xb), 4, CANVAS_W - 4), x1 = clamp(Math.max(xa, xb), 4, CANVAS_W - 4); if (x1 - x0 > 8) this._wallBoxes.push({ x: x0, y: top, w: x1 - x0, h: ya - top }); }
          } } }
    }
    /** what stands beside the strip on both sides, row by row, placed by the one camera rule, far to near */
    _scenery(P, dist, depthOf) {
      const PL = this._place(), shade = PL.medium === 'road' && !PL.indoor && !PL.noShadow;
      PL.rows.forEach((row, i) => { for (const sg of [-1, 1]) { const at = row.at + (sg > 0 ? row.gap / 2 : 0);
        for (let k = Math.ceil((dist + NEAR - at) / row.gap); ; k++) {
          const z = k * row.gap + at - dist; if (z > 82) break;
          // Keep the same size as each tree or shop approaches, including during lane changes.
          const variation = row.variation ? (rnd(k * 13 + i * 37 + sg * 5) * 2 - 1) * row.variation : 0;
          const kk = (row.k || 1) * (1 + variation);
          const alt = row.alt && ((k + (sg > 0 ? 1 : 0)) & 1), b = BOX[alt ? row.alt : row.art], q = P(sg * (ROAD + row.off) * LANE, z); if (Math.abs(q.x - CANVAS_W / 2) > CANVAS_W / 2 + b[0] * q.s / 4 * kk) continue;
          const a = clamp((82 - z) / 14, 0, 1), dp = depthOf(z), lift = row.lift ? (row.lift + (row.bob ? Math.sin(this._clock * 1.3 + k) * 8 : 0)) * q.s : 0;
          if (shade && !row.lift && q.s > 0.2) this._spr('os-shadow', dp - 0.01).setPosition(q.x + 6 * q.s, q.y).setDisplaySize(b[0] * 0.4 * q.s * kk, b[0] * 0.1 * q.s * kk).setAlpha(0.5 * a);
          this._spr(this.textures.exists(row.art) ? row.art : 'os-r' + i + (alt ? 'b' : ''), dp).setOrigin(b[2] / b[0], b[3] / b[1]).setPosition(q.x, q.y - lift).setScale(q.s / 2 * kk).setFlipX(!!row.flip && sg > 0).setAlpha(a);
        } } });
    }
    /** what is in the air: snow that falls, dust that blows */
    _air() {
      const kind = this.gameState.air ? this._place().air : null, n = kind === 'snow' ? 60 : kind === 'dust' ? 20 : 0, t = this._clock; this.airBits = this.airBits || [];
      while (this.airBits.length < n) this.airBits.push(this.add.image(0, 0, 'os-puff').setDepth(DEPTH.fx - 0.5));
      this.airBits.forEach((im, i) => { if (i >= n) { im.setVisible(false); return; }
        const snow = kind === 'snow', x = ((rnd(i + 20) * CANVAS_W + t * (snow ? 18 : 140) * (0.5 + rnd(i + 3))) % CANVAS_W + CANVAS_W) % CANVAS_W, y = snow ? (rnd(i + 40) * CANVAS_H + t * (60 + rnd(i) * 120)) % CANVAS_H : HY + 40 + rnd(i + 40) * 560, r = snow ? 4 + rnd(i + 60) * 8 : 4 + rnd(i + 60) * 5;
        im.setVisible(true).setPosition(x, y).setDisplaySize(snow ? r : r * 6, r).setTint(snow ? 0xFFFFFF : 0xFFECC4).setAlpha(snow ? 0.5 + rnd(i + 80) * 0.45 : 0.25 + rnd(i + 80) * 0.3); });
    }
    _renderRide(show0, e, cam) {
      const gs = this.gameState, r = gs.ride, p = e.finishProgress();
      const fade = e.fin ? clamp(1 - (e.fin.t - T.finish.duration) / 0.18, 0, 1) : 1;
      const show = show0 && !!r.box && fade > 0;
      this.car.setVisible(show); this.shadow.setVisible(show); if (this.hand) this.hand.setVisible(false); if (!show) return;
      // Interpolate the feet to the painted threshold. Perspective makes the first metres cover more screen space.
      const path = p / (0.42 + 0.58 * p), rs = 1 - 0.87 * path, rz = e.rz;
      const startX = CANVAS_W / 2 + (e.fin ? e.fin.startX : e.wx) - cam;
      const x = startX + (doorCentreX - startX) * path;
      const feetY = BY + 21 + (doorSillY - BY - 21) * path, y = feetY - 7 * rs;
      // Advance the gait with distance so slowing down or speeding up preserves the current stride.
      const stride = (e.dist + rz) / 10.4, phase = stride - Math.floor(stride);
      const run = clamp((e.v + (rz > 0 ? 16 : 0)) / 16, 0, 1);
      const fr = run > 0.05 ? [0, 1, 2, 1][Math.floor(phase * 4)] : 1;
      const key = 'runner-' + (fr + 1), d = textureNativeDims(this, key), sq = this._sq;
      const hop = 3 * run * Math.sin(phase * Math.PI * 2) ** 2;
      const k = RUNNER_W / (d.w || 1), ox = -(d.w || 1) * k / 2, oy = 8 + 16 * k - hop - (d.h || 1) * k, box = { x: 0, y: 0, w: d.w || 1, h: d.h || 1 };   // the frames share one canvas; their feet stand 16 px above its bottom edge
      this.shadow.setPosition(x, y + 6 * rs).setDisplaySize((166 - hop * 5) * rs, 38 * rs).setAlpha(MEDIUM.shadow * fade).setDepth(DEPTH.world + 10 * (1 - rz / ZFAR) + 0.04);
      this.rideImg.setTexture(key).setPosition(ox, oy).setScale(k); this.plateLogo.setVisible(false);
      this.car.setPosition(x + (this._shake > 0 ? Math.sin(this._clock * 70) * 4 * this._shake : 0), y).setRotation(e.tilt * 0.8).setScale(rs * (1 + sq * 0.06), rs * (1 - sq * 0.06)).setAlpha(fade).setDepth(DEPTH.world + 10 * (1 - rz / ZFAR) + 0.05);
      this._ride = { x, y, ox, oy, k, box };
      if (!e.fin && !gs.isDemo && !gs.paused && e.v > 6 && Math.random() < 0.22) this._puffs(1);
    }

    _renderHud(e) {
      const gs = this.gameState, ui = this.ui, on = gs.showPath && gs.showCast && e === this.engine; ui.clear();
      this.flagImg.setVisible(on); this.barStars.forEach((s) => s.setVisible(on)); this.barWords.forEach((w, i) => w.setVisible(on && !!gs.journey[i]).setText(gs.journey[i] || ''));
      if (!on) return;
      const p = e.progress(), { x, y, w, h } = BAR;
      ui.fillStyle(0x000000, 0.2); ui.fillRoundedRect(x, y + 2, w, h, 7); ui.fillStyle(hexToNum(gs.bar.track), 1); ui.fillRoundedRect(x, y, w, h, 7);
      ui.fillStyle(hexToNum(gs.bar.color), 1); ui.fillRoundedRect(x + 3, y + 3, Math.max(8, (w - 6) * p), 8, 4);
      this.barStars.forEach((s, i) => { const u = (i + 1) / 3; s.setPosition(x + w * u, y + 7).setDisplaySize(13, 13).setAlpha(p >= u ? 1 : 0.35); });
      ui.fillStyle(0xFFFFFF, 1); ui.fillCircle(x + 3 + (w - 6) * p, y + 7, 10); ui.fillStyle(0xD9DEEA, 1); ui.fillCircle(x + 5 + (w - 6) * p, y + 9, 6); ui.fillStyle(0xFFFFFF, 1); ui.fillCircle(x + 2 + (w - 6) * p, y + 6, 6);
    }

    // ---- Small effects ----
    _puffs(n) {
      if (!this._ride) return;
      for (let i = 0; i < n; i++) { const sx = Math.random() < 0.5 ? -26 : 26, im = this.add.image(this._ride.x + sx + (Math.random() - 0.5) * 10, BY + 26, 'os-puff').setDepth(DEPTH.ride - 0.05).setScale(0.3 + Math.random() * 0.3).setAlpha(0.5); this.tweens.add({ targets: im, y: BY + 50, scale: im.scale * 2.4, alpha: 0, duration: 420, ease: 'quad.out', onComplete: () => im.destroy() }); }
    }
    /** a hit knocks a grab off the ticket: its picture tumbles out from under its slot and falls away */
    _spill(slot) {
      if (!this.gameState.showCast) return;
      const gs = this.gameState, pk = (gs.pickups[slot] || gs.pickups[0]).key, from = (this.flyTo && this.flyTo[slot]) || PILL, d = textureNativeDims(this, pk), s = 66, k = Math.min(s / (d.w || s), s / (d.h || s));
      const im = this.add.image(from.x, from.y + 30, pk).setDepth(DEPTH.ui + 1).setDisplaySize((d.w || s) * k, (d.h || s) * k), dir = Math.random() < 0.5 ? -1 : 1;
      this.tweens.add({ targets: im, x: from.x + dir * 64, angle: dir * 210, duration: 640, ease: 'sine.out' });
      this.tweens.add({ targets: im, y: from.y + 290, alpha: 0, duration: 640, ease: 'quad.in', onComplete: () => im.destroy() });
    }
    /** a grab: a burst of small stars where the runner is */
    _sparkle(laneWx) {
      if (!this.gameState.showCast) return;
      const cam = this.engine.wx * T.CAM, x0 = CANVAS_W / 2 + (laneWx - cam), y0 = BY - 64;
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.random() * 0.5, d = 64 + Math.random() * 52, im = this.add.image(x0, y0, 'os-star').setDepth(DEPTH.fx).setScale(0.6 + Math.random() * 0.7).setTint(i % 2 ? 0xFFF6DC : 0xFFFFFF);
        this.tweens.add({ targets: im, x: x0 + Math.cos(a) * d, y: y0 + Math.sin(a) * d - 18, scale: 0.1, angle: 180, alpha: 0, duration: 380 + Math.random() * 160, ease: 'quad.out', onComplete: () => im.destroy() }); }
    }
    /** a collected item flies to the score */
    _fly(laneWx, bonus, v) {
      if (!this.gameState.showCast) return;
      const gs0 = this.gameState, pk = (gs0.pickups[v] || gs0.pickups[0]).key, to = (this.flyTo && this.flyTo[v]) || PILL, d = textureNativeDims(this, pk), s = 70, k = Math.min(s / (d.w || s), s / (d.h || s)), cam = this.engine.wx * T.CAM;
      const im = this.add.image(CANVAS_W / 2 + (laneWx - cam), BY - 70, pk).setDepth(DEPTH.ui + 1).setDisplaySize((d.w || s) * k, (d.h || s) * k), sx = im.scaleX, sy = im.scaleY;
      this.tweens.add({ targets: im, x: to.x, y: to.y, scaleX: sx * 0.45, scaleY: sy * 0.45, alpha: 0.5, duration: bonus ? 420 : 340, ease: 'cubic.in', onComplete: () => im.destroy() });
    }
    /** a note over the road: light words on a dark outline, clear of the finish on the horizon */
    _note(text, color = '#FFF3DC') {
      if (!text || !this.gameState.showCast) return null;
      const t = this.add.text(320, 228, text, { fontFamily: 'Flame, system-ui, sans-serif', fontSize: '44px', fontStyle: 'bold', color, resolution: 2 }).setOrigin(0.5).setLetterSpacing(2).setStroke(KV.brown, 8).setShadow(0, 2, 'rgba(0,0,0,0.35)', 5).setDepth(DEPTH.note);
      if (t.width > 560) t.setScale(560 / t.width);
      this._dropNote(); this._noteNow = t; const s0 = t.scale; t.setScale(s0 * 0.7);
      this.tweens.add({ targets: t, scale: s0, duration: 180, ease: 'back.out' });
      this.tweens.add({ targets: t, y: 208, alpha: 0, delay: 620, duration: 420, ease: 'sine.in', onComplete: () => t.destroy() });
      return t;
    }
    _levelNote(text) { const t = this._note(text, '#FFF3DC'); if (t) t.setFontSize(50); }
    _dropNote() { if (this._noteNow && this._noteNow.scene) { this.tweens.killTweensOf(this._noteNow); this._noteNow.destroy(); } this._noteNow = null; }

    endGame() {
      const gs = this.gameState;
      if (gs.gameOver) return;
      gs.gameOver = true; gs.score = this.engine.score; this.result = this.engine.result();
      const round = this._round, score = gs.score;
      setTimeout(() => { // a reset inside this beat starts a new round: this round's End must not land on it
        if (round !== this._round || !gs.gameOver) return;
        if (this._domOverlay && this._domOverlay.dataset.activeScene !== 'Game') return;
        if (window.PlayableTemplate) window.PlayableTemplate.transitionToEnd(score, this.result);
      }, 350);
    }

    // ---- Methods called by template.js ----
    /** the End: the road stopped at the gate, the ride gone through it; the gate stays (journal D12) */
    hideCastForEnd() { this.engine.posed = false; this._dropNote(); this._startAttract('finish'); this.gameState.showCast = false; this._render(); }
    /** the Splash: the game in the open (Lane Racer's start): a slow road and a trail the ride weaves along */
    showSplashRoad() { this.engine.posed = false; this._dropNote(); this._startAttract('weave'); this._render(); }

    /** Edit's pose: a trail, a bonus with its cone, a barrier, the Turbo on; held */
    poseForEdit() {
      const gs = this.gameState, PT = window.PlayableTemplate;
      this._dropNote(); this._sq = 0; this._shake = 0;
      this.engine.configure(this._cfg()); this.engine.pose();
      gs.showCast = true; gs.gameOver = false; if (PT && PT.syncTicket) PT.syncTicket(this.engine);
      this._render(); this.pause();
    }
    _cfg() { const gs = this.gameState; return { round: gs.timerSetting, difficulty: gs.difficulty, lanes: gs.lanes, hazards: gs.hazards, bonus: gs.bonus, turbo: gs.turbo, turboAt: gs.turboAt, lose: gs.lose, hit: this.hitCost, lead: this.countIn ? RoadEngine.TUNING.count : 0 }; }

    resetGame() {
      const gs = this.gameState;
      this._dropNote(); this._round += 1; this._sq = 0; this._shake = 0; this.result = null; this._steered = false; this._down = false; this._lens();
      this.engine = new RoadEngine({ ...this._cfg(), rand: this._seed ? RoadEngine.seeded(this._seed) : Math.random, botRand: this._seed ? RoadEngine.seeded(this._seed * 7919) : Math.random });
      gs.score = 0; gs.gameOver = false; gs.showCast = !gs.isDemo; this._shownTime = null;
      this._armAt = performance.now() + 140; // the tap that started the round is not also a steer
      if (window.PlayableTemplate) {
        window.PlayableTemplate.updateScoreDisplay(0, true); window.PlayableTemplate.updateTimerDisplay(Math.ceil(gs.timerSetting));
        if (window.PlayableTemplate.setTurbo) window.PlayableTemplate.setTurbo(false);
        if (window.PlayableTemplate.showHint) window.PlayableTemplate.showHint(!gs.isDemo);
      }
      if (!gs.isDemo && !this.engine.lead) this._levelNote(gs.words.level1);   // with a count-in the words sit above the numbers (main.js)
      this._render();
    }
    setDemoMode(isDemo) { this.gameState.isDemo = isDemo; if (isDemo) { this.gameState.showCast = false; this._dropNote(); if (!this.attract) this._startAttract('weave'); } }
    reconcileAudio() { this._reconcileAudio(); }
    pause() { this.gameState.paused = true; }
    resume() { this.gameState.paused = false; }
    /** a picture, a colour or a setting changed while Edit holds the pose: draw it again */
    _redraw() { if (this.engine.posed || this.gameState.paused) this._render(); }
    /** whether the Game screen is the one showing (the pose belongs to it alone) */
    _onGame() { return !this._domOverlay || this._domOverlay.dataset.activeScene === 'Game'; }
    /** a rule that shapes the round takes hold at once in Edit and before the first steer; a round in play keeps its own */
    _refresh() { if (this.engine.posed) { if (this._onGame()) this.poseForEdit(); } else if (!this.gameState.isDemo && !this.gameState.gameOver && this.engine.steers === 0 && this.engine.t < 1) this.resetGame(); else if (this.gameState.isDemo && this.attract) this._startAttract(this.attract.mode); }

    applyConfig({ timer, difficulty, sound, stageWorld, lanes, hazards, bonus, turbo, turboAt, loseCondition, clouds, roadside, showPath, place, air } = {}) {
      const gs = this.gameState;
      if (stageWorld !== undefined) { gs.stageWorld = !!stageWorld; this.setBackgroundColor(this.bgColor); }
      if (timer !== undefined && timer !== null && timer !== '') { gs.timerSetting = clamp(Number(timer) || 30, 15, 60); if ((gs.isDemo || gs.gameOver) && window.PlayableTemplate) window.PlayableTemplate.updateTimerDisplay(gs.timerSetting); this._refresh(); }
      if (difficulty !== undefined) { gs.difficulty = T.speed[difficulty] ? difficulty : 'normal'; this._refresh(); }
      if (lanes !== undefined) { gs.lanes = Number(lanes) === 2 ? 2 : 3; this._refresh(); }
      if (hazards !== undefined) { gs.hazards = hazards !== false; this._refresh(); }
      if (bonus !== undefined) { gs.bonus = bonus !== false; this._refresh(); }
      if (turbo !== undefined) { gs.turbo = turbo !== false; this._refresh(); }
      if (turboAt !== undefined) { gs.turboAt = clamp(Math.round(Number(turboAt)) || 6, 3, 10); this._refresh(); }
      if (loseCondition !== undefined) { gs.lose = loseCondition === 'three-lives' ? 'bumps' : 'none'; this._refresh(); }   // the fleet's names: timed-30s (the clock ends it), three-lives (the third bump ends it)
      if (clouds !== undefined) { gs.clouds = clouds !== false; this._redraw(); }
      if (roadside !== undefined) { gs.showRoadside = roadside !== false; this._redraw(); }
      if (place !== undefined) this.setPlace(place);   // the whole pack changes; every brand piece stays (journal D17)
      if (air !== undefined) { gs.air = air !== false; this._redraw(); }
      if (showPath !== undefined) { gs.showPath = showPath !== false; this._redraw(); }
      if (sound) { gs.sound = sound === 'off' ? 'off' : 'on'; this._reconcileAudio(); }
    }
    setWords(w = {}) { for (const k of Object.keys(this.gameState.words)) if (w[k] !== undefined) this.gameState.words[k] = String(w[k] ?? ''); if (w.journeyFrom !== undefined) this.gameState.journey[0] = String(w.journeyFrom ?? ''); if (w.journeyTo !== undefined) this.gameState.journey[1] = String(w.journeyTo ?? ''); this._redraw(); }
    setRoadStyle({ color, marksColor, kerbColor } = {}) { const r = this.gameState.road, put = (k, v) => { if (v !== undefined) r[k] = isHex(v) ? v : ''; }; put('color', color); put('marks', marksColor); put('kerb', kerbColor); this._redraw(); }   // empty = the place's own
    setBarStyle({ color, trackColor, font } = {}) { const b = this.gameState.bar; if (isHex(color)) b.color = color; if (isHex(trackColor)) b.track = trackColor; if (font) this.barWords.forEach((w) => w.setFontFamily(`'${font}', Geomanist, system-ui, sans-serif`)); this._redraw(); }
    setFieldStyle({ color } = {}) { if (color !== undefined) { this.gameState.field.color = isHex(color) ? color : ''; this._paintField(); this._redraw(); } }
    /** the brand's two accents: 'B' (color) and 'A' (color2) in the place's pack */
    setRoadsideStyle({ color, color2, show } = {}) { const a = this.gameState.accent; if (isHex(color)) a.b = color; if (isHex(color2)) a.a = color2; if (show !== undefined) this.gameState.showRoadside = show !== false; if (color !== undefined || color2 !== undefined) { this._paintAll(); this._repaintFar(); } this._redraw(); }
    setWallsStyle({ color } = {}) { if (color !== undefined) { this.gameState.walls.color = isHex(color) ? color : ''; this._redraw(); } }
    setHazardStyle({ color } = {}) { if (color !== undefined) { this.gameState.hazard.color = isHex(color) ? color : ''; this._paintHazards(); this._redraw(); } }
    setFinishStyle({ color, show } = {}) { const f = this.gameState.finish; if (isHex(color)) f.color = color; if (show !== undefined) f.show = show !== false; this._paintArch(); this._redraw(); }
    setBonusStyle({ color, text, font } = {}) { const b = this.gameState.bonusRing; if (isHex(color)) b.color = color; if (text !== undefined) b.text = String(text ?? ''); if (font) b.font = String(font); this._paintBonus(); this._redraw(); }
    setPickupStyle(i, { scale } = {}) { const p = this.gameState.pickups[i]; if (p && scale !== undefined) { p.scale = clamp(Number(scale) || 1, 0.5, 1.6); this._redraw(); } }
    setBonusPicStyle({ scale } = {}) { if (scale !== undefined) { this.gameState.bonusPic.scale = clamp(Number(scale) || 1, 0.5, 1.6); this._redraw(); } }
    setRideStyle({ scale, showLogo, plateY, plateWidth, show } = {}) {
      const r = this.gameState.ride;
      if (scale !== undefined) r.scale = clamp(Number(scale) || 1, 0.6, 1.4);
      if (showLogo !== undefined) r.showLogo = showLogo !== false; if (plateY !== undefined) r.plateY = clamp(Number(plateY) || 0.72, 0.3, 0.98); if (plateWidth !== undefined) r.plateW = clamp(Number(plateWidth) || MEDIUM.plateW, 0.1, 0.9);
      if (show !== undefined) r.show = show !== false; this._redraw();
    }
    setPickupTextureFromUrl(i, url) { const p = this.gameState.pickups[i]; if (!p || !url || typeof url !== 'string') return; const key = this._urlToKey('pickup' + i, url); this._loadTextureFromUrl(url, key, () => { p.key = key; p.custom = true; this._redraw(); }); }
    /** an obstacle's picture (i 0 = the one-lane slot, 1 = the wide one); the template's own placeholder keeps the code art */
    setHazardTextureFromUrl(i, url) {
      const pics = this.gameState.hazardPics; if (i !== 0 && i !== 1) return;
      if (!url || typeof url !== 'string' || /\/assets\/hazard-[12]\.png(\?|$)/.test(url)) { if (pics[i]) { pics[i] = null; this._redraw(); } return; }
      const key = this._urlToKey('hazard' + i, url); this._loadTextureFromUrl(url, key, () => { pics[i] = key; this._redraw(); });
    }
    setBonusTextureFromUrl(url) { if (!url || typeof url !== 'string') return; const key = this._urlToKey('bonus', url); this._loadTextureFromUrl(url, key, () => { this.gameState.bonusPic.key = key; this.gameState.bonusPic.custom = true; this._redraw(); }); }
    setRideTextureFromUrl(url) { if (!url || typeof url !== 'string') return; const key = this._urlToKey('plane', url); this._loadTextureFromUrl(url, key, () => { const r = this.gameState.ride; r.key = key; r.custom = true; this._measureRide(); this._redraw(); }); }
    /** the logo: on the finish's plate and on the ride's */
    setLogoFromUrl(url) { if (!url || typeof url !== 'string') return; const key = this._urlToKey('logo', url); this._loadTextureFromUrl(url, key, () => { this.gameState.logoKey = key; this._paintArch(); this._redraw(); }); }

    setBackgroundColor(hex) {
      if (typeof hex !== 'string' || !/^#?[0-9a-f]{6}$/i.test(hex.trim())) return;
      this.bgColor = hex; this._paintRoad();
      if (this.gameState.bgCustomTexture) { this._redraw(); return; }
      this.bg.setTexture(this._buildBgTexture(hex)); this._placeBg(CANVAS_W, CANVAS_H); this._redraw();
    }
    /** the sky's picture fills the part above the horizon (the field and the road are drawn over the rest) */
    _placeBg(w, h) { if (this.gameState.world && this.gameState.bgCustomTexture) { const s = Math.max(CANVAS_W / (w || CANVAS_W), (2 * (HY + 40)) / (h || CANVAS_H)); this.bg.setDisplaySize((w || CANVAS_W) * s, (h || CANVAS_H) * s).setOrigin(0.5, 0.5).setPosition(CANVAS_W / 2, HY); return; }   // a world's far end: its horizon (the picture's middle row) on the game's
      const s = Math.max(CANVAS_W / (w || CANVAS_W), (this.gameState.bgCustomTexture ? HY + 40 : CANVAS_H) / (h || CANVAS_H)); this.bg.setDisplaySize((w || CANVAS_W) * s, (h || CANVAS_H) * s).setOrigin(0.5, 0).setPosition(CANVAS_W / 2, 0); }
    setBackgroundBlur(amount) {
      const b = Math.max(0, Number(amount) || 0); this.gameState.bgBlur = b;
      if (!this.bg || !this.bg.preFX) return;
      this.bg.preFX.clear(); if (b > 0) this.bg.preFX.addBlur(1, b, b, 1, 0xffffff, 6);
    }
    setBackgroundTextureFromUrl(url) {
      if (!url || typeof url !== 'string') { this.gameState.bgPictureKey = null; this._applyBg(); this._redraw(); return; }
      const key = this._urlToKey('bg', url);
      this._loadTextureFromUrl(url, key, () => { this.gameState.bgPictureKey = key; this._applyBg(); this._redraw(); });
    }
    /** the far end as one texture. The shared helper repaints it for a new colour only, so a new place or accent clears its mark first */
    _buildBgTexture(hex) {
      if (this._place().gate === 'store') {
        const sky2 = this.game.renderScale === 1 ? 1 : 2;   // twice the stage when the game is drawn at twice its size (section 13); a phone started small gets the small one (7 MB less picture memory)
        return this._canvasTex('campaign-sky', CANVAS_W * sky2, CANVAS_H * sky2, (ctx) => {
          ctx.scale(sky2, sky2); const skyline = this.textures.get('skyline').getSourceImage();
          const height = CANVAS_W * skyline.height / skyline.width;
          ctx.drawImage(skyline, 0, HY + 2 - height, CANVAS_W, height);
        }).key;
      }
      const sig = this.gameState.place + '|' + this._c('A'), old = this.textures.exists('bg-world') ? this.textures.get('bg-world') : null; if (old && old.orSig !== sig) old.pcsPainted = null;
      const key = window.PCSBackdrop.sceneTexture(this, CANVAS_W, CANVAS_H, hex, this.gameState.stageWorld || !!this._place().indoor, (P) => RoadArt.far(P, this._place(), this._c('A')), 'open-world'); this.textures.get(key).orSig = sig; return key;
    }

    // ── Texture swap (Catch's loader: the loading gate's signal, the WKWebView blob path) ──
    _loadTextureFromUrl(url, key, onReady) {
      if (!url) return;
      const signal = () => { try { window.dispatchEvent(new CustomEvent('tmpl-asset-loaded', { detail: { url } })); } catch (e) { /* noop */ } };
      if (this.textures.exists(key)) { onReady(); signal(); return; }
      const add = (img, revoke) => { if (!this.textures.exists(key)) this.textures.addImage(key, img); if (revoke) revoke(); onReady(); signal(); };
      const direct = () => { const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => add(img); img.onerror = () => { console.warn('[open-world] failed to load texture:', url); signal(); }; img.src = url; };
      if (typeof fetch === 'function' && typeof URL !== 'undefined' && URL.createObjectURL) {
        fetch(url, { mode: 'cors' }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
          .then((blob) => { const objUrl = URL.createObjectURL(blob); const img = new Image(); img.onload = () => add(img, () => URL.revokeObjectURL(objUrl)); img.onerror = () => { URL.revokeObjectURL(objUrl); direct(); }; img.src = objUrl; })
          .catch(() => direct());
      } else direct();
    }
    _urlToKey(prefix, url) { let h = 0; for (let i = 0; i < url.length; i++) h = (h * 31 + url.charCodeAt(i)) | 0; return `${prefix}-ai-${(h >>> 0).toString(36)}`; }

    // ── where things are (template.js's selection rings); plain boxes on the 640 x 960 stage ──
    boundsOf(region) { const all = this.allBoundsOf(region); return all.length ? all[0] : null; }
    allBoundsOf(region) {
      const gs = this.gameState, R = this._ride;
      const img = (im) => ({ x: im.x - im.displayWidth * im.originX, y: im.y - im.displayHeight * im.originY, w: im.displayWidth, h: im.displayHeight });
      const live = (key, test) => (this.pools[key] || []).filter((im) => im.visible && im.displayWidth >= 14 && (!test || test(im))).map(img);
      if (region === 'way') return [{ x: 96, y: 520, w: 448, h: 420 }];
      if (region === 'ground') return [{ x: 0, y: HY + 40, w: 110, h: 220 }];
      if (region === 'finish') return this.archImg.visible ? [(() => { const b = img(this.archImg); return { x: b.x, y: b.y, w: b.w, h: Math.min(b.h, b.w * 0.5) }; })()] : [];
      if (region === 'scenery') return gs.showRoadside ? Object.keys(this.pools).filter((k) => /^os-r\d/.test(k)).flatMap((k) => live(k)) : [];
      if (region === 'walls') return (this._wallBoxes || []).slice();
      if (region === 'journey-bar') return gs.showPath && gs.showCast ? [{ x: BAR.x - 8, y: BAR.y - 16, w: BAR.w + 46, h: 44 }] : [];
      if (!this.car.visible || !R) return region === 'ride' ? [] : this._objBounds(region, live);
      if (region === 'ride') return [{ x: R.x + R.ox + R.box.x * R.k, y: R.y + R.oy + R.box.y * R.k, w: R.box.w * R.k, h: R.box.h * R.k }];
      return this._objBounds(region, live);
    }
    _objBounds(region, live) {
      const gs = this.gameState, m = /^pickup-([12])$/.exec(region);
      if (m) { const i = Number(m[1]) - 1; return live(gs.pickups[i].key, (im) => im.obRef && !im.obRef.bonus && (im.obRef.v ? 1 : 0) === i); }
      if (region === 'bonus') return live('os-ring');
      if (region === 'hazard') return [...live('os-cone'), ...live('os-bar')];
      return [];
    }

    // ── debug (window.__ROAD_SCENE__ under ?debug=1): what a headless drive reads ──
    debugState() { const e = this.engine; return { t: +e.t.toFixed(2), left: e.left(), level: e.level + 1, lane: e.lane, score: e.score, got: e.got, bumps: e.bumps, streak: e.streak, turbo: +e.turbo.toFixed(2), turbos: e.turbos, bonuses: e.bonuses, over: e.over, objs: e.objs.length, demo: this.gameState.isDemo, cast: this.gameState.showCast, sprites: Object.values(this.pools).reduce((a, p) => a + p.filter((i) => i.visible).length, 0) }; }
  }

  window.RoadScene = RoadScene;
})();
