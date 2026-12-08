/* The shared world painter (Background polish, Sanket 2026-11-05): a template's default world, drawn in code once from
   background.color and repainted when that colour changes. No images, so it adds no download and no AI credit. A picture
   on the background (uploaded, or the brand pass's) replaces it, and a template's Scenery switch can return to the plain ramp.

   It gives a template the four things the first nine have and the plain field lacks: a real range of tone (ramp), a light
   source (glow, beam), depth (vignette) and a finish that hides banding (grain). The theme is the template's own, drawn
   with these tools: see RhythmArt.world in rhythm-tap/game.js.

   Soft edges are built from layered shapes and gradients, never ctx.filter, which older WebKit (iPhone) ignores. The grain
   is a seeded tile (2026-11-18: no read of every pixel), so the same colour always paints the same picture. */
(function () {
  'use strict';

  const rgbOf = (hex) => {
    const m = String(hex).match(/^#?([0-9a-f]{6})$/i);
    if (!m) return [45, 108, 223];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const hexOf = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
  const mix = (a, b, t) => { const A = rgbOf(a), B = rgbOf(b); return hexOf(A.map((v, i) => v + (B[i] - v) * t)); };
  const rgba = (hex, a) => { const [r, g, b] = rgbOf(hex); return `rgba(${r},${g},${b},${a})`; };
  const luma = (hex) => { const c = rgbOf(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };

  /** The grain's tile: 128 x 128 grey noise round the middle, seeded (the same every time), painted once a page. */
  let tileCv = null;
  function grainTile() {
    if (tileCv) return tileCv;
    try {
      const N = 128, cv = document.createElement('canvas'); cv.width = N; cv.height = N;
      const x = cv.getContext('2d', { willReadFrequently: true }), img = x.createImageData(N, N), p = img.data;
      let sd = 0x9E3779B9;
      for (let i = 0; i < p.length; i += 4) { sd = (sd * 1664525 + 1013904223) >>> 0; const v = Math.round((sd / 4294967296) * 255); p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; }
      x.putImageData(img, 0, 0);
      tileCv = cv;
    } catch { tileCv = null; }
    return tileCv;
  }

  /** The tools for one paint: ctx at the template's own coordinates, W × H, the world's colour, a seed name. */
  function painter(ctx, W, H, base, seedName) {
    let seed = 0;
    for (const ch of String(seedName || 'world')) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const color = hexOf(rgbOf(base));
    // A light brand keeps dark words on the field, so its world must not fall into deep shade under those words: shade
    // is held back as the colour lightens (white 40%, a mid tone in full).
    const L = luma(color), shade = L > 0.55 ? 0.4 : L > 0.3 ? 0.4 + 0.6 * ((0.55 - L) / 0.25) : 1;
    return {
      ctx, W, H, color, rnd, rgba, shade, S: W / 640,
      /** The colour mixed toward white (t 0..1). */
      hi: (t) => mix(color, '#FFFFFF', t),
      /** The colour mixed toward black (t 0..1). */
      lo: (t) => mix(color, '#000000', t * shade),
      /** A top-to-bottom ramp through three colours. */
      ramp(top, mid, bottom) {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, top); g.addColorStop(0.5, mid); g.addColorStop(1, bottom);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      },
      /** A round pool of light (or, in a dark colour, of shade). */
      glow(cx, cy, r, col, a) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
        // only the glow's own square (2026-11-18): it is clear beyond r, so the picture is the same; filling the whole
        // canvas for each of Space Shooter's ~200 nebula glows cost 1.3 s at load on a slowed desktop (a phone froze)
        const x0 = Math.max(0, Math.floor(cx - r)), y0 = Math.max(0, Math.floor(cy - r)), x1 = Math.min(W, Math.ceil(cx + r)), y1 = Math.min(H, Math.ceil(cy + r));
        if (x1 <= x0 || y1 <= y0) return;
        ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      },
      /** A soft-edged beam from (fx, fy) to half-width w at the foot, centred on tx, fading as it falls. */
      beam(fx, fy, tx, w, col, a, layers = 7) {
        const g = ctx.createLinearGradient(fx, fy, tx, H);
        g.addColorStop(0, rgba(col, a / layers)); g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g;
        for (let i = 1; i <= layers; i++) {
          const k = i / layers, hw = w * (0.45 + 0.55 * k), top = 2 + 8 * k;
          ctx.beginPath(); ctx.moveTo(fx - top, fy); ctx.lineTo(fx + top, fy); ctx.lineTo(tx + hw, H); ctx.lineTo(tx - hw, H); ctx.closePath(); ctx.fill();
        }
      },
      /** A band that fades in downward: a lit floor, mist, a dark foot. */
      band(y0, y1, col, a0, a1) {
        const g = ctx.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, rgba(col, a0)); g.addColorStop(1, rgba(col, a1));
        ctx.fillStyle = g; ctx.fillRect(0, y0, W, y1 - y0);
      },
      /** Darkened corners, which keep the eye in the middle. */
      vignette(a) {
        const g = ctx.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.5, W / 2, H * 0.5, Math.max(W, H) * 0.74);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a * shade})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      },
      /** A range of hills or peaks: big shapes carrying small detail (midpoint displacement), shaded top to foot. */
      ridge(y, amp, top, foot) {
        let pts = [[-20, y + (rnd() - 0.5) * amp], [W + 20, y + (rnd() - 0.5) * amp]], a = amp;
        for (let k = 0; k < 7; k++) {
          const n = [pts[0]];
          for (let i = 1; i < pts.length; i++) { const A = pts[i - 1], B = pts[i]; n.push([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + (rnd() - 0.5) * a], B); }
          pts = n; a *= 0.56;
        }
        const g = ctx.createLinearGradient(0, y - amp, 0, H);
        g.addColorStop(0, top); g.addColorStop(1, foot);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-20, H + 10);
        for (const [px, py] of pts) ctx.lineTo(px, py);
        ctx.lineTo(W + 20, H + 10); ctx.closePath(); ctx.fill();
      },
      /** Small round lights: stars, fizz, distant crowd lights. y0..y1 limits them to a band. */
      dots(n, rMin, rMax, col, aMin, aMax, y0 = 0, y1 = H) {
        for (let i = 0; i < n; i++) {
          ctx.fillStyle = rgba(col, aMin + rnd() * (aMax - aMin));
          ctx.beginPath(); ctx.arc(rnd() * W, y0 + rnd() * (y1 - y0), rMin + rnd() * (rMax - rMin), 0, 7); ctx.fill();
        }
      },
      /** Large out-of-focus circles: each a disc with a soft edge, built from a gradient. */
      bokeh(n, rMin, rMax, col, aMin, aMax, y0 = 0, y1 = H) {
        for (let i = 0; i < n; i++) {
          const r = rMin + rnd() * (rMax - rMin), a = aMin + rnd() * (aMax - aMin), px = rnd() * W, py = y0 + rnd() * (y1 - y0);
          const g = ctx.createRadialGradient(px, py, r * 0.65, px, py, r);
          g.addColorStop(0, rgba(col, a)); g.addColorStop(0.9, rgba(col, a * 1.2)); g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
        }
      },
      /** Fine film grain, so long gradients don't band on a phone. Since 2026-11-18 (Sanket's Android frame log: Space
       *  Shooter froze 1.07 s on the Splash) a tile of seeded noise laid over the picture ('overlay', the same faint
       *  amount), never a read of every pixel: reading a 640 x 960 canvas back made the browser finish the whole world
       *  painting at once and copy it out (Space Shooter's nebula of some 200 large glows: 1.2 s on a slowed desktop,
       *  65 to 100 ms for the other games), and Android waits on the graphics chip for it. */
      grain(a) {
        const tile = grainTile();
        if (!tile) return;
        ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = Math.min(1, a * 2);
        ctx.fillStyle = ctx.createPattern(tile, 'repeat'); ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.restore();
      },
    };
  }

  /** One full-size canvas texture for a Phaser scene, repainted in place: a colour picker drag must not leave a 640 × 960
   *  texture per colour behind. plain = the fleet's ramp (+16% white at the top, +12% black at the foot). */
  function sceneTexture(scene, W, H, hex, world, paint, seedName, key = 'bg-world') {
    const tex = scene.textures.exists(key) ? scene.textures.get(key) : scene.textures.createCanvas(key, W, H);
    const ctx = tex.getContext();
    const color = hexOf(rgbOf(hex)), wanted = `${color}|${world}`;
    if (tex.pcsPainted === wanted) return key;
    tex.pcsPainted = wanted;
    ctx.clearRect(0, 0, W, H);
    if (world) paint(painter(ctx, W, H, color, seedName));
    else {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, mix(color, '#FFFFFF', 0.16)); g.addColorStop(0.5, color); g.addColorStop(1, mix(color, '#000000', 0.12));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    tex.refresh();
    return key;
  }

  /** The Splash card's copy of the world: painted once per colour at 2×, for a canvas that redraws at 60 fps. */
  function card(W, H, paint, seedName) {
    let cv = null, painted = '';
    return (color) => {
      if (cv && painted === color) return cv;
      cv = cv || document.createElement('canvas');
      cv.width = W * 2; cv.height = H * 2;
      const c = cv.getContext('2d'); c.scale(2, 2);
      paint(painter(c, W, H, color, seedName));
      painted = color;
      return cv;
    };
  }

  window.PCSBackdrop = { painter, mix, rgba, luma, sceneTexture, card };
})();
