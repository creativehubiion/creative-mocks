/* Burger King £4.99 Wrap Meal · the page around the scene: the stage's size, the two key visual frames, the ticket,
   and the few calls the scene makes out (window.PlayableTemplate). In the studio this job is done by template.js and
   the shared runtime; a client build has fixed settings, so it is this one small file.

   Address-bar switches (for checks and captures):
     ?scene=game | end      open on the game or the end frame
     ?pose=1                with scene=game: a held picture of the game in play
     ?debug=1&bot=perfect|average|random|idle&seed=7    a scripted player plays (finishability only)
     ?sound=off             open with the sound off (checks, and a quiet look)
     ?count=off             no 3, 2, 1, GO before the round
     ?open=kv | howto       open on the key visual start frame, then how to play over the paused game (the default) | straight on how to play
     ?perf=1                a frames-a-second read-out in the corner (for a phone test)
     ?sharp=off | on | drop start at 640 x 960 | start at twice that even on a small phone | force the drop back
   Sound starts with the first tap (browsers allow nothing sooner) and the button in the corner turns it off and on.
   Nothing is stored on the device: the choice lasts for the page.
*/
/* global Phaser, RoadScene */
(() => {
  // ── settings a client build fixes ──
  const CONFIG = {
    round: 45,                 // seconds before the store comes anyway (35 before the pacing pass: the meal now takes about 23 s for a careful player)
    difficulty: 'normal',
    loadingMin: 700,           // ms the loading screen is always seen for, however fast the game arrives (Sanket, 9 Dec)
    opening: 'kv',             // THREE SCREENS (the client, 9 Dec: "a starting visual and an end frame featuring the KV with the price point highlighted"; D-007).
                               // 'kv': the key visual start frame with £4.99 → a tap → how to play over the paused game → a tap → 3, 2, 1, GO.
                               // 'howto': no start frame, straight on how to play (D-006, ?open=howto). The end frame is the key visual either way
    ctaUrl: '',                // the client's click-out address (question Q6). Empty: the button says so and goes nowhere.
    ctaWords: 'ORDER NOW',     // a placeholder: the button's words are the client's (Q6)
    mealName: 'CHICKEN TENDER WRAP MEAL',
    legal: 'TM & © 2027 Burger King Company LLC. Used under license. All rights reserved.',
  };
  const q = new URLSearchParams(location.search);
  const $ = (s, el = document) => el.querySelector(s);
  const stage = $('#stage'), overlay = $('#dom-overlay');
  let scene = null, steered = false, soundOn = q.get('sound') !== 'off';

  // ── the stage fills the window, whole, never cropped ──
  const fit = () => { const side = window.__tuneW || 0, s = Math.min((innerWidth - side) / 640, innerHeight / 960); stage.style.left = `calc(50% - ${side / 2}px)`; stage.style.transform = `translate(-50%, -50%) scale(${s})`; };   // side: the tuning panel's width, when ?tune=1 has it open
  addEventListener('resize', fit); fit();

  // ── the key visual, from its own pieces: one layout for the start and the end ──
  const roundel = '<div class="roundel" aria-label="£4.99"><span class="r-pound">£</span><span class="r-four">4</span><span class="r-pence">.99</span></div>';
  const kv = (el, { cta, replay, ring }) => {
    el.innerHTML = `
      <img class="kv-lockup" src="assets/lockup.webp" alt="King Deal Menu">
      <img class="kv-fries" src="assets/fries.webp" alt="">
      <img class="kv-cup" src="assets/cup.webp" alt="">
      <img class="kv-wrap" src="assets/wrap.webp" alt="">
      ${ring ? '<div class="kv-ring"></div>' : ''}${roundel}
      <div class="kv-new"><span>NEW</span></div>
      <div class="kv-name">${CONFIG.mealName}</div>
      <div class="kv-tag"><img class="t-kind" src="assets/tag-kind.webp" alt="Kind"><img class="t-ofa" src="assets/tag-ofa.webp" alt="of a"><img class="t-huge" src="assets/tag-huge.webp" alt="huge"><img class="t-deal" src="assets/tag-deal.webp" alt="deal."><img class="t-logo" src="assets/logo.webp" alt="Burger King"></div>
      <button class="kv-cta" type="button">${cta}</button>
      ${replay ? '<button class="kv-replay" type="button">PLAY AGAIN</button>' : ''}
      <div class="kv-legal">${CONFIG.legal}</div>`;
  };
  kv($('#start'), { cta: 'TAP TO PLAY', ring: true });   // the price is the hero at the start too
  kv($('#end'), { cta: CONFIG.ctaWords, replay: true, ring: true });

  // ── the ticket ──
  const slots = [...document.querySelectorAll('.slot')], hint = $('#hint'), hintText = $('#hint-text'), ticket = $('#ticket');
  const mealName = $('#ticket-title span'), ticketStatus = $('#ticket-title strong');
  const syncTicket = (e) => {
    slots.forEach((el, i) => {
      const count = e.fill[i], target = e.cfg.need[i], done = count >= target;
      const pips = $('.pips', el);
      if (pips.children.length !== target) pips.innerHTML = '<i></i>'.repeat(target);
      [...pips.children].forEach((pip, index) => pip.classList.toggle('on', index < count));
      el.classList.toggle('done', done);
      el.setAttribute('aria-valuemax', String(target));
      el.setAttribute('aria-valuenow', String(count));
      el.setAttribute('aria-valuetext', done ? 'Complete' : `${count} of ${target} collected`);
    });
    if (ticket.classList.contains('complete') !== e.meal) {
      ticket.classList.toggle('complete', e.meal);
      mealName.textContent = e.meal ? 'Chicken Tender Wrap Meal' : 'Chicken Tender';
      ticketStatus.textContent = e.meal ? 'Meal complete!' : 'Wrap Meal';
    }
    hint.classList.toggle('off', e.meal || !!e.fin);
  };
  // OBSTACLES. ?hit=slow: a hit is the stumble alone. Default (?hit=drop): it also knocks the last grab off the ticket. ?obstacles=off: none.
  const hitCost = q.get('hit') === 'slow' ? 'slow' : 'drop', obstacles = q.get('obstacles') !== 'off';
  // THE COUNT-IN (Sanket, 8 Dec: "no 3,2,1 go!"; 9 Dec: "pause during 3,2,1 start running and gameplay on go!"). The game is held still while the
  // rules count (engine.js, `lead`) and the scene passes each beat here: 3, 2, 1, then 0 for GO, when it starts to run.
  // The opening words sit above the numbers for the whole count. ?count=off: none.
  const countIn = q.get('count') !== 'off', countEl = $('#count'), countSay = $('.c-say', countEl), countNum = $('.c-num', countEl);
  const showCount = (n) => {
    countSay.textContent = n ? 'BUILD YOUR MEAL!' : ''; countNum.textContent = n ? String(n) : 'GO!'; countNum.dataset.t = countNum.textContent; countSay.dataset.t = countSay.textContent;
    countEl.className = ''; void countEl.offsetWidth; countEl.className = n ? 'beat' : 'go';
  };
  const setHint = () => { hintText.textContent = !steered ? 'SWIPE TO COLLECT IN ANY ORDER' : obstacles ? 'GRAB THE MEAL, DODGE THE CONES' : 'COLLECT IN ANY ORDER'; };

  // ── what the scene calls ──
  window.PlayableTemplate = {
    updateTimerDisplay() {}, updateScoreDisplay() {}, setTurbo() {},
    showHint(on) { if (!on) { steered = true; setHint(); } },
    syncTicket,
    onCollect(ev) { syncTicket(scene.engine); const el = slots[ev.slot]; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); },
    onSlot() { syncTicket(scene.engine); },
    levelUp() { syncTicket(scene.engine); },
    onBump() { ticket.classList.remove('shake'); void ticket.offsetWidth; ticket.classList.add('shake'); },
    onDrop(ev) { syncTicket(scene.engine); const el = slots[ev.slot]; el.classList.remove('lose'); void el.offsetWidth; el.classList.add('lose'); },   // a dot leaves the ticket
    onMeal() { syncTicket(scene.engine); },
    onCount(n) { showCount(n); },
    onFinishRun() { hint.classList.add('off'); },
    transitionToEnd() { showEnd(); },
  };

  // ── sound: on from the first tap, the corner button turns it off and on ──
  const mute = $('#mute');
  const drawMute = () => { mute.classList.toggle('off', !soundOn); mute.setAttribute('aria-pressed', String(!soundOn)); mute.setAttribute('aria-label', soundOn ? 'Sound on' : 'Sound off'); };
  const applySound = () => { drawMute(); if (scene) scene.applyConfig({ sound: soundOn ? 'on' : 'off' }); };
  for (const ev of ['pointerdown', 'pointerup', 'click']) mute.addEventListener(ev, (e) => e.stopPropagation());   // it is not a steer and not a start
  mute.addEventListener('click', () => { soundOn = !soundOn; applySound(); });
  drawMute();

  // ── the three screens ──
  const show = (name) => { overlay.dataset.activeScene = name; if (scene) scene.reconcileAudio(); };
  const opening = ['kv', 'howto'].includes(q.get('open')) ? q.get('open') : CONFIG.opening;
  // HOW TO PLAY (Sanket 9 Dec: "the paused game screen with howtoplay instruction directly instead of a title page").
  // A round is made and held on its first frame with how to play over it; the tap lets it go, into the usual 3, 2, 1, GO.
  // It comes after the key visual start frame (the default) or first (?open=howto). Play again goes straight to a new round.
  const howto = $('#howto');
  function openHowto() { if (!scene) return; startGame(); scene.pause(); overlay.dataset.howto = '1'; }
  function leaveHowto() { if (overlay.dataset.howto !== '1' || !scene) return; delete overlay.dataset.howto; scene._armAt = performance.now() + 140; scene.resume(); }   // the tap that lets it go is not also a steer
  howto.addEventListener('click', leaveHowto);
  function startGame() {
    if (!scene) return;
    delete overlay.dataset.howto; steered = false; setHint(); countEl.className = '';
    show('Game');
    const stageRect = stage.getBoundingClientRect();
    scene.flyTo = slots.map((slot) => {
      const rect = $('img', slot).getBoundingClientRect();
      return {
        x: (rect.x - stageRect.x + rect.width / 2) * 640 / stageRect.width,
        y: (rect.y - stageRect.y + rect.height / 2) * 960 / stageRect.height,
      };
    });
    scene.resume(); scene.setDemoMode(false); scene.resetGame(); syncTicket(scene.engine);
  }
  function showEnd() {
    if (scene) { scene.setDemoMode(true); scene.hideCastForEnd(); }
    const end = $('#end'); end.classList.remove('kv-in'); show('End'); void end.offsetWidth; end.classList.add('kv-in');
  }
  $('#start').addEventListener('click', openHowto);   // the start frame's tap leads to how to play, not straight into the count
  addEventListener('keydown', (ev) => { if (ev.code !== 'Enter' && ev.code !== 'Space') return; if (overlay.dataset.activeScene === 'Splash') openHowto(); else if (overlay.dataset.howto === '1') leaveHowto(); });   // a keyboard, or a remote's OK
  $('#end .kv-replay').addEventListener('click', startGame);
  $('#end .kv-cta').addEventListener('click', () => {
    if (/^https?:\/\//.test(CONFIG.ctaUrl)) { window.open(CONFIG.ctaUrl, '_blank', 'noopener'); return; }
    const end = $('#end'); if ($('.kv-toast', end)) return;      // no address yet: say so, go nowhere
    const t = document.createElement('div'); t.className = 'kv-toast'; t.textContent = 'The link comes with the campaign'; end.appendChild(t); setTimeout(() => t.remove(), 1800);
  });

  // ── the scene: Open World's, changed (game.js) ──
  const boot = () => {
    // SHARPNESS. A sharp screen (two or more screen pixels to a CSS pixel) gets the game drawn at twice its size, 1280 x 1920,
    // and shown at 640 x 960: the scene's camera magnifies, so every position in the scene stays in 640 x 960.
    // Four times the pixels can be too much for a slow phone, so the frames are watched during play and the game
    // drops back to 640 x 960, once and for good, if they run slow. ?sharp=off starts at 640 x 960; ?sharp=drop forces the drop (the checks).
    // A phone that reports 2 GB of memory or less (Chrome on Android says; iPhones do not) starts at 640 x 960: smooth from the first frame. ?sharp=on overrules it.
    const sharp = q.get('sharp');
    const small = sharp !== 'on' && navigator.deviceMemory !== undefined && navigator.deviceMemory <= 2;
    let res = sharp !== 'off' && !small && (window.devicePixelRatio || 1) >= 1.5 ? 2 : 1;
    const game = new Phaser.Game({
      type: Phaser.AUTO, width: 640 * res, height: 960 * res, parent: 'phaser-host', backgroundColor: '#FAB20A', scene: [RoadScene],
      scale: { mode: Phaser.Scale.NONE, zoom: 1 / res },         // the stage is scaled by CSS, as in the studio
      autoFocus: window.self === window.top,
      render: { pixelArt: false, antialias: true, mipmapFilter: 'LINEAR_MIPMAP_LINEAR', preserveDrawingBuffer: q.has('shot') },   // pixelArt is said out loud: Phaser turns it on by itself (blocky pictures) whenever zoom is not 1.   // mipmaps: pictures shrunk far below their size stay smooth (the scene's _mipReady prepares them)
    });
    window.__game = game; game.renderScale = res; const perf = window.__perf = { mid: 0, late: 0, start: res, small };
    const dropRes = () => { if (res === 1) return; res = 1; game.renderScale = 1; game.scale.setZoom(1); game.scale.resize(640, 960); game.canvas.style.width = '640px'; game.canvas.style.height = '960px'; if (scene && scene._lens) scene._lens(); };   // Phaser leaves the old CSS size when zoom returns to 1
    { // the watch: each 60 frames of play; if a fifth of them or more took longer than 20 ms (the phone is missing 60 a second), twice running, the game drops back.
      // (It was "the middle frame slower than 25 ms": a phone running at 45 a second passed that and stayed rough. 9 Dec.)
      let last = 0, times = [], slow = 0;
      game.events.on('postrender', () => {
        if (res === 1) return; const now = performance.now(), dt = now - last; last = now;
        if (overlay.dataset.activeScene !== 'Game' || document.hidden || dt > 250) { times = []; return; }   // not playing, or the tab was away
        times.push(dt); if (times.length < 60) return;
        const late = times.filter((d) => d > 20).length; times.sort((a, b) => a - b); perf.mid = times[30]; perf.late = late; times = [];
        slow = late >= 12 ? slow + 1 : 0; if (slow >= 2 || sharp === 'drop') dropRes();
      });
    }
    game.events.once('ready', () => {
      const s = game.scene.scenes[0];
      if (window.__load) s.load.on('progress', (v) => window.__load(0.6 + v * 0.38));   // the loading screen's second half: the pictures and the sounds
      const init = () => {
        scene = s; window.__scene = s; s.hitCost = hitCost; s.countIn = countIn;
        s.applyConfig({ place: 'deal', timer: CONFIG.round, difficulty: CONFIG.difficulty, hazards: obstacles, sound: soundOn ? 'on' : 'off' });
        syncTicket(s.engine);
        const open = q.get('scene');
        if (open === 'game') { startGame(); if (q.get('pose') === '1') s.poseForEdit(); }
        else if (open === 'end') showEnd();
        else if (opening === 'howto') openHowto();
        // The loading screen lets go: its bar fills, it stays up until it has been seen for CONFIG.loadingMin in all, then taps pass through
        // and it fades. `ready` is set when the screen can be used, which is what the checks wait for.
        const ld = document.getElementById('loading'), wait = ld ? Math.max(0, CONFIG.loadingMin - (performance.now() - (window.__loadAt || 0))) : 0;
        if (window.__load) window.__load(1);
        setTimeout(() => { if (ld) { ld.classList.add('done'); setTimeout(() => ld.remove(), 400); } if (overlay.dataset.activeScene === 'Splash') $('#start').classList.add('kv-in'); document.documentElement.dataset.ready = '1'; }, wait);   // the start frame builds in as the loading screen fades
      };
      if (s.car) init(); else s.events.once('create', init);
    });
  };
  const fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load("700 30px 'Flame'"), document.fonts.load("400 12px 'Flame Sans'")]) : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).then(boot, boot);
  // ?perf=1: a small read-out for a phone test (frames a second over the last second, the slowest frame, and whether the game is drawn at twice its size).
  if (q.get('perf') === '1') {
    const box = Object.assign(document.createElement('div'), { id: 'perf' }); box.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:60;font:600 12px/1.3 ui-monospace,monospace;background:rgba(0,0,0,.72);color:#fff;padding:5px 8px;border-radius:6px;pointer-events:none;white-space:pre';
    document.body.appendChild(box); let frames = [], last = performance.now(), shown = last;
    const tick = (now) => { frames.push(now - last); last = now; if (now - shown >= 1000) { const g = window.__game, worst = Math.max(...frames), fps = frames.length * 1000 / (now - shown);
      box.textContent = `${fps.toFixed(0)} fps   slowest ${worst.toFixed(0)} ms\n${g ? g.canvas.width + ' x ' + g.canvas.height : ''}${g && window.__perf && window.__perf.start === 2 && g.renderScale === 1 ? '  (dropped from 2x)' : ''}`; frames = []; shown = now; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  // ?tune=1: the tuning panel (tune.js), for learning and tuning by feel. Not loaded otherwise, and not in the zip.
  if (q.get('tune') === '1') { window.__tune = { start: startGame }; document.body.appendChild(Object.assign(document.createElement('script'), { src: 'tune.js?v=6' })); }   // the brand's type first, so the scene's notes are drawn in it
})();
