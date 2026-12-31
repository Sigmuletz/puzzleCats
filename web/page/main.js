// The page around the game. The rules and the drawing are Blood, compiled to puzzlecats.wasm.
// This file only supplies a canvas, the held keys, sounds and a clock.
{
const $ = id => document.getElementById(id);
const VIEW_W = 480, VIEW_H = 272, FRAME = 1000 / 60;
const RESTART = 2048, NEXT = 128;
const KEYS = {
  ArrowLeft: 1, KeyA: 1, ArrowRight: 2, KeyD: 2, ArrowUp: 4, KeyW: 4, ArrowDown: 8, KeyS: 8,
  Space: 16, KeyE: 32, KeyX: 32, KeyQ: 64, KeyC: 64, Tab: NEXT,
  Digit1: 256, Digit2: 512, Digit3: 1024, KeyR: RESTART,
};
const SKILLS = ['Pull', 'Stretch', 'Swipe'];

// Every picture the Blood code asks for by name. moves.blood and room.blood say how each is cut up.
const PICTURES = {
  cats: `miuki_idle miuki_walk miuki_push miuki_fright
    missy_idle missy_walk missy_reach missy_bridge missy_charm missy_fright
    cranti_idle cranti_walk cranti_jump cranti_climb cranti_swipe cranti_fright`,
  world: `back_armchair back_clock back_lamp back_painting back_plant back_shelf back_window
    wall ground_fill ground_top ground_bottom ground_left ground_right water_top water_fill hole
    post post_end rope rope_end box trap_set trap_flat plate_up plate_down hatch gate_blue gate_purple
    lever_off lever_on switch_red switch_green bowl_empty bowl_full cushion
    dog_walk dog_bark dog_charm dog_eat rat_walk rat_flee`,
};
const pictures = {};

const canvas = $('view'), ctx = canvas.getContext('2d');
let game, exports, playing = false, status = -1, hint = '';
let level = 0;
let winTimer = 0;
let held = 0;      // keys that are down now
let tapped = 0;    // keys pressed since the last step, so that a quick tap is never lost

// ---- What the Blood code calls ----

const css = c => {
  c >>>= 0;
  return `rgb(${c >>> 24} ${c >>> 16 & 255} ${c >>> 8 & 255} / ${(c & 255) / 255})`;
};
const decoder = new TextDecoder();
const text = (ptr, len) => decoder.decode(new Uint8Array(exports.memory.buffer, ptr >>> 0, len >>> 0));
const canvasCalls = {
  cv_rect(x, y, w, h, c) { ctx.fillStyle = css(c); ctx.fillRect(x, y, w, h); },
  cv_oval(x, y, rx, ry, turn, c) {
    ctx.fillStyle = css(c);
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(rx, 0), Math.max(ry, 0), turn, 0, 7); ctx.fill();
  },
  cv_tri(x0, y0, x1, y1, x2, y2, c) {
    ctx.fillStyle = css(c);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.fill();
  },
  cv_curve(x0, y0, bx, by, x1, y1, width, c) {
    ctx.strokeStyle = css(c); ctx.lineWidth = width; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(bx, by, x1, y1); ctx.stroke();
  },
  cv_picture(ptr, len, sx, sy, sw, sh, x, y, w, h, dir) {
    ctx.save();
    ctx.translate(dir < 0 ? x + w : x, y);
    if (dir < 0) ctx.scale(-1, 1);
    ctx.drawImage(pictures[text(ptr, len)], sx, sy, sw, sh, 0, 0, w, h);
    ctx.restore();
  },
  cv_tile(ptr, len, sx, sy, sw, sh, x, y, w, h) {
    const scale = canvas.width / VIEW_W, snap = n => Math.round(n * scale) / scale;
    const left = snap(x), top = snap(y);
    ctx.drawImage(pictures[text(ptr, len)], sx, sy, sw, sh, left, top, snap(x + w) - left, snap(y + h) - top);
  },
  cv_hint(ptr, len) {
    const line = text(ptr, len);
    if (line !== hint) $('hint').textContent = hint = line;
  },
};

// ---- Sounds: [wave, from Hz, to Hz, seconds, volume], in the order of the SFX_ bits ----

const SOUNDS = [
  ['sine', 300, 620, .14, .12],      // jump
  ['sawtooth', 1400, 300, .09, .05], // swipe
  ['sine', 130, 45, .2, .3],         // thud
  ['square', 500, 420, .05, .05],    // click
  ['sawtooth', 900, 420, .35, .07],  // spook
  ['triangle', 55, 50, .7, .25],     // purr
  ['sine', 260, 520, .3, .1],        // stretch
  ['triangle', 520, 1040, .3, .14],  // switch
  ['triangle', 520, 1560, .9, .16],  // win
];
let audio;
function play(bits) {
  if (!audio) return;
  SOUNDS.forEach(([type, from, to, secs, volume], i) => {
    if (!(bits >>> i & 1)) return;
    const t = audio.currentTime, osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + secs);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(.001, t + secs);
    osc.connect(gain).connect(audio.destination);
    osc.start(t); osc.stop(t + secs);
  });
}

// ---- Clock ----

