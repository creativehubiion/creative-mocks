/* Tip Top water: procedural spray, no animation loop or gameplay state of its own. */
(function (global) {
  'use strict';

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const random = n => { const v = Math.sin(n * 78.233 + 11.4) * 43758.5453; return v - Math.floor(v); };

  class TrumpetWater {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = null;
      try { this.ctx = canvas && canvas.getContext('2d', { alpha: true }); } catch (_) {}
      this.reducedMotion = !!options.reducedMotion;
      this.width = 320;
      this.height = 302;
      this.scale = 1;
      this.dpr = 1;
      this.effects = [];
      this.trails = new Map();
      this.serial = 0;
      this.maxEffects = 120;
    }

    resize(width, height, dpr = global.devicePixelRatio || 1) {
      this.width = Math.max(1, Number(width) || 1);
      this.height = Math.max(1, Number(height) || 1);
      this.scale = this.width / 320;
      this.dpr = clamp(Number(dpr) || 1, 1, 2);
      if (!this.canvas) return;
      const w = Math.round(this.width * this.dpr), h = Math.round(this.height * this.dpr);
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
    }

    reset() {
      this.effects.length = 0;
      this.trails.clear();
      if (this.ctx) {
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }

    // Coordinates are CSS pixels; packet velocities are CSS pixels per second.
    update(nowMs, dtMs, packets = []) {
      const dt = clamp(Number(dtMs) || 0, 0, 60) / 1000;
      const alive = new Set();
      for (const packet of packets) {
        if (!Number.isFinite(packet.x) || !Number.isFinite(packet.y)) continue;
        const id = packet.id == null ? packet.seed : packet.id;
        alive.add(id);
        let trail = this.trails.get(id);
        if (!trail) { trail = []; this.trails.set(id, trail); }
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(last.x - packet.x, last.y - packet.y) > .35 * this.scale) {
          trail.push({ x: packet.x, y: packet.y, t: nowMs });
        }
        while (trail.length > 10 || (trail.length > 1 && nowMs - trail[0].t > 160)) trail.shift();
      }
      for (const id of this.trails.keys()) if (!alive.has(id)) this.trails.delete(id);

      for (let i = this.effects.length - 1; i >= 0; i--) {
        const p = this.effects[i];
        p.age += dt * 1000;
        if (p.age > p.life || p.y > this.height + 24 * this.scale) {
          this.effects.splice(i, 1);
          continue;
        }
        if (p.age < 0) continue;
        if (p.type === 'drop') {
          p.vx *= Math.exp(-p.drag * dt);
          p.vy += p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
      }
    }

    _add(effect) {
      if (this.effects.length >= this.maxEffects) this.effects.shift();
      this.effects.push(effect);
    }

    // dir is the incoming travel direction; block spray reflects against it.
    burst(kind, x, y, dir = 1) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (!['launch', 'block', 'soak'].includes(kind)) return;
      dir = dir < 0 ? -1 : 1;
      const s = this.scale, seed = ++this.serial * 43;
      const r = offset => random(seed + offset);
      const reduced = this.reducedMotion;
      const count = reduced ? (kind === 'launch' ? 3 : 5) : (kind === 'block' ? 19 : kind === 'launch' ? 11 : 14);

      if (kind !== 'launch') {
        this._add({ type: 'contact', kind, x, y, age: 0, life: reduced ? 150 : 200, dir: -dir });
      }
      for (let i = 0; i < count; i++) {
        const a = r(i * 7 + 1), b = r(i * 7 + 2), c = r(i * 7 + 3);
        let vx, vy, gravity, life, radius;
        if (kind === 'launch') {
          vx = dir * (18 + a * 75);
          vy = -22 - b * 66;
          gravity = 220;
          life = 260 + c * 190;
          radius = .65 + b * 1.3;
        } else if (kind === 'block') {
          // Most water deflects back toward its source; a few beads cross the rim.
          const side = i % 5 === 0 ? dir : -dir;
          vx = side * (side === dir ? 60 + a * 80 : 75 + a * 145);
          vy = -45 - b * 135;
          gravity = 390;
          life = 340 + c * 310;
          radius = 1.1 + b * 1.7;
        } else {
          const heavy = i < (reduced ? 2 : 4);
          vx = (i % 2 ? -1 : 1) * (heavy ? 45 + a * 55 : 65 + a * 65);
          vy = (heavy ? 42 : -8) + b * 65;
          gravity = 300;
          life = 350 + c * 340;
          radius = heavy ? 2.8 + b * .6 : 1 + b * 1.2;
        }
        if (reduced) { vx *= .34; vy *= .25; life *= .65; }
        this._add({ type: 'drop', kind, x: x + (r(i * 7 + 4) - .5) * 5 * s,
          y: y + (r(i * 7 + 5) - .5) * 3 * s,
          vx: vx * s, vy: vy * s, gravity: gravity * s,
          drag: kind === 'block' ? 1.15 : .9, age: 0, life, radius: radius * s,
          stretch: .8 + c * .35, alpha: kind === 'launch' ? .8 : 1 });
      }
      if (!reduced && kind !== 'launch') {
        // The last small beads detach later and fall almost vertically from the contact.
        for (let i = 0; i < 3; i++) {
          this._add({ type: 'drop', kind: 'drip', x: x + (i - 1) * 6 * s, y,
            vx: (r(150 + i) - .5) * 10 * s, vy: (12 + r(160 + i) * 12) * s,
            gravity: 230 * s, drag: .6, age: -100 - i * 35, life: 530,
            radius: (1 + r(170 + i)) * s, stretch: 1.3, alpha: .8 });
        }
      }
    }

    draw(nowMs, packets = []) {
      const c = this.ctx;
      if (!c) return;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.clearRect(0, 0, this.width, this.height);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (const p of this.effects) {
        if (p.age < 0) continue;
        if (p.type === 'contact') this._contact(p);
        else this._particle(p);
      }
      for (const p of packets) {
        if (Number.isFinite(p.x) && Number.isFinite(p.y)) this._packet(p, nowMs);
      }
      c.globalAlpha = 1;
    }

    _packet(p, now) {
      const c = this.ctx, s = this.scale;
      const seed = Number(p.seed) || Number(p.id) || 1;
      const vx = Number(p.vx) || (p.dir < 0 ? -1 : 1), vy = Number(p.vy) || 0;
      const speed = Math.hypot(vx, vy) || 1, ux = vx / speed, uy = vy / speed;
      const nx = -uy, ny = ux;
      const progress = clamp(Number(p.progress) || 0, 0, 1);
      const length = (this.reducedMotion ? 24 : 31 + Math.min(speed / s, 180) * .017) * s;
      const id = p.id == null ? p.seed : p.id;
      const history = this.trails.get(id) || [];
      const points = [];
      const headBack = 4.8 * s;

      // A curved, tapering sheet follows the recent trajectory instead of rotating a wave icon.
      for (let i = 0; i < 6; i++) {
        const t = i / 5, back = (1 - t) * length + headBack;
        let x = p.x - ux * back, y = p.y - uy * back;
        if (history.length > 2) {
          const h = history[Math.round(t * (history.length - 1))];
          const distance = Math.hypot(h.x - p.x, h.y - p.y);
          if (distance > back * .45) { x = x * .45 + h.x * .55; y = y * .45 + h.y * .55; }
        }
        const bend = Math.sin(t * Math.PI) * (2.3 + random(seed + 1) * 1.3) * s;
        points.push({ x: x + nx * bend, y: y + ny * bend, w: (.2 + t * 3.3) * s });
      }
      const fill = c.createLinearGradient(points[0].x, points[0].y, p.x, p.y);
      fill.addColorStop(0, 'rgba(137,226,238,0)');
      fill.addColorStop(.3, 'rgba(137,226,238,.4)');
      fill.addColorStop(1, 'rgba(104,211,230,.86)');
      c.fillStyle = fill;
      c.beginPath();
      points.forEach((v, i) => { const x = v.x + nx * v.w, y = v.y + ny * v.w; i ? c.lineTo(x, y) : c.moveTo(x, y); });
      for (let i = points.length - 1; i >= 0; i--) c.lineTo(points[i].x - nx * points[i].w, points[i].y - ny * points[i].w);
      c.closePath(); c.fill();
      c.strokeStyle = 'rgba(247,255,255,.98)'; c.lineWidth = 1.15 * s;
      c.beginPath();
      for (let i = 2; i < points.length; i++) {
        const v = points[i]; i === 2 ? c.moveTo(v.x - nx * v.w, v.y - ny * v.w) : c.lineTo(v.x - nx * v.w, v.y - ny * v.w);
      }
      c.stroke();

      // Small detached beads give the packet air and breakup; the leading bead stays readable.
      const count = this.reducedMotion ? 3 : 7;
      for (let i = count - 1; i >= 0; i--) {
        const t = (i + 1) / count;
        const back = (7 + t * 30) * s;
        const spread = (random(seed + i * 13 + 2) - .5) * (6 + 12 * t) * (.7 + progress * .7) * s;
        const drift = Math.sin(progress * 8 + seed + i) * .6 * s;
        const x = p.x - ux * back + nx * (spread + drift);
        const y = p.y - uy * back + ny * (spread + drift);
        this._drop(x, y, (1 + random(seed + i * 13 + 3) * 1.7) * s,
          .95 + t * .25, Math.atan2(uy, ux), .96 - t * .2);
      }
      // The head rounds off near the arc's apex and stretches as it climbs or falls.
      this._drop(p.x, p.y, 4.8 * s, 1 + .4 * Math.abs(uy), Math.atan2(uy, ux), 1);
      this._drop(p.x - ux * 9 * s + nx * 4 * s, p.y - uy * 9 * s + ny * 4 * s,
        2.7 * s, 1.15, Math.atan2(uy, ux) + .2, .95);
    }

    _drop(x, y, r, stretch, angle, alpha) {
      const c = this.ctx;
      c.save(); c.translate(x, y); c.rotate(angle); c.globalAlpha = alpha;
      c.beginPath();
      c.moveTo(r * 1.1, 0);
      c.bezierCurveTo(r, r * .93, -r * .55, r * .86, -r * 1.4 * stretch, 0);
      c.bezierCurveTo(-r * .55, -r * .86, r, -r * .93, r * 1.1, 0);
      c.closePath(); c.fillStyle = 'rgba(128,224,237,.9)'; c.fill();
      c.strokeStyle = 'rgba(29,142,169,.66)'; c.lineWidth = Math.max(.45 * this.scale, r * .15);
      c.beginPath(); c.moveTo(-r * .6, r * .25);
      c.quadraticCurveTo(r * .3, r * .64, r * .9, r * .18); c.stroke();
      c.strokeStyle = 'rgba(250,255,255,1)'; c.lineWidth = Math.max(.8 * this.scale, r * .25);
      c.beginPath(); c.moveTo(-r * .8, -r * .32);
      c.quadraticCurveTo(r * .05, -r * .72, r * .74, -r * .16); c.stroke();
      c.restore();
    }

    _particle(p) {
      const fade = Math.pow(1 - clamp(p.age / p.life, 0, 1), .55);
      const speed = Math.hypot(p.vx, p.vy);
      const stretch = this.reducedMotion ? 1 : Math.min(1.85, p.stretch + speed / (320 * this.scale));
      this._drop(p.x, p.y, p.radius * (1 - .25 * p.age / p.life), stretch,
        Math.atan2(p.vy, p.vx), fade * p.alpha);
    }

    _contact(p) {
      const c = this.ctx, s = this.scale, t = p.age / p.life;
      const radius = (3 + Math.sin(t * Math.PI / 2) * (p.kind === 'block' ? 14 : 12)) * s;
      const alpha = Math.pow(1 - t, .8);
      c.save(); c.globalAlpha = alpha;
      c.translate(p.x, p.y);
      // A narrow wet crescent at contact, rather than a radial explosion or opaque white cloud.
      c.strokeStyle = p.kind === 'block' ? 'rgba(247,255,255,.98)' : 'rgba(193,246,251,.98)';
      c.lineWidth = (1.7 - t * .8) * s;
      c.beginPath(); c.ellipse(0, 0, radius, radius * .29, -.10 * p.dir, Math.PI * .1, Math.PI * .95); c.stroke();
      if (p.kind === 'block' && !this.reducedMotion) {
        c.scale(p.dir, 1);
        // Three open, tapering sheets flatten along the rim, then separate back into beads.
        for (let i = 0; i < 3; i++) {
          const reach = (10 + t * 23 - i * 4) * s;
          const lift = (4 + i * 5) * s * (1 - t * .45);
          const startY = (i - 1) * 1.4 * s;
          const tipY = startY - lift * .58;
          c.beginPath(); c.moveTo(0, startY);
          c.quadraticCurveTo(reach * .4, -lift, reach, tipY);
          c.quadraticCurveTo(reach * .42, -lift + (2.8 - t) * s, 0, startY + 1.5 * s);
          c.closePath(); c.fillStyle = 'rgba(130,227,239,.85)'; c.fill();
          c.beginPath(); c.moveTo(1.5 * s, startY);
          c.quadraticCurveTo(reach * .4, -lift, reach * .9, tipY - .4 * s);
          c.strokeStyle = 'rgba(248,255,255,.98)'; c.lineWidth = (1.1 - t * .45) * s; c.stroke();
        }
      }
      c.restore();
    }
  }

  global.TrumpetWater = TrumpetWater;
})(window);
