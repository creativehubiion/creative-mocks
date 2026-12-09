/* =============================================================================
   Burger King £4.99 Wrap Meal — the simulation. Pure: no Phaser, no DOM. game.js draws it; tools/check-course.mjs
   runs it in node.

   Copied on 7 Dec 2026 from Open World 0.1.0's engine (Playable Creator Studio, public/templates/open-world/engine.js)
   and changed for this client build. KEPT from Open World: the camera, the three lanes, the steering and its lean, the
   bump (it slows the run, it never ends it), the speed that steps up, and the
   scripted players. CHANGED: the course and the goal.

   The ticket tracks wraps, fries and drinks independently. The opening row offers all needed ingredients in separate
   lanes. Crossing one adds it to its own count, in any order. A completed ingredient already on the road is harmless.
   Each full slot is ticked once. Filling all three or reaching the time limit locks the camera while the runner
   continues to the restaurant door. A zero quota starts complete and that ingredient is omitted from the course.

   OBSTACLES (8 Dec 2026; made harder the same day on Sanket's "more obstacles game has to be challenging": more of
   them, and a cone between rows; then from the second row, "why no obstacles at start?"). From the second row on, a row may also carry a cone (one lane) or a barrier (both side
   lanes), and a lone cone may stand halfway to the next row. The lead lane is never blocked and an obstacle never shares a lane with food in its row, so a careful
   player is never forced into one. A hit is a stumble (half speed, back in under a second) and never ends the round.
   With hit = 'drop' (the default) it also knocks the last unticked grab off the ticket; a ticked slot is never
   un-ticked. hit = 'slow' is the stumble alone. hazards = false gives the course with no obstacles.

   TUNING PASS (8 Dec 2026, on Sanket's "if something is filled stop spawning that, difficulty should increase
   gradually"). (1) A ticked slot's food leaves the road at once: every one still ahead is taken away (a row that
   would be left empty has its food turned into one still needed), and new rows never carry it. (2) There are no
   steps any more. `heat` runs from 0 to 1, one small rise with every grab (it never falls, so a dropped grab does not
   make the road easier), and the speed, the gap between rows, the extra food and the obstacles are all read off it.
   Each list of three below is the value at heat 0, 0.5 and 1, with a straight line between.

   PACING PASS (8 Dec 2026, on Sanket's "collectables should be less so it takes time to collect, run should keep
   getting challenging"). (1) Food rows stand half as far apart again (gap 30, was 20) and carry fewer extras, so the
   meal takes about 25 s to build instead of 17. (2) The space between two food rows is a beat of its own: usually a
   cone, later often a barrier, never food. So the run alternates GRAB, DODGE, GRAB, DODGE. (3) `heat` now also rises
   with the clock (the whole way up in `ramp.seconds`), and goes past 1 (to `ramp.over`): a long run keeps getting
   faster and busier, whether or not the player is grabbing. The round is 45 s before the store comes anyway.

   COUNT-IN (8 Dec 2026, on Sanket's "no 3,2,1 go!"; held still since 9 Dec, on his "pause during 3,2,1 start running and
   gameplay on go!"). A round the scene starts opens with 3, 2, 1, GO (`count`, 1.5 s). During the count the round is made
   but nothing moves: no running, no road, no steering, and the clock and the heat stand at zero. At GO it all starts.
   (Until 9 Dec the runner ran and could be steered during the count, with the course waiting further off.) An engine
   made without `lead` (the checks) has no count.

   FULL SLOTS (8 Dec 2026, late, on Sanket's "dont change/swap the spawned item let it get collected even when the bar is
   full"). This replaces point (1) of the tuning pass. Food already on the road is never taken away or turned into another
   kind when its slot is ticked: it stays, it looks the same, and running through it is still a grab (stars, sound,
   points), only the ticket does not move. New rows still do not carry a food whose slot is full.

   SPACING PASS (8 Dec 2026, on Sanket's "keep good spacing in later part increase the speed of the experience gradually too").
   Late in a round the rows had closed up while the speed rose, so a beat arrived every half second. Now the distance
   between rows grows with the speed (`gap` 30, 36, 40) and the speed climbs further and evenly (`speed` 17.5, 23.5,
   29.5 at normal). The late run is faster and no more crowded: the climb comes from speed, not from squeezing.

   EVEN PASS (9 Dec 2026, on Sanket's "why during the gameplay suddenly there is a gap in middle? it should be gradual and even
   starts from same gap but speed increases gradually"). Measured: one space in five was a hole twice the length of the
   others, because the dodge between two food rows was only sometimes there, and the rows also drifted apart as the speed
   rose (the spacing pass). Now the road is a fixed grid: food rows 36 apart, a dodge exactly halfway, every time, so a
   beat every 18 units from the first row to the last. The speed alone makes the beats come sooner. This replaces the
   spacing pass's growing gap; its speeds are kept.

   The camera (shared with game.js): a point `wpx` pixels from the middle of the road and `z` road-units ahead lands at
     s = D / (D + z),   x = W/2 + (wpx - cam) * s,   y = HY + (BY - HY) * s        (its size is s too)

   ============================================================================= */