function resize() {
  const w = Math.round(canvas.clientWidth * devicePixelRatio), h = Math.round(w * VIEW_H / VIEW_W);
  if (w && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
  ctx.imageSmoothingQuality = 'high';
}
function draw() {
  resize();
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
  exports.pc_draw(game);
  const now = exports.pc_status(game);
  if (now === status) return;
  if (now & 4) won(); else clearTimeout(winTimer);
  status = now;
  const cat = now & 3;
  [...$('cats').children].forEach((b, i) => b.setAttribute('aria-pressed', i === cat));
  document.querySelectorAll('#pad [data-cat]').forEach(b => { b.hidden = +b.dataset.cat !== cat; });
  $('skill').textContent = SKILLS[cat];
}
let last = 0, owed = 0, frame = 0;
function tick(time) {
  if (!playing) return;
  // After a pause or a hidden tab, carry on from here instead of catching up.
  owed += Math.min(time - last, 100);
  last = time;
  try {
    while (owed >= FRAME) {
      owed -= FRAME;
      play(exports.pc_step(game, held | tapped));
      tapped = 0;
    }
    draw();
  } catch (error) {
    fail(error);
    return;
  }
  frame = requestAnimationFrame(tick);
}
function fail(error) {
  console.error(error);
  clearTimeout(winTimer);
  $('picks').hidden = true;
  $('play').hidden = false;
  playing = false;
  $('message').textContent = 'Something went wrong and the game stopped.';
  $('play').textContent = 'Reload';
  $('play').disabled = false;
  $('play').onclick = () => location.reload();
  $('cover').hidden = false;
}

// ---- Levels ----

const picks = [...$('picks').children];
const DONE = 'puzzlecats-done';
let done = [];
try { done = JSON.parse(localStorage.getItem(DONE)) || []; } catch { /* nothing saved, or not allowed to */ }

function won() {
  clearTimeout(winTimer);
  if (!done.includes(level)) done.push(level);
  try { localStorage.setItem(DONE, JSON.stringify(done)); } catch { /* marks last until the page closes */ }
  // Leave a moment for the hearts.
  winTimer = setTimeout(() => {
    const last = level === picks.length - 1;
    showLevels(last ? 'All three made it, and that was the last level. Well played!' : 'All three made it to the cushion!');
    $('play').textContent = last ? 'Play again' : 'Next level';
    $('play').onclick = () => open(last ? level : level + 1);
  }, 1800);
}

/// Pause and show the level list over the picture.
function showLevels(message) {
  clearTimeout(winTimer);
  playing = false;
  held = tapped = 0;
  $('message').textContent = message;
  picks.forEach((b, i) => {
    b.setAttribute('aria-current', i === level);
    b.querySelector('small').textContent = done.includes(i) ? 'Finished' : '';
  });
  $('picks').hidden = false;
  $('cover').hidden = false;
}

function resume() {
  $('cover').hidden = true;
  document.activeElement?.blur();
  try { audio ||= new AudioContext(); } catch { /* no sound, still playable */ }
  held = tapped = 0;
  playing = true;
  last = performance.now();
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(tick);
}

function open(n) {
  clearTimeout(winTimer);
  level = n;
  exports.pc_open(game, n);
  status = -1;
  resume();
}

function pause() {
  if (!playing) return;
  // After a win the list is on its way anyway.
  if (status > 0 && status & 4) return;
  showLevels('Pick a level, or carry on with this one.');
  $('play').textContent = 'Carry on';
  $('play').onclick = resume;
}
picks.forEach((b, i) => { b.onclick = () => open(i); });
$('levels').addEventListener('click', pause);

// ---- Input ----

function press(bit) { held |= bit; tapped |= bit; }
function release(bit) { held &= ~bit; }
addEventListener('keydown', e => {
  if (e.code === 'Escape') { pause(); return; }
  const bit = KEYS[e.code];
  if (!bit || !playing || e.ctrlKey || e.metaKey || e.altKey) return;
  // Shift+Tab still leaves the game for people who move around by keyboard.
  if (e.code === 'Tab' && e.shiftKey) return;
  if (e.code === 'Space' && e.target.closest('button')) e.target.blur();
  e.preventDefault();
  if (!e.repeat) press(bit);
});
addEventListener('keyup', e => release(KEYS[e.code] | 0));
addEventListener('blur', () => { held = 0; });
for (const button of document.querySelectorAll('[data-key]')) {
  const bit = +button.dataset.key, up = () => { release(bit); button.classList.remove('down'); };
  button.addEventListener('pointerdown', e => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    button.classList.add('down');
    press(bit);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, up);
  button.addEventListener('contextmenu', e => e.preventDefault());
  // Enter on a focused button.
  button.addEventListener('click', e => { if (e.detail === 0) tapped |= bit; });
}
$('restart').addEventListener('click', () => { tapped |= RESTART; $('restart').blur(); });
addEventListener('resize', () => { if (exports && !playing) draw(); });

// ---- Start ----

async function loadPicture(name) {
  const image = new Image();
  image.src = `${name}.png`;
  await image.decode();
  pictures[name] = image;
}
async function load() {
  const names = Object.entries(PICTURES).flatMap(([folder, list]) => list.split(/\s+/).map(n => `${folder}/${n}`));
  const [response] = await Promise.all([fetch('puzzlecats.wasm'), ...names.map(loadPicture)]);
  if (!response.ok) throw new Error(`puzzlecats.wasm: ${response.status}`);
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), { env: canvasCalls });
  exports = instance.exports;
  exports.__wasm_call_ctors?.();
  game = exports.pc_new();
  draw();
  showLevels($('message').textContent);
  const next = picks.findIndex((_, i) => !done.includes(i));
  $('play').textContent = 'Play';
  $('play').disabled = false;
  $('play').onclick = () => open(Math.max(next, 0));
}
load().catch(fail);
}
