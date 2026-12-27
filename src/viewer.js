import { stage } from './stage.js';
import { plan, playhead } from './timeline.js';

const $ = (id) => document.getElementById(id);
const strings = {
  study: ['Shield study', '护盾演武'],
  material: ['Material', '护盾材质'],
  water: ['Water', '水纹'],
  light: ['Light', '辉光'],
  ice: ['Ice', '霜晶'],
  durability: ['Shield', '护盾值'],
  hits: ['Impacts', '命中'],
  heavy: ['Heavy strike', '重击'],
  cascade: ['Cascade', '四连击'],
  storm: ['Crystal storm', '冰晶风暴'],
  charge: ['Charging', '凝聚'],
  release: ['In flight', '发射'],
  contact: ['Impact', '受击'],
  break: ['Shattered', '破盾'],
  rest: ['Rest', '静止'],
  tap: ['Tap the shield to aim', '轻点盾面，改变落点'],
  aimed: ['Aim locked  ·  Tap outside to reset', '已定点 · 点击盾外恢复默认落点'],
  iceDesc: [
    'Each hit cuts a new fissure. The last one frees the plates along their shared edges.',
    '裂纹从每个落点向外扩展。最后一击让冰壳沿晶面崩解。',
  ],
  waterDesc: [
    'A small dent sends a ripple across the film. The last impact scatters the water into droplets.',
    '命中点轻微内凹，涟漪沿水膜扩散。破盾时水珠顺着冲击方向溅开。',
  ],
  lightDesc: [
    'Particles gather on the struck side, then peel away as the fracture reaches them.',
    '受击处的光粒瞬间聚亮。破裂从最后一个命中点扩散，沿途的光粒依次脱落。',
  ],
  play: ['Play', '播放'],
  pause: ['Pause', '暂停'],
  audio: ['Impact sounds', '受击音效'],
  replay: ['Reset and replay', '重播'],
  speed: ['Playback speed', '播放速度'],
  seek: ['Playback time', '时间轴'],
};
const canvas = document.querySelector('canvas');
const tint = { water: '#7df3ed', light: '#ffce80', ice: '#a7d8ff' };
let lang = Number(navigator.language.startsWith('zh'));
const t = (key) => strings[key][lang];
let engine,
  seq,
  player,
  time = 0,
  kind = 'ice',
  pattern = 'cascade',
  target = null;
let running = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastTime = null,
  speed = 1,
  sound = false,
  ctx,
  noise;
const icon = (id, name) =>
  $(id)
    .querySelector('use')
    .setAttribute('href', '#' + name);