(function (root) {
  'use strict';

  const TUNING = {
    W: 640, H: 960, HY: 378, BY: 788, D: 9, LANE: 232, ROAD: 1.72, ZFAR: 72, CAM: 0.2,
    lanes: { 2: [-0.75, 0.75], 3: [-1, 0, 1] },
    speed: { easy: [15.5, 20.5, 25.5], normal: [17.5, 23.5, 29.5], hard: [20.5, 26, 31.5] },   // road-units a second at heat 0, 0.5, 1: an even climb of 6 each half, and it carries on past 1 (ramp.over). The end was 27.5 before the spacing pass
    gap: [36, 36, 36],                       // road-units between food rows: THE SAME the whole round (even pass, 9 Dec). The dodge stands exactly halfway, so a beat comes every 18 units. Only the speed changes how soon the next one arrives: 1.03 s at the start, 0.61 s at the end of the meal
    round: 45,                               // seconds before the store comes anyway
    ramp: { seconds: 32, over: 1.25 },       // heat also rises with the clock: 0 to 1 in this many seconds, and on to `over` (values past 1 follow the last line on)
    need: [4, 5, 6],                         // right grabs that tick each slot (wrap, fries, drink). A 0 would tick a slot from the start
    extraPickup: [0.2, 0.28, 0.35],          // chance of another ingredient in each side lane (it was 0.5 to 0.85: most rows now offer one thing)
    stay: 0.35,                              // chance the next row starts in the same lane
    start: 30,                               // the first row's distance when the round opens
    count: 1.5,                              // THE COUNT-IN, seconds: 3, 2, 1 (a third each) with the game held still, then GO and it runs. 0: none
    hit: 66,                                 // px either side of a lane's middle that touches what is in it
    obstacles: { from: 1,                    // the first row that may carry one (rows count from 0). Only the opening row, with all three foods, is clear: "why no obstacles at start?", Sanket, 8 Dec
      cone: [0.34, 0.44, 0.46],              // chance a row carries a cone: about one row in three from the start
      bar: [0.06, 0.16, 0.36],               // chance a row carries a barrier across both side lanes
      behind: [0.45, 0.6, 0.7],              // when the food has moved lane, the chance the cone stands in the lane it left
      mid: [1, 1, 1],                        // chance the space before the next food row holds an obstacle (the dodge beat). ALWAYS (it was 0.55 to 0.9): a missing one left a hole twice as long as the other spaces, which read as a sudden gap
      midBar: [0.1, 0.3, 0.5],               // ... and the chance that obstacle is a barrier across two lanes, not a cone
      midLead: 0.6,                          // ... and the chance it stands in the lane this row's food is in
      hit: 54 },                             // px either side of a lane's middle that touches an obstacle: narrower than food, so a graze is forgiven
    steer: 16, lean: 0.17,                   // how fast the runner crosses (16: about 0.08 s to a lane; it was 13, 9 Dec: snappier controls), and how far it leans
    slow: { k: 0.5, back: 1.3 },             // a bump: speed down by k, back in 1 / back seconds
    points: 10,
    finish: { duration: 2.4, hold: 0.24, far: 56 },   // seconds to the door, seconds at the door, and stride distance with the camera held
  };
  const KINDS = 3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** a list of three read at heat h: its values stand at 0, 0.5 and 1 */
  const at = (list, h) => { const x = clamp(h, 0, TUNING.ramp.over) * 2, i = Math.min(1, Math.floor(x)); return list[i] + (list[i + 1] - list[i]) * (x - i); };
  const chance = (list, h) => clamp(at(list, h), 0, 0.95);
  const seeded = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  class RoadEngine {
    constructor(o = {}) {
      this.rand = o.rand || Math.random; this.botRand = o.botRand || Math.random;
      this.cfg = {}; this.configure(o); this.reset();
    }
    configure(o = {}) {
      const c = this.cfg;
      if (o.round !== undefined) c.round = clamp(Number(o.round) || TUNING.round, 15, 60); else if (c.round === undefined) c.round = TUNING.round;
      if (o.difficulty !== undefined) c.difficulty = TUNING.speed[o.difficulty] ? o.difficulty : 'normal'; else if (!c.difficulty) c.difficulty = 'normal';
      c.lanes = 3;
      if (o.need !== undefined && Array.isArray(o.need) && o.need.length === KINDS) c.need = o.need.map((n) => clamp(Math.round(Number(n)) || 0, 0, 12)); else if (!c.need) c.need = TUNING.need.slice();
      if (o.decoys !== undefined) c.decoys = o.decoys !== false; else if (c.decoys === undefined) c.decoys = true;
      if (o.hazards !== undefined) c.hazards = o.hazards !== false; else if (c.hazards === undefined) c.hazards = true;
      if (o.hit !== undefined) c.hit = o.hit === 'slow' ? 'slow' : 'drop'; else if (!c.hit) c.hit = 'drop';
      if (o.lead !== undefined) c.lead = clamp(Number(o.lead) || 0, 0, 4); else if (c.lead === undefined) c.lead = 0;   // seconds of count-in before the round (the scene passes TUNING.count; the checks' engines have none)
    }
    reset() {
      const mid = 1;
      Object.assign(this, { t: 0, dist: 0, lane: mid, wx: this.laneX(mid), tilt: 0, v: 0, objs: [], row: 0, nextRow: 0, trail: mid,
        fill: [0, 0, 0], grabs: [], dropped: 0, level: 0, heat: 0, meal: false, score: 0, got: 0, seen: 0, bumps: 0, streak: 0, best: 0, slow: 0, steers: 0, first: null,
        turbo: 0, fin: null, rz: 0, over: false, lost: false, posed: false, events: [], botRow: -1, botPend: null, botAt: 0, lead: 0, beat: 0, extra: 0 });
      if (this.cfg.need.every((count) => count === 0)) {
        this.meal = true; this.events.push({ type: 'meal' }); this._finish(); return;
      }
      const gp = TUNING.gap[0]; let z = TUNING.start; for (; z < TUNING.ZFAR; z += gp) this._row(z);
      this.nextRow = z - TUNING.ZFAR;
      // THE COUNT-IN: the round is made and then HELD STILL for 3, 2, 1. Nothing moves and nothing can be steered. At GO it runs.
      if (this.cfg.lead > 0) this.lead = this.cfg.lead;
    }
    needsItem(kind) { return this.fill[kind] < this.cfg.need[kind]; }
    /** the lanes' middles, in px from the middle of the road */
    lanesPx() { return TUNING.lanes[3].map((u) => u * TUNING.LANE); }
    laneX(l) { return TUNING.lanes[3][l] * TUNING.LANE; }
    speedNow() { return at(TUNING.speed[this.cfg.difficulty], this.heat) * (1 - TUNING.slow.k * this.slow); }
    left() { return Math.max(0, Math.ceil(this.cfg.round - this.t)); }
    /** how much of the meal is on the ticket, 0 to 1 */
    progress() { const n = this.cfg.need, all = n[0] + n[1] + n[2]; return all ? clamp((this.fill[0] + this.fill[1] + this.fill[2]) / all, 0, 1) : 1; }
    /** The restaurant stays on the horizon throughout the round. */
    archZ() { return null; }
    finishProgress() { return this.fin ? Math.min(1, this.fin.t / TUNING.finish.duration) : 0; }
    away() { return !!this.fin; }
    drain() { const ev = this.events; this.events = []; return ev; }
    result() { return { score: this.score, got: this.got, extra: this.extra, seen: this.seen, bumps: this.bumps, dropped: this.dropped, best: this.best, fill: this.fill.slice(), need: this.cfg.need.slice(), meal: this.meal, time: this.t, first: this.first }; }

    // The lead lane stays reachable and cycles through unfinished ingredients. Other lanes offer extra choices.
    _row(z) {
      const id = this.row++, r = this.rand;
      const kinds = [0, 1, 2].filter((kind) => this.needsItem(kind));
      if (!kinds.length) return;
      const from = this.trail;
      if (id > 0 && r() > TUNING.stay) {
        const adjacent = [0, 1, 2].filter((lane) => Math.abs(lane - this.trail) === 1);
        this.trail = adjacent[Math.floor(r() * adjacent.length)];
      }
      const sides = [0, 1, 2].filter((lane) => lane !== this.trail);
      if (r() < 0.5) sides.reverse();
      const lanes = [this.trail, ...sides];
      // Obstacles first, so food never lands in a blocked lane. The lead lane (this.trail) is never blocked.
      // BARRIERS ALWAYS LEAVE A GAP (Sanket, 8 Dec: "barrigade should always spawn with a gap so 1,3 or 2 not 1,2 or 2,3"): a barrier
      // stands in both side lanes with the middle open, or alone in the middle. Never in two lanes side by side.
      const blocked = []; let barrier = false;
      if (this.cfg.hazards) {
        const O = TUNING.obstacles, h = this.heat;
        if (id >= O.from) {                                             // in the food row itself
          const roll = r(), bar = chance(O.bar, h), cone = chance(O.cone, h);
          if (roll < bar) { barrier = true; if (this.trail === 1) blocked.push(0, 2); else blocked.push(1); }   // food in the middle: both sides shut. Food at a side: the middle shut
          else if (roll < bar + cone) {
            const left = sides.includes(from) && r() < chance(O.behind, h);      // the lane the food just left closes
            blocked.push(left ? from : sides[Math.floor(r() * 2)]);
          }
          for (const lane of blocked) this.objs.push({ kind: 'h', type: barrier ? 'bar' : 'cone', lane, z, row: id });
        }
        // the dodge beat: the space before the next food row. A row of its own (id + 0.5): one cone, or a barrier (both sides, or the middle alone).
        if (id === 0 || r() < at(O.mid, h)) {                                // read without the 0.95 cap that chance() puts on the other lists: 1 means every time
          const zm = z + at(TUNING.gap, h) / 2;
          if (id > 0 && r() < chance(O.midBar, h)) { const lead = r() < O.midLead, middle = (this.trail === 1) === lead; for (const lane of middle ? [1] : [0, 2]) this.objs.push({ kind: 'h', type: 'bar', lane, z: zm, row: id + 0.5, mid: true }); }   // usually it shuts the lane this row's food is in
          else this.objs.push({ kind: 'h', type: 'cone', lane: r() < O.midLead ? this.trail : sides[Math.floor(r() * 2)], z: zm, row: id + 0.5, mid: true });
        }
      }
      for (let i = 0; i < kinds.length; i++) {
        if (blocked.includes(lanes[i])) continue;
        if (i > 0 && id > 0 && (!this.cfg.decoys || r() >= chance(TUNING.extraPickup, this.heat))) continue;
        const kind = kinds[(id + i) % kinds.length];
        this.objs.push({ kind: 'c', v: kind, lane: lanes[i], z, row: id, bob: r() * 6, lead: i === 0 });
      }
    }

    steer(l) { if (this.fin || this.lead > 0) return; l = clamp(Math.round(l), 0, 2); if (l !== this.lane) { this.lane = l; this.steers++; } }

    _finish() {
      if (this.fin) return;
      this.fin = { t: 0, startX: this.wx, startTilt: this.tilt, entered: false };
      this.lane = 1; this.slow = 0; this.botPend = null; this.objs.length = 0;
      this.events.push({ type: 'arch' });
    }

    _stepFinish(dt) {
      const f = this.fin, timing = TUNING.finish;
      f.t = Math.min(timing.duration + timing.hold, f.t + dt);
      const progress = this.finishProgress();
      const turn = Math.min(1, progress / 0.7);
      const lateral = 1 - turn * turn * (3 - 2 * turn);
      this.wx = f.startX * lateral; this.tilt = f.startTilt * lateral;
      this.rz = timing.far * progress;
      this.v = progress < 1 ? timing.far / timing.duration : 0;
      if (progress === 1 && !f.entered) { f.entered = true; this.events.push({ type: 'away' }); }
      if (f.t >= timing.duration + timing.hold) { this.over = true; this.events.push({ type: 'end' }); }
    }

    step(dt) {
      if (this.over || this.posed) return;
      const c = this.cfg, T = TUNING;
      if (this.lead > 0) {                    // counting in: 3, 2, 1. Everything waits for GO: the runner, the road, the clock, the heat.
        const beat = Math.min(3, Math.ceil(this.lead / (c.lead / 3) - 1e-6));
        if (beat !== this.beat) { this.beat = beat; this.events.push({ type: 'count', n: beat }); }
        this.lead -= dt; if (this.lead <= 1e-6) { this.lead = 0; this.beat = 0; this.events.push({ type: 'go' }); }
        this.v = 0; return;
      }
      this.t += dt;
      if (!this.fin && this.t >= c.round) this._finish();
      if (this.fin) { this._stepFinish(dt); return; }
      this.slow = Math.max(0, this.slow - dt * T.slow.back);
      this.heat = Math.max(this.heat, Math.min(T.ramp.over, this.t / T.ramp.seconds));   // the clock turns the heat up too
      this.v = this.speedNow();
      const travel = this.v * dt;
      this.dist += travel;
      const tx = this.laneX(this.lane), dx = tx - this.wx; this.wx += dx * Math.min(1, dt * T.steer); this.tilt += (clamp(dx / 150, -1, 1) * T.lean - this.tilt) * Math.min(1, dt * 14);
      for (const o of this.objs) {
        o.z -= travel;
        if (o.done || o.gone || o.z > 0.9) continue;
        o.done = true;
        const hit = Math.abs(this.wx - this.laneX(o.lane)) < (o.kind === 'h' ? T.obstacles.hit : T.hit);
        const wanted = o.kind === 'c' && this.needsItem(o.v);
        if (wanted) this.seen++;
        if (!hit) continue;
        o.gone = true;
        if (wanted) this._collect(o);
        else if (o.kind === 'c') this._extra(o);
        else if (o.kind === 'h') this._bump(o);
      }
      this.objs = this.objs.filter((o) => o.z > -3.4 && !o.gone);
      this.nextRow -= travel; if (this.nextRow <= 0 && !this.fin) { this._row(T.ZFAR); this.nextRow += at(T.gap, this.heat); }
    }
    _collect(o) {
      const T = TUNING, slot = o.v, need = this.cfg.need[slot];
      this.got++; this.score += T.points; this.streak++; this.best = Math.max(this.best, this.streak); this.fill[slot]++; this.grabs.push(slot);
      if (this.first === null) this.first = this.t;
      this.events.push({ type: 'collect', lane: o.lane, v: o.v, slot, n: this.fill[slot], need, streak: this.streak });
      const all = this.cfg.need[0] + this.cfg.need[1] + this.cfg.need[2];
      this.heat = Math.max(this.heat, clamp(this.got / (all || 1), 0, T.ramp.over));     // every grab: a little faster, a little busier. Never back down
      const step = Math.min(2, Math.floor(3 * this.heat)); if (step > this.level) { this.level = step; this.events.push({ type: 'speed', n: step + 1 }); }   // kept for the notes and the checks: which third of the round this is
      if (this.fill[slot] < need) return;
      this.events.push({ type: 'slot', slot });                               // the slot is ticked. Its food already on the road is left exactly as it is (see FULL SLOTS above); new rows no longer carry it
      if (this.cfg.need.every((count, kind) => this.fill[kind] >= count)) {
        this.meal = true; this.events.push({ type: 'meal' }); this._finish();
      }
    }
    /** a ticked slot's food leaves the road: nothing of that kind is left ahead, and no row is left without food */
    /** food whose slot is already ticked: still a grab (the stars, the sound, the points, the run of grabs), but the ticket is full, so nothing is added to it */
    _extra(o) {
      this.extra++; this.score += TUNING.points; this.streak++; this.best = Math.max(this.best, this.streak);
      this.events.push({ type: 'collect', lane: o.lane, v: o.v, slot: o.v, n: this.fill[o.v], need: this.cfg.need[o.v], streak: this.streak, extra: true });
    }
    _bump(o) {
      this.bumps++; this.slow = 1; this.streak = 0;
      this.events.push({ type: 'bump', lane: o.lane, v: o.v });
      if (this.cfg.hit !== 'drop') return;
      // the last grab whose slot is not yet ticked falls off the ticket (a ticked slot stays ticked)
      for (let i = this.grabs.length - 1; i >= 0; i--) {
        const slot = this.grabs[i]; if (this.fill[slot] >= this.cfg.need[slot]) continue;
        this.grabs.splice(i, 1); this.fill[slot]--; this.dropped++; this.score = Math.max(0, this.score - TUNING.points);
        this.events.push({ type: 'drop', slot, n: this.fill[slot], need: this.cfg.need[slot] }); break;
      }
    }

    /** Held for art review with independent ticket progress and each pickup visible in its own lane. */
    pose() {
      this.reset(); this.posed = true; this.lead = 0; this.t = 3; this.dist = 68;
      this.fill = this.cfg.need.map((count, kind) => kind < 2 ? Math.min(1, count) : 0);
      this.got = this.fill.reduce((sum, count) => sum + count, 0); this.v = this.speedNow();
      const pickup = (v, lane, z) => ({ kind: 'c', v, lane, z, row: z, bob: v });
      this.objs = [pickup(1, 0, 7.5), pickup(0, 1, 7.5), pickup(2, 2, 7.5),
        pickup(2, 0, 29), pickup(0, 2, 29), pickup(1, 1, 55)].filter((o) => this.cfg.need[o.v] > 0);
      if (this.cfg.hazards) this.objs.push({ kind: 'h', type: 'cone', lane: 1, z: 29, row: 29 }, { kind: 'h', type: 'bar', lane: 0, z: 55, row: 55 }, { kind: 'h', type: 'bar', lane: 2, z: 55, row: 55 });
      this.grabs = this.fill.flatMap((count, kind) => Array(count).fill(kind));
    }
    /** the finish held still: the road stopped at the store, the runner gone in */
    poseFinish() {
      this.reset(); this.posed = true; this.lead = 0; this.t = this.cfg.round; this.level = 2; this.dist = 300;
      this.meal = true; this.heat = 1; this.fill = this.cfg.need.slice(); this._finish();
      this._stepFinish(TUNING.finish.duration + TUNING.finish.hold);
      this.events.length = 0;
    }

    // ── scripted players (the checks): perfect, average (late, slow hands, wrong one time in six), random, idle.
    //    They prove a course can be finished. They say nothing about whether it is fun. ──
    _bestLane(objs) {
      const available = objs.filter((o) => o.kind === 'c' && this.needsItem(o.v));
      if (!available.length) {   // nothing left to grab in this row: keep clear of what blocks it
        const bad = new Set(objs.filter((o) => o.kind === 'h').map((o) => o.lane)); if (!bad.has(this.lane)) return this.lane;
        return [0, 1, 2].filter((lane) => !bad.has(lane)).sort((a, b) => Math.abs(a - this.lane) - Math.abs(b - this.lane))[0] ?? this.lane;
      }
      // Choose the least-filled ingredient. For ties prefer a nearby lane.
      available.sort((a, b) => this.fill[a.v] / this.cfg.need[a.v] - this.fill[b.v] / this.cfg.need[b.v]
        || Math.abs(a.lane - this.lane) - Math.abs(b.lane - this.lane));
      return available[0].lane;
    }
    autopilot(bot, dt) {
      if (!bot || bot === 'idle' || this.over) return;
      const br = this.botRand;
      if (bot === 'random') { this.botAt -= dt; if (this.botAt <= 0) { this.botAt = 0.8; this.steer(Math.floor(br() * 3)); } return; }
      if (this.botPend) { this.botPend.t -= dt; if (this.botPend.t <= 0) { this.steer(this.botPend.lane); this.botPend = null; } }
      let near = null; for (const q of this.objs) if (!q.done && q.z > 0.9 && (near === null || q.row < near)) near = q.row;
      if (near === null || near === this.botRow) return;
      const objs = this.objs.filter((q) => q.row === near && !q.done); if (Math.min(...objs.map((q) => q.z)) > (bot === 'perfect' ? 30 : 14)) return;
      this.botRow = near; let best = this._bestLane(objs);
      if (bot === 'average' && br() < 0.17) { const others = [0, 1, 2].filter((i) => i !== best); best = others[Math.floor(br() * others.length)]; }
      if (bot === 'average') this.botPend = { lane: best, t: 0.24 }; else this.steer(best);
    }
  }
  RoadEngine.TUNING = TUNING; RoadEngine.KINDS = KINDS; RoadEngine.seeded = seeded;
  /** seconds from a food row to the dodge beat after it, at heat h and a difficulty: the spacing a player feels (the checks and the tuning panel read it) */
  RoadEngine.beatAt = (h, difficulty = 'normal') => at(TUNING.gap, h) / 2 / at(TUNING.speed[difficulty] || TUNING.speed.normal, h);
  RoadEngine.beatTime = (e) => RoadEngine.beatAt(e.heat, e.cfg.difficulty);
  /** the camera */
  RoadEngine.project = (wpx, z, cam = 0) => { const T = TUNING, s = T.D / (T.D + z); return { x: T.W / 2 + (wpx - cam) * s, y: T.HY + (T.BY - T.HY) * s, s }; };

  if (typeof module !== 'undefined' && module.exports) module.exports = RoadEngine;
  else root.RoadEngine = RoadEngine;
})(typeof window !== 'undefined' ? window : globalThis);