// Non-musical impact foley. Only a user gesture can create this context.
function soundEvent(event) {
  if (!sound || event.type !== 'contact') return;
  const at = ctx.currentTime,
    duration = event.breaks ? 0.56 : kind === 'light' ? 0.16 : 0.23;
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  source.buffer = noise;
  filter.type = kind === 'water' ? 'lowpass' : 'bandpass';
  filter.frequency.setValueAtTime({ light: 4700, water: 1300, ice: 3200 }[kind], at);
  filter.frequency.exponentialRampToValueAtTime({ light: 880, water: 125, ice: 600 }[kind], at + duration);
  filter.Q.value = kind === 'light' ? 4 : 0.74;
  const level = (pattern === 'storm' ? 0.074 : 0.16) * (event.breaks ? 1.6 : 1);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(at, event.i * 0.013);
  source.stop(at + duration);
}
function translate() {
  document.documentElement.lang = lang ? 'zh-CN' : 'en';
  document.title = 'Verdant FX · ' + t('study');
  $('lang').textContent = lang ? 'EN' : '中文';
  document.querySelectorAll('[data-t]').forEach((el) => (el.textContent = t(el.dataset.t)));
  for (const id of ['speed', 'audio', 'seek', 'replay', 'toggle']) {
    const title = t(id === 'toggle' ? (running ? 'pause' : 'play') : id);
    $(id).title = title;
    $(id).setAttribute('aria-label', title);
  }
  $('desc').textContent = t(kind + 'Desc');
  $('aim').textContent = t(target ? 'aimed' : 'tap');
  icon('toggle', running ? 'pause' : 'play');
}
function render() {
  const f = engine.draw(seq, kind, time);
  $('hp').textContent = f.remaining.toLocaleString('en-US');
  $('energy').style.transform = 'scaleX(' + f.remaining / seq.shield + ')';
  $('count').textContent = f.count + ' / ' + seq.impacts.length;
  $('phase').textContent = t(f.phase);
  $('seek').value = String(time);
  $('timeline').style.setProperty('--elapsed', (time / seq.duration) * 100 + '%');
  $('clock').textContent = time.toFixed(2);
}
function setUp(start = 0) {
  seq = plan(pattern, { target });
  player = playhead(seq, soundEvent);
  time = start;
  player.seek(start);
  lastTime = null;
  $('seek').max = String(seq.duration);
  $('end').textContent = seq.duration.toFixed(2);
  $('trackMarks').replaceChildren(
    ...seq.impacts.map((h) => {
      const el = document.createElement('i');
      el.style.left = (h.at / seq.duration) * 100 + '%';
      return el;
    })
  );
  document
    .querySelectorAll('[data-pattern]')
    .forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.pattern === pattern)));
  document
    .querySelectorAll('[data-kind]')
    .forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.kind === kind)));
  document.documentElement.style.setProperty('--tint', tint[kind]);
  translate();
  render();
}
function pauseOrPlay() {
  running = !running;
  lastTime = null;
  if (running && time >= seq.duration) {
    time = 0;
    player.reset();
  }
  translate();
}
function frame(stamp) {
  if (running && !document.hidden) {
    const dt = lastTime === null ? 0 : (stamp - lastTime) * 0.001;
    time += speed * dt;
    if (time >= seq.duration) {
      player.advance(seq.duration);
      time %= seq.duration;
      player.reset();
    }
    player.advance(time);
    render();
  }
  lastTime = document.hidden ? null : stamp;
  requestAnimationFrame(frame);
}
function start() {
  engine = stage(canvas);
  setUp(1.13);
  for (const b of document.querySelectorAll('[data-kind]'))
    b.onclick = () => {
      kind = b.dataset.kind;
      setUp(time);
    };
  for (const b of document.querySelectorAll('[data-pattern]'))
    b.onclick = () => {
      pattern = b.dataset.pattern;
      setUp(running ? 0 : plan(pattern).impacts[0].at + 0.105);
    };
  $('toggle').onclick = pauseOrPlay;
  $('lang').onclick = () => {
    lang = 1 - lang;
    translate();
    render();
  };
  $('replay').onclick = () => {
    running = true;
    setUp();
  };
  $('seek').oninput = () => {
    running = false;
    time = Number($('seek').value);
    player.seek(time);
    translate();
    render();
  };
  $('speed').onclick = () => {
    speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1;
    $('speed').textContent = speed + '×';
  };
  $('audio').onclick = async () => {
    if (!ctx) {
      ctx = new AudioContext();
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const channel = noise.getChannelData(0);
      for (let i = 0; i < channel.length; i++) channel[i] = 2 * Math.random() - 1;
    }
    sound = !sound;
    if (sound) await ctx.resume();
    else await ctx.suspend();
    $('audio').setAttribute('aria-pressed', String(sound));
    icon('audio', sound ? 'on' : 'off');
  };
  canvas.onclick = (e) => {
    const at = engine.aim(e.clientX, e.clientY);
    if (!(at || target)) return;
    target = at || null;
    setUp(running ? 0 : seq.impacts[0].at + 0.09);
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      pauseOrPlay();
    }
  });
  window.addEventListener('resize', () => {
    engine.resize();
    render();
  });
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted) {
      running = false;
      engine.dispose();
      ctx?.close();
    }
  });
  document.addEventListener('visibilitychange', () => {
    lastTime = null;
  });
  requestAnimationFrame(frame);
}
try {
  start();
} catch (error) {
  $('fail').hidden = false;
  console.error(error);
}
