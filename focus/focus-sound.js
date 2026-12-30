'use strict';
/* focus-sound.js — Bộ âm thanh chuẩn studio (kết hợp mẫu thu thực tế trong focus/audio/ và Web Audio sạch không rè).
   Hoạt động mượt cả offline, PWA và Android WebView nhờ cache Service Worker và fallback Web Audio tức thời. */

var SOUND_PACKS = [
  { id: 'crisp', name: 'Trong trẻo', desc: 'Tiếng teng sáng, vui tai' },
  { id: 'zen', name: 'Chuông ấm', desc: 'Êm dịu, hợp ban đêm' },
  { id: 'wood', name: 'Gõ gỗ', desc: 'Mộc khô gọn, tối giản' },
  { id: 'arcade', name: 'Vui tai', desc: 'Nhịp sáng giàu động lực' }
];

var POMO_RINGTONES = [
  { id: 'classic', name: 'Chuông cổ điển', desc: 'Âm ngân nhẹ có vọng' },
  { id: 'zen', name: 'Chuông thiền', desc: 'Trầm ấm, ngân sâu' },
  { id: 'marimba', name: 'Marimba ấm', desc: 'Gõ gỗ ngân nhanh' },
  { id: 'crystal', name: 'Chuông pha lê', desc: 'Cao trong, sắc nét' },
  { id: 'beep', name: 'Bíp kép', desc: 'Nhịp điện tử gọn gàng' }
];

var AMBIENT_MODES = [
  { id: 'off', name: 'Tắt', desc: 'Không phát tiếng nền', when: 'Khi bạn ở nơi yên tĩnh tuyệt đối và không cần âm nền.' },
  { id: 'rain', name: 'Mưa rơi', desc: 'Tiếng mưa mái hiên tự nhiên', when: 'Thư giãn, giảm căng thẳng, đọc nhẹ khi đầu óc hơi áp lực.' },
  { id: 'wind', name: 'Gió nhẹ', desc: 'Làn gió thiên nhiên êm dịu', when: 'Tạo không gian thoáng khi viết lách, sáng tạo hoặc lên ý tưởng.' },
  { id: 'brown', name: 'Brown Noise', desc: 'Ồn nâu trầm ấm che tạp âm', when: 'Dễ xao nhãng, nghĩ lan man (ADHD) hoặc chặn tiếng ồn trầm.' },
  { id: 'pink', name: 'Pink Noise', desc: 'Ồn hồng cân bằng, hỗ trợ trí nhớ', when: 'Đọc hiểu, học thuộc, ghi nhớ dài hạn và giữ nhịp đều.' },
  { id: 'green', name: 'Green Noise', desc: 'Ồn xanh 500 Hz, học lâu đỡ mỏi', when: 'Học liền nhiều tiếng, đọc tài liệu dài mà không bị mỏi tai.' },
  { id: 'white', name: 'White Noise', desc: 'Ồn trắng dịu, chắn tiếng nói', when: 'Học ở quán cà phê, nơi đông người để chặn tiếng nói chuyện.' },
  { id: 'alpha', name: 'Alpha 10 Hz', desc: 'Thư giãn tỉnh táo, đọc hiểu sâu', when: 'Đọc sách, ghi chép, vào guồng tập trung thoải mái (nên đeo tai nghe).' },
  { id: 'beta', name: 'Beta 15 Hz', desc: 'Tỉnh táo logic, hợp toán & code', when: 'Giải bài tập, làm toán, lập trình, tư duy logic nhanh (nên đeo tai nghe).' },
  { id: 'gamma', name: 'Gamma 40 Hz', desc: 'Tập trung cao độ, ghi nhớ sâu', when: 'Ôn thi gấp, tổng hợp kiến thức khó, cần tập trung tối đa (nên đeo tai nghe).' }
];

var AMBIENT_BREAK_MODES = [
  { id: 'tick', name: 'Đồng hồ gỗ' },
  { id: 'tickQuartz', name: 'Kim giây êm' },
  { id: 'tickLoft', name: 'Gõ trúc dịu' },
  { id: 'off', name: 'Tắt khi nghỉ' }
];
var BREAK_TICK_IDS = new Set(['tick', 'tickQuartz', 'tickLoft']);

var SOUND_CFG_DEF = {
  minrec: 5,
  recp: true,
  ab: false,
  af: false,
  afloat: false,
  afloatMode: 'both',
  snd: true,
  sndFocus: true,
  sndBreak: true,
  vib: true,
  tkf: false,
  tkb: false,
  vol: 60,
  muted: false,
  soundPack: 'crisp',
  ringtone: 'classic',
  ringFocus: 'classic',
  ringBreak: 'crystal',
  sfxTask: true,
  sfxHabit: true,
  sfxUi: true,
  sfxPomoAct: true,
  ambient: 'off',
  ambientBreak: 'tick',
  ambientVol: 35,
  ambientBreakVol: 35,
  ambientAuto: true,
  syncTimer: true,
  liveAlert: true,
  liveAlertSec: true
};

var SOUND_PACK_IDS = new Set(SOUND_PACKS.map(x => x.id));
var POMO_RINGTONE_IDS = new Set(POMO_RINGTONES.map(x => x.id));
var AMBIENT_MODE_IDS = new Set(AMBIENT_MODES.map(x => x.id));
var AMBIENT_BREAK_IDS = new Set(AMBIENT_BREAK_MODES.map(x => x.id));

function clampPct(v, fb) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fb;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function normSoundCfg(raw) {
  const src = raw && typeof raw === 'object' ? { ...raw } : {};
  if (src.tk !== undefined && src.tkf === undefined) {
    src.tkf = src.tk >= 1;
    src.tkb = src.tk === 2;
  }
  const fNum = Math.round(Number(src.f) || 25);
  src.f = Math.max(1, Math.min(180, fNum));
  src.vol = clampPct(src.vol, SOUND_CFG_DEF.vol);
  src.ambientVol = clampPct(src.ambientVol, SOUND_CFG_DEF.ambientVol);
  src.ambientBreakVol = clampPct(src.ambientBreakVol, SOUND_CFG_DEF.ambientBreakVol);
  src.muted = src.muted === true;
  const legacySnd = src.snd !== undefined ? !!src.snd : SOUND_CFG_DEF.snd;
  src.sndFocus = src.sndFocus !== undefined ? !!src.sndFocus : legacySnd;
  src.sndBreak = src.sndBreak !== undefined ? !!src.sndBreak : legacySnd;
  src.snd = src.sndFocus || src.sndBreak;
  src.vib = src.vib !== undefined ? !!src.vib : SOUND_CFG_DEF.vib;
  src.tkf = src.tkf !== undefined ? !!src.tkf : SOUND_CFG_DEF.tkf;
  src.tkb = src.tkb !== undefined ? !!src.tkb : SOUND_CFG_DEF.tkb;
  src.sfxTask = src.sfxTask !== undefined ? !!src.sfxTask : SOUND_CFG_DEF.sfxTask;
  src.sfxHabit = src.sfxHabit !== undefined ? !!src.sfxHabit : SOUND_CFG_DEF.sfxHabit;
  src.sfxUi = src.sfxUi !== undefined ? !!src.sfxUi : SOUND_CFG_DEF.sfxUi;
  src.sfxPomoAct = src.sfxPomoAct !== undefined ? !!src.sfxPomoAct : SOUND_CFG_DEF.sfxPomoAct;
  src.ambientAuto = true;
  src.soundPack = SOUND_PACK_IDS.has(src.soundPack) ? src.soundPack : SOUND_CFG_DEF.soundPack;
  const legacyRing = POMO_RINGTONE_IDS.has(src.ringtone) ? src.ringtone : '';
  src.ringFocus = POMO_RINGTONE_IDS.has(src.ringFocus) ? src.ringFocus : (legacyRing || SOUND_CFG_DEF.ringFocus);
  src.ringBreak = POMO_RINGTONE_IDS.has(src.ringBreak) ? src.ringBreak : (legacyRing || SOUND_CFG_DEF.ringBreak);
  src.ringtone = src.ringFocus;
  src.ambient = AMBIENT_MODE_IDS.has(src.ambient) ? src.ambient : SOUND_CFG_DEF.ambient;
  src.ambientBreak = AMBIENT_BREAK_IDS.has(src.ambientBreak) ? src.ambientBreak : SOUND_CFG_DEF.ambientBreak;
  src.syncTimer = src.syncTimer !== undefined ? !!src.syncTimer : SOUND_CFG_DEF.syncTimer;
  src.liveAlert = src.liveAlert !== undefined ? !!src.liveAlert : SOUND_CFG_DEF.liveAlert;
  src.liveAlertSec = src.liveAlertSec !== undefined ? !!src.liveAlertSec : SOUND_CFG_DEF.liveAlertSec;
  src.afloatMode = (src.afloatMode === 'focus' || src.afloatMode === 'break') ? src.afloatMode : 'both';
  return src;
}

function canPlaySoundEvent(cfg, ev) {
  if (!cfg || cfg.muted) return false;
  if (ev === 'tickBreak') {
    return !!cfg.tkb && clampPct(cfg.ambientBreakVol, SOUND_CFG_DEF.ambientBreakVol) > 0;
  }
  if (clampPct(cfg.vol, SOUND_CFG_DEF.vol) <= 0) return false;
  switch (ev) {
    case 'taskCheck':
    case 'subtaskCheck':
    case 'uncheck':
      return !!cfg.sfxTask;
    case 'habitCheck':
    case 'habitAllDone':
    case 'habitRankUp':
      return !!cfg.sfxHabit;
    case 'pomoStart':
    case 'pomoPause':
    case 'pomoReset':
      return !!cfg.sfxPomoAct;
    case 'tickFocus':
      return !!cfg.tkf;
    case 'ringFocus':
      return cfg.sndFocus !== undefined ? !!cfg.sndFocus : !!cfg.snd;
    case 'ringBreak':
      return cfg.sndBreak !== undefined ? !!cfg.sndBreak : !!cfg.snd;
    case 'uiAdd':
    case 'uiSchedule':
    case 'uiDelete':
    case 'uiWarn':
      return !!cfg.sfxUi;
    default:
      return false;
  }
}

function resolveAmbientMode(cfg, pomoRun, pomoMode = 'f') {
  if (!cfg || cfg.muted || !pomoRun) return 'off';
  if (pomoMode === 'b') {
    if (clampPct(cfg.ambientBreakVol, SOUND_CFG_DEF.ambientBreakVol) <= 0) return 'off';
    const brk = cfg.ambientBreak || SOUND_CFG_DEF.ambientBreak;
    if (BREAK_TICK_IDS.has(brk)) return brk;
    return 'off';
  }
  if (clampPct(cfg.ambientVol, SOUND_CFG_DEF.ambientVol) <= 0) return 'off';
  return AMBIENT_MODE_IDS.has(cfg.ambient) ? cfg.ambient : 'off';
}

function shouldAmbientPlay(cfg, pomoRun, pomoMode = 'f') {
  return resolveAmbientMode(cfg, pomoRun, pomoMode) !== 'off';
}

function scfg(k) {
  const cfg = typeof S !== 'undefined' && S?.cfg ? S.cfg : SOUND_CFG_DEF;
  return cfg[k] ?? SOUND_CFG_DEF[k];
}

if (typeof S !== 'undefined' && S && typeof S === 'object') {
  S.cfg = normSoundCfg(S.cfg);
}

const FocusSound = (() => {
  const AUDIO_BASE = (() => {
    try {
      if (typeof document !== 'undefined' && document.currentScript?.src) {
        return new URL('audio/', document.currentScript.src).href;
      }
      if (typeof location !== 'undefined' && /\/focus\//.test(location.pathname || '')) {
        return 'audio/';
      }
    } catch (_) {}
    return 'focus/audio/';
  })();

  const AUDIO_FILES = {
    rain: 'amb-rain.mp3',
    wind: 'amb-wind.mp3',
    brown: 'amb-brown.mp3',
    pink: 'amb-pink.mp3',
    green: 'amb-green.mp3',
    white: 'amb-white.mp3',
    alpha: 'amb-alpha.mp3',
    beta: 'amb-beta.mp3',
    gamma: 'amb-gamma.mp3',
    tickWoodA: 'tick-wood-a.mp3',
    tickWoodB: 'tick-wood-b.mp3',
    tickQuartzA: 'tick-quartz-a.mp3',
    tickQuartzB: 'tick-quartz-b.mp3',
    uiWood: 'ui-wood-tap.mp3',
    uiPop: 'ui-pop.mp3',
    ringBell: 'ring-bell.mp3',
    ringCrystal: 'ring-crystal.mp3'
  };

  let ctx = null;
  let masterBus = null;
  let sfxBus = null;
  let clickNoiseBuf = null;
  let warmBrownBuf = null;
  let tkAlt = 0;
  let lastRingAt = 0;
  let activeRing = null;
  const lastAt = Object.create(null);

  // Decoded real-sample cache
  const sampleCache = Object.create(null);
  const sampleInflight = Object.create(null);
  let preloaded = false;

  // Ambient engine state
  let ambState = null; // { id, mode, srcs, bedGain, master, nodes, stopped }
  let ambPreviewState = null;
  let ambPreviewTimer = 0;
  let ambSeq = 0;
  let ambTickTimer = 0;
  let ambTickAlt = 0;

  function loadSample(key, onReady) {
    if (!key || !AUDIO_FILES[key]) return Promise.resolve(null);
    if (sampleCache[key]) {
      if (typeof onReady === 'function') onReady(sampleCache[key]);
      return Promise.resolve(sampleCache[key]);
    }
    if (!ctx || typeof fetch !== 'function' || typeof ctx.decodeAudioData !== 'function') {
      return Promise.resolve(null);
    }
    if (!sampleInflight[key]) {
      const url = AUDIO_BASE + AUDIO_FILES[key];
      sampleInflight[key] = fetch(url)
        .then(r => (r && r.ok ? r.arrayBuffer() : null))
        .then(ab => (ab && ctx ? ctx.decodeAudioData(ab) : null))
        .then(buf => {
          if (buf) sampleCache[key] = buf;
          delete sampleInflight[key];
          return buf || null;
        })
        .catch(() => {
          delete sampleInflight[key];
          return null;
        });
    }
    return sampleInflight[key].then(buf => {
      if (buf && typeof onReady === 'function') onReady(buf);
      return buf;
    });
  }

  function preloadCoreSamples() {
    if (preloaded || !ctx || typeof fetch !== 'function' || typeof ctx.decodeAudioData !== 'function') return;
    preloaded = true;
    const core = [
      'tickWoodA', 'tickWoodB',
      'tickQuartzA', 'tickQuartzB',
      'uiWood', 'uiPop',
      'ringBell', 'ringCrystal'
    ];
    const cfg = currentCfg();
    if (AUDIO_FILES[cfg.ambient]) {
      void loadSample(cfg.ambient);
    }
    Promise.all(core.map(k => loadSample(k))).catch(() => {});
  }

  function ensureCtx() {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!ctx) {
        ctx = new AC();
        // Transparent studio safety limiter (preserves natural dynamics without pumping)
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -3;
        comp.knee.value = 10;
        comp.ratio.value = 3.5;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;
        comp.connect(ctx.destination);
        masterBus = comp;

        // Clean intimate SFX bus (dry studio path without metallic comb slapback delays)
        const bus = ctx.createGain();
        bus.gain.value = 1;
        const warm = ctx.createBiquadFilter();
        warm.type = 'lowpass';
        warm.frequency.value = 4600;
        warm.Q.value = 0.707;
        bus.connect(warm);
        warm.connect(masterBus);
        sfxBus = bus;

        // Pre-compute smoothed 55ms impulse noise buffer for crisp mallet contact
        if (typeof ctx.createBuffer === 'function') {
          const sr = ctx.sampleRate || 44100;
          const len = Math.max(256, Math.floor(sr * 0.055));
          const buf = ctx.createBuffer(1, len, sr);
          const ch = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            const env = Math.exp(-i / (sr * 0.007));
            ch[i] = (Math.random() * 2 - 1) * env;
          }
          clickNoiseBuf = buf;
        }
      }
      if (ctx.state === 'suspended') {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      preloadCoreSamples();
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function unlock() {
    const o = ensureCtx();
    if (o) {
      preloadCoreSamples();
      syncAmbient();
    }
    return !!o;
  }

  function currentCfg() {
    const raw = typeof S !== 'undefined' && S?.cfg ? S.cfg : SOUND_CFG_DEF;
    return normSoundCfg(raw);
  }

  // Fletcher-Munson loudness compensation for comfortable mid/upper UI chimes
  function eqGain(freq) {
    return Math.min(1.05, Math.pow(820 / Math.max(420, freq), 0.36));
  }

  // Play cached real audio clip (non-blocking if not loaded yet)
  function playSample(o, dest, key, opts = {}) {
    const buf = sampleCache[key];
    if (!buf || typeof o.createBufferSource !== 'function') return null;
    const { delay = 0, peak = 0.65, rate = 1.0, lpFreq = 0, dur = 0 } = opts;
    const t0 = o.currentTime + delay;
    const src = o.createBufferSource();
    src.buffer = buf;
    if (rate !== 1.0 && src.playbackRate) {
      src.playbackRate.setValueAtTime(rate, t0);
    }
    const g = o.createGain();
    g.gain.setValueAtTime(Math.max(0.0005, peak), t0);
    if (dur > 0.04) {
      const fadeStart = t0 + Math.max(0.02, dur - 0.08);
      g.gain.setValueAtTime(Math.max(0.0005, peak), fadeStart);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    }
    if (lpFreq > 0) {
      const lp = o.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(lpFreq, t0);
      lp.Q.setValueAtTime(0.707, t0);
      src.connect(lp);
      lp.connect(g);
    } else {
      src.connect(g);
    }
    g.connect(dest);
    src.start(t0);
    if (dur > 0) {
      src.stop(t0 + dur + 0.04);
    }
    return src;
  }

  // Physical felt/acrylic mallet contact transient
  function malletTap(o, dest, freq, delay = 0, peak = 0.04) {
    if (!clickNoiseBuf || typeof o.createBufferSource !== 'function' || peak <= 0.001) return;
    const t0 = o.currentTime + delay;
    const src = o.createBufferSource();
    src.buffer = clickNoiseBuf;
    const bp = o.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(Math.min(3200, Math.max(680, freq)), t0);
    bp.Q.setValueAtTime(1.4, t0);
    const g = o.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.0016);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.018);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + 0.024);
  }

  function tone(o, dest, opts) {
    const {
      type = 'sine',
      f0 = 440,
      f1 = f0,
      delay = 0,
      dur = 0.14,
      attack = 0.005,
      peak = 0.24,
      filterFreq = 3200,
      filterQ = 0.707
    } = opts;
    const t0 = o.currentTime + delay;
    const osc = o.createOscillator();
    const g = o.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, f0), t0);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur * 0.8);
    }
    const safePeak = Math.max(0.0005, peak * eqGain(Math.max(f0, f1)));
    const safeAtt = Math.max(0.0035, attack);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(safePeak, t0 + safeAtt);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(safeAtt + 0.02, dur));

    if (filterFreq > 0) {
      const flt = o.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(filterFreq, t0);
      flt.Q.setValueAtTime(filterQ, t0);
      osc.connect(flt);
      flt.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  // Modal resonator bell/celesta voice: fast-damping upper partials + smooth warmth
  function bellChime(o, dest, freq, opts = {}) {
    const {
      delay = 0,
      dur = 0.38,
      peak = 0.26,
      attack = 0.004,
      warm = false,
      mallet = false,
      filterFreq = warm ? 2200 : 3400
    } = opts;
    const t0 = o.currentTime + delay;
    const compPeak = peak * eqGain(freq);

    const bus = o.createBiquadFilter();
    bus.type = 'lowpass';
    bus.frequency.setValueAtTime(filterFreq, t0);
    bus.Q.setValueAtTime(0.707, t0);
    bus.connect(dest);

    const partials = warm
      ? [[1, 1, 1], [2, 0.18, 0.34]]
      : [[1, 1, 1], [2, 0.24, 0.36], [3, 0.045, 0.18]];

    partials.forEach(([mult, amp, decayRatio]) => {
      const f = freq * mult;
      if (f > 4200) return;
      const osc = o.createOscillator();
      const g = o.createGain();
      const d = Math.max(0.045, dur * decayRatio);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(Math.max(0.0005, compPeak * amp), t0 + Math.max(0.0035, attack));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      osc.connect(g);
      g.connect(bus);
      osc.start(t0);
      osc.stop(t0 + d + 0.04);
    });

    if (mallet) {
      malletTap(o, dest, Math.min(2200, freq * 1.6), delay, compPeak * 0.14);
    }
  }

  // Physical rosewood marimba bar synthesis
  function marimbaHit(o, dest, freq, opts = {}) {
    const {
      delay = 0,
      dur = 0.14,
      peak = 0.26,
      filterFreq = 1950
    } = opts;
    const t0 = o.currentTime + delay;
    const compPeak = peak * eqGain(freq);

    const lp = o.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(filterFreq, t0);
    lp.Q.setValueAtTime(0.707, t0);
    lp.connect(dest);

    const fund = o.createOscillator();
    const fg = o.createGain();
    fund.type = 'sine';
    fund.frequency.setValueAtTime(freq, t0);
    fg.gain.setValueAtTime(0.0001, t0);
    fg.gain.linearRampToValueAtTime(Math.max(0.0005, compPeak), t0 + 0.004);
    fg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    fund.connect(fg);
    fg.connect(lp);
    fund.start(t0);
    fund.stop(t0 + dur + 0.03);

    const ovFreq = freq * 3.98;
    if (ovFreq < 4400) {
      const ov = o.createOscillator();
      const og = o.createGain();
      ov.type = 'sine';
      ov.frequency.setValueAtTime(ovFreq, t0);
      og.gain.setValueAtTime(0.0001, t0);
      og.gain.linearRampToValueAtTime(Math.max(0.0005, compPeak * 0.22), t0 + 0.003);
      og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.026);
      ov.connect(og);
      og.connect(lp);
      ov.start(t0);
      ov.stop(t0 + 0.038);
    }

    malletTap(o, dest, Math.min(1150, freq * 1.1), delay, compPeak * 0.18);
  }

  // Warm Kalimba / Rhodes mallet voice for "Vui tai" pack (replaces buzzing triangle waves completely)
  function kalimbaPluck(o, dest, freq, opts = {}) {
    const {
      delay = 0,
      dur = 0.24,
      peak = 0.22,
      popScale = 0
    } = opts;
    const t0 = o.currentTime + delay;
    const compPeak = peak * eqGain(freq);

    const lp = o.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2800, t0);
    lp.Q.setValueAtTime(0.707, t0);
    lp.connect(dest);

    const fund = o.createOscillator();
    const fg = o.createGain();
    fund.type = 'sine';
    fund.frequency.setValueAtTime(freq, t0);
    fg.gain.setValueAtTime(0.0001, t0);
    fg.gain.linearRampToValueAtTime(Math.max(0.0005, compPeak), t0 + 0.0045);
    fg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    fund.connect(fg);
    fg.connect(lp);
    fund.start(t0);
    fund.stop(t0 + dur + 0.035);

    // Subtle fast-decaying warm 2nd harmonic gives kalimba/rhodes tactile bounce
    if (freq * 2 < 4000) {
      const h2 = o.createOscillator();
      const hg = o.createGain();
      h2.type = 'sine';
      h2.frequency.setValueAtTime(freq * 2, t0);
      hg.gain.setValueAtTime(0.0001, t0);
      hg.gain.linearRampToValueAtTime(Math.max(0.0005, compPeak * 0.28), t0 + 0.0035);
      hg.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.075, dur * 0.42));
      h2.connect(hg);
      hg.connect(lp);
      h2.start(t0);
      h2.stop(t0 + 0.09);
    }

    if (popScale > 0 && sampleCache.uiPop) {
      playSample(o, dest, 'uiPop', { delay, peak: Math.min(0.32, compPeak * popScale), rate: Math.min(1.15, Math.max(0.88, freq / 720)) });
    } else {
      malletTap(o, dest, Math.min(2000, freq * 1.4), delay, compPeak * 0.14);
    }
  }

  // Short damped modal strike (used to preserve "Gõ trúc dịu" + instant fallback before audio decode finishes)
  function modalPulse(o, dest, freq, opts = {}) {
    const {
      type = 'sine',
      delay = 0,
      dur = 0.045,
      attack = 0.0022,
      peak = 0.14,
      filterFreq = 2200,
      filterQ = 0.9,
      fEnd = freq
    } = opts;
    const t0 = o.currentTime + delay;
    const osc = o.createOscillator();
    const g = o.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(50, freq), t0);
    if (fEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(50, fEnd), t0 + dur * 0.85);
    }
    const safePeak = Math.max(0.0005, peak);
    const safeAtt = Math.max(0.0018, attack);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(safePeak, t0 + safeAtt);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(safeAtt + 0.012, dur));

    const flt = o.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(filterFreq, t0);
    flt.Q.setValueAtTime(filterQ, t0);
    osc.connect(flt);
    flt.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.025);
  }

  function microNoiseBurst(o, dest, freq, q, delay, dur, peak) {
    if (!clickNoiseBuf || typeof o.createBufferSource !== 'function' || peak <= 0.0005) return;
    const t0 = o.currentTime + delay;
    const src = o.createBufferSource();
    src.buffer = clickNoiseBuf;
    const bp = o.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, t0);
    bp.Q.setValueAtTime(q, t0);
    const ng = o.createGain();
    ng.gain.setValueAtTime(0.0001, t0);
    ng.gain.linearRampToValueAtTime(peak, t0 + 0.0018);
    ng.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(dest);
    src.start(t0);
    src.stop(t0 + dur + 0.015);
  }

  function isPhoneDevice() {
    if (typeof window === 'undefined') return false;
    if (window.FocusDesktop?.isDesktop) return false;
    if (window.FocusAndroid?.isAndroid) return true;
    const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
    if (/Android|iPhone|iPod|iPad|Mobile/i.test(ua)) return true;
    try {
      if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) return true;
    } catch (_) {}
    return false;
  }

  function breakTickVolScale(volPct) {
    const x = clampPct(volPct, SOUND_CFG_DEF.ambientBreakVol) / 100;
    if (x <= 0) return 0;
    // Perceptual boost on phone speakers so break ticks cut through without maxing system volume
    return isPhoneDevice() ? Math.pow(x, 0.5) : x;
  }

  function breakTickTargetGain(volPct, mode) {
    return breakTickVolScale(volPct) * ambGainMult(mode);
  }

  function connectTickPresence(o, srcNode, destNode, nodes) {
    if (!isPhoneDevice() || typeof o.createBiquadFilter !== 'function') {
      srcNode.connect(destNode);
      return;
    }
    try {
      const presence = o.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2100;
      presence.Q.value = 0.85;
      presence.gain.value = 5.5;
      srcNode.connect(presence);
      presence.connect(destNode);
      if (nodes) nodes.push(presence);
    } catch (_) {
      srcNode.connect(destNode);
    }
  }

  // Real sample-first clock tick-tock engine; preserves exact user-approved "Gõ trúc dịu" (tickLoft)
  function playClockStyleTick(o, dest, style, alt, volScale, delay = 0) {
    const v = Math.max(0.08, Math.min(3.6, volScale));
    if (style === 'tickLoft') {
      // Preserved intact: Warm hollow bamboo / marimba woodblock tick ("Gõ trúc dịu")
      const f = alt ? 523.25 : 659.25;
      microNoiseBurst(o, dest, alt ? 880 : 1080, 2.4, delay, 0.013, 0.14 * v);
      modalPulse(o, dest, f, { delay, dur: 0.056, attack: 0.0024, peak: 0.34 * v, filterFreq: 1750 });
      modalPulse(o, dest, f * 2.02, { delay, dur: 0.022, attack: 0.002, peak: 0.1 * v, filterFreq: 2400 });
      return;
    }

    if (style === 'tickQuartz') {
      const key = alt ? 'tickQuartzB' : 'tickQuartzA';
      if (playSample(o, dest, key, { delay, peak: 0.44 * v })) return;
      void loadSample(key);
      microNoiseBurst(o, dest, alt ? 1150 : 1420, 2.6, delay, 0.009, 0.15 * v);
      modalPulse(o, dest, alt ? 420 : 510, { delay, dur: 0.022, attack: 0.0018, peak: 0.14 * v, filterFreq: 1450 });
      return;
    }

    // Default 'tick': Đồng hồ gỗ (real recorded wooden mechanical clock tick & tock)
    const key = alt ? 'tickWoodB' : 'tickWoodA';
    if (playSample(o, dest, key, { delay, peak: 0.56 * v })) return;
    void loadSample(key);
    microNoiseBurst(o, dest, alt ? 820 : 1020, 2.2, delay, 0.012, 0.16 * v);
    modalPulse(o, dest, alt ? 330 : 415, { delay, dur: 0.036, attack: 0.0022, peak: 0.22 * v, filterFreq: 1250 });
  }

  function playEventRecipe(o, dest, ev, pack, v) {
    // Crisp organic timer tick during Focus (replaces harsh 920Hz beep)
    if (ev === 'tickFocus') {
      tkAlt ^= 1;
      if (pack === 'wood') {
        if (!playSample(o, dest, 'uiWood', { peak: 0.44 * v, rate: tkAlt ? 0.94 : 1.04 })) {
          marimbaHit(o, dest, tkAlt ? 523.25 : 659.25, { dur: 0.045, peak: 0.36 * v, filterFreq: 1700 });
        }
      } else if (pack === 'zen') {
        playClockStyleTick(o, dest, 'tickLoft', tkAlt, 0.72 * v);
      } else {
        const key = tkAlt ? 'tickQuartzB' : 'tickQuartzA';
        if (!playSample(o, dest, key, { peak: 0.46 * v })) {
          playClockStyleTick(o, dest, 'tick', tkAlt, 0.68 * v);
        }
      }
      return;
    }

    if (ev === 'tickBreak') {
      tkAlt ^= 1;
      const cfg = currentCfg();
      const style = BREAK_TICK_IDS.has(cfg.ambientBreak) ? cfg.ambientBreak : 'tick';
      const phone = isPhoneDevice();
      const scale = phone ? breakTickVolScale(cfg.ambientBreakVol) * 2.6 : v * 1.4;
      playClockStyleTick(o, dest, style, tkAlt, scale);
      return;
    }

    // 1. Zen (Chuông ấm — singing bowl & soft warm acoustic bell)
    if (pack === 'zen') {
      switch (ev) {
        case 'taskCheck':
          bellChime(o, dest, 587.33, { delay: 0, dur: 0.16, peak: 0.11 * v, attack: 0.006, warm: true });
          bellChime(o, dest, 880, { delay: 0.024, dur: 0.46, peak: 0.25 * v, attack: 0.005, warm: true, mallet: true });
          return;
        case 'subtaskCheck':
          bellChime(o, dest, 783.99, { delay: 0, dur: 0.26, peak: 0.19 * v, attack: 0.005, warm: true, mallet: true });
          return;
        case 'uncheck':
          marimbaHit(o, dest, 392, { delay: 0, dur: 0.09, peak: 0.13 * v, filterFreq: 1400 });
          return;
        case 'habitCheck':
          bellChime(o, dest, 659.25, { delay: 0, dur: 0.16, peak: 0.11 * v, attack: 0.006, warm: true });
          bellChime(o, dest, 987.77, { delay: 0.024, dur: 0.48, peak: 0.26 * v, attack: 0.005, warm: true, mallet: true });
          return;
        case 'habitAllDone':
          [392, 493.88, 587.33, 783.99].forEach((f, i) => bellChime(o, dest, f, { delay: i * 0.075, dur: 0.42, peak: 0.19 * v, warm: true }));
          return;
        case 'habitRankUp':
          [293.66, 440, 587.33, 880].forEach((f, i) => bellChime(o, dest, f, { delay: i * 0.09, dur: 0.62, peak: 0.2 * v, warm: true }));
          return;
        case 'pomoStart':
          bellChime(o, dest, 392, { delay: 0, dur: 0.2, peak: 0.17 * v, warm: true });
          bellChime(o, dest, 523.25, { delay: 0.07, dur: 0.3, peak: 0.19 * v, warm: true });
          return;
        case 'pomoPause':
          bellChime(o, dest, 523.25, { delay: 0, dur: 0.16, peak: 0.15 * v, warm: true });
          bellChime(o, dest, 392, { delay: 0.065, dur: 0.24, peak: 0.15 * v, warm: true });
          return;
        case 'pomoReset':
          marimbaHit(o, dest, 329.63, { delay: 0, dur: 0.12, peak: 0.15 * v, filterFreq: 1500 });
          return;
        case 'uiAdd':
          bellChime(o, dest, 659.25, { delay: 0, dur: 0.11, peak: 0.12 * v, warm: true });
          return;
        case 'uiSchedule':
          bellChime(o, dest, 587.33, { delay: 0, dur: 0.14, peak: 0.14 * v, warm: true });
          return;
        case 'uiDelete':
          marimbaHit(o, dest, 246.94, { delay: 0, dur: 0.1, peak: 0.14 * v, filterFreq: 1100 });
          return;
        case 'uiWarn':
          marimbaHit(o, dest, 392, { delay: 0, dur: 0.09, peak: 0.15 * v, filterFreq: 1500 });
          marimbaHit(o, dest, 329.63, { delay: 0.09, dur: 0.12, peak: 0.14 * v, filterFreq: 1400 });
          return;
      }
    }

    // 2. Wood (Gõ gỗ — real acoustic wood tap layered with rosewood marimba)
    if (pack === 'wood') {
      const tap = (rate, amp = 0.24, dly = 0) => playSample(o, dest, 'uiWood', { delay: dly, peak: amp * v, rate });
      switch (ev) {
        case 'taskCheck':
          tap(0.95, 0.22, 0);
          marimbaHit(o, dest, 587.33, { delay: 0, dur: 0.09, peak: 0.15 * v, filterFreq: 1850 });
          tap(1.12, 0.26, 0.025);
          marimbaHit(o, dest, 880, { delay: 0.025, dur: 0.2, peak: 0.25 * v, filterFreq: 2150 });
          return;
        case 'subtaskCheck':
          tap(1.06, 0.24, 0);
          marimbaHit(o, dest, 783.99, { delay: 0, dur: 0.12, peak: 0.2 * v, filterFreq: 2000 });
          return;
        case 'uncheck':
          tap(0.84, 0.2, 0);
          marimbaHit(o, dest, 440, { delay: 0, dur: 0.075, peak: 0.14 * v, filterFreq: 1450 });
          return;
        case 'habitCheck':
          tap(1.0, 0.22, 0);
          marimbaHit(o, dest, 698.46, { delay: 0, dur: 0.085, peak: 0.14 * v, filterFreq: 1900 });
          tap(1.18, 0.26, 0.025);
          marimbaHit(o, dest, 1046.5, { delay: 0.025, dur: 0.22, peak: 0.26 * v, filterFreq: 2250 });
          return;
        case 'habitAllDone':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => marimbaHit(o, dest, f, { delay: i * 0.06, dur: 0.22, peak: 0.22 * v, filterFreq: 2200 }));
          return;
        case 'habitRankUp':
          [440, 587.33, 659.25, 880, 1046.5].forEach((f, i) => marimbaHit(o, dest, f, { delay: i * 0.07, dur: 0.28, peak: 0.24 * v, filterFreq: 2300 }));
          return;
        case 'pomoStart':
          tap(0.96, 0.2, 0);
          marimbaHit(o, dest, 523.25, { delay: 0, dur: 0.1, peak: 0.2 * v });
          marimbaHit(o, dest, 783.99, { delay: 0.065, dur: 0.16, peak: 0.22 * v });
          return;
        case 'pomoPause':
          marimbaHit(o, dest, 783.99, { delay: 0, dur: 0.1, peak: 0.18 * v });
          marimbaHit(o, dest, 523.25, { delay: 0.065, dur: 0.14, peak: 0.17 * v });
          return;
        case 'pomoReset':
          tap(0.86, 0.22, 0);
          marimbaHit(o, dest, 440, { delay: 0, dur: 0.09, peak: 0.16 * v });
          return;
        case 'uiAdd':
          if (!tap(1.05, 0.3, 0)) marimbaHit(o, dest, 698.46, { delay: 0, dur: 0.06, peak: 0.15 * v });
          return;
        case 'uiSchedule':
          tap(0.98, 0.22, 0);
          marimbaHit(o, dest, 659.25, { delay: 0, dur: 0.08, peak: 0.17 * v });
          return;
        case 'uiDelete':
          tap(0.74, 0.24, 0);
          marimbaHit(o, dest, 261.63, { delay: 0, dur: 0.08, peak: 0.16 * v, filterFreq: 1150 });
          return;
        case 'uiWarn':
          marimbaHit(o, dest, 440, { delay: 0, dur: 0.08, peak: 0.16 * v });
          marimbaHit(o, dest, 349.23, { delay: 0.08, dur: 0.1, peak: 0.16 * v });
          return;
      }
    }

    // 3. Arcade (Vui tai — bouncy kalimba & clean organic bubble pop, zero triangle buzz)
    if (pack === 'arcade') {
      switch (ev) {
        case 'taskCheck':
          kalimbaPluck(o, dest, 587.33, { delay: 0, dur: 0.12, peak: 0.16 * v, popScale: 0.5 });
          kalimbaPluck(o, dest, 880, { delay: 0.032, dur: 0.28, peak: 0.24 * v });
          bellChime(o, dest, 880, { delay: 0.032, dur: 0.32, peak: 0.14 * v, warm: true });
          return;
        case 'subtaskCheck':
          kalimbaPluck(o, dest, 783.99, { delay: 0, dur: 0.17, peak: 0.21 * v, popScale: 0.55 });
          return;
        case 'uncheck':
          kalimbaPluck(o, dest, 440, { delay: 0, dur: 0.09, peak: 0.15 * v, popScale: 0.45 });
          return;
        case 'habitCheck':
          kalimbaPluck(o, dest, 659.25, { delay: 0, dur: 0.12, peak: 0.16 * v, popScale: 0.5 });
          kalimbaPluck(o, dest, 987.77, { delay: 0.032, dur: 0.32, peak: 0.24 * v });
          bellChime(o, dest, 987.77, { delay: 0.032, dur: 0.35, peak: 0.14 * v, warm: true });
          return;
        case 'habitAllDone':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => kalimbaPluck(o, dest, f, { delay: i * 0.06, dur: 0.26, peak: 0.2 * v, popScale: i === 0 ? 0.4 : 0 }));
          return;
        case 'habitRankUp':
          [440, 587.33, 783.99, 987.77, 1174.66].forEach((f, i) => kalimbaPluck(o, dest, f, { delay: i * 0.065, dur: 0.3, peak: 0.2 * v }));
          return;
        case 'pomoStart':
          kalimbaPluck(o, dest, 523.25, { delay: 0, dur: 0.12, peak: 0.18 * v, popScale: 0.45 });
          kalimbaPluck(o, dest, 783.99, { delay: 0.065, dur: 0.22, peak: 0.2 * v });
          return;
        case 'pomoPause':
          kalimbaPluck(o, dest, 783.99, { delay: 0, dur: 0.12, peak: 0.17 * v });
          kalimbaPluck(o, dest, 523.25, { delay: 0.065, dur: 0.18, peak: 0.16 * v });
          return;
        case 'pomoReset':
          kalimbaPluck(o, dest, 392, { delay: 0, dur: 0.11, peak: 0.15 * v });
          return;
        case 'uiAdd':
          if (!playSample(o, dest, 'uiPop', { peak: 0.24 * v, rate: 1.06 })) {
            kalimbaPluck(o, dest, 698.46, { delay: 0, dur: 0.08, peak: 0.14 * v });
          }
          return;
        case 'uiSchedule':
          kalimbaPluck(o, dest, 659.25, { delay: 0, dur: 0.1, peak: 0.15 * v, popScale: 0.35 });
          return;
        case 'uiDelete':
          playSample(o, dest, 'uiPop', { peak: 0.2 * v, rate: 0.78 });
          kalimbaPluck(o, dest, 261.63, { delay: 0, dur: 0.09, peak: 0.15 * v });
          return;
        case 'uiWarn':
          kalimbaPluck(o, dest, 392, { delay: 0, dur: 0.085, peak: 0.16 * v });
          kalimbaPluck(o, dest, 311.13, { delay: 0.085, dur: 0.12, peak: 0.15 * v });
          return;
      }
    }

    // 4. Default: 'crisp' (Trong trẻo chuẩn studio)
    switch (ev) {
      case 'taskCheck':
        bellChime(o, dest, 659.25, { delay: 0, dur: 0.13, peak: 0.12 * v, attack: 0.004, warm: true });
        bellChime(o, dest, 987.77, { delay: 0.024, dur: 0.4, peak: 0.25 * v, attack: 0.0035, mallet: true, filterFreq: 3200 });
        return;
      case 'subtaskCheck':
        bellChime(o, dest, 880, { delay: 0, dur: 0.22, peak: 0.2 * v, attack: 0.0035, mallet: true, filterFreq: 3000 });
        return;
      case 'uncheck':
        marimbaHit(o, dest, 493.88, { delay: 0, dur: 0.065, peak: 0.13 * v, filterFreq: 1650 });
        marimbaHit(o, dest, 392, { delay: 0.024, dur: 0.09, peak: 0.11 * v, filterFreq: 1450 });
        return;
      case 'habitCheck':
        bellChime(o, dest, 783.99, { delay: 0, dur: 0.14, peak: 0.12 * v, attack: 0.004, warm: true });
        bellChime(o, dest, 1174.66, { delay: 0.024, dur: 0.42, peak: 0.24 * v, attack: 0.0035, mallet: true, filterFreq: 3300 });
        return;
      case 'habitAllDone':
        [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((f, i) => {
          bellChime(o, dest, f, { delay: i * 0.055, dur: i === 4 ? 0.52 : 0.28, peak: (i === 4 ? 0.23 : 0.17) * v, mallet: i === 0 || i === 4, filterFreq: 3200 });
        });
        return;
      case 'habitRankUp':
        [392, 587.33, 783.99, 987.77, 1174.66].forEach((f, i) => {
          bellChime(o, dest, f, { delay: i * 0.07, dur: i === 4 ? 0.65 : 0.34, peak: (i === 4 ? 0.24 : 0.18) * v, mallet: i === 0 || i === 4, filterFreq: 3200 });
        });
        return;
      case 'pomoStart':
        bellChime(o, dest, 523.25, { delay: 0, dur: 0.16, peak: 0.15 * v, warm: true });
        bellChime(o, dest, 783.99, { delay: 0.055, dur: 0.26, peak: 0.2 * v, mallet: true, filterFreq: 3000 });
        return;
      case 'pomoPause':
        bellChime(o, dest, 659.25, { delay: 0, dur: 0.14, peak: 0.14 * v, warm: true });
        bellChime(o, dest, 493.88, { delay: 0.055, dur: 0.22, peak: 0.15 * v, warm: true });
        return;
      case 'pomoReset':
        marimbaHit(o, dest, 440, { delay: 0, dur: 0.09, peak: 0.14 * v, filterFreq: 1650 });
        return;
      case 'uiAdd':
        bellChime(o, dest, 783.99, { delay: 0, dur: 0.1, peak: 0.13 * v, warm: true, mallet: true });
        return;
      case 'uiSchedule':
        bellChime(o, dest, 659.25, { delay: 0, dur: 0.12, peak: 0.13 * v, warm: true });
        bellChime(o, dest, 880, { delay: 0.02, dur: 0.18, peak: 0.15 * v, warm: true });
        return;
      case 'uiDelete':
        marimbaHit(o, dest, 261.63, { delay: 0, dur: 0.085, peak: 0.14 * v, filterFreq: 1200 });
        return;
      case 'uiWarn':
        marimbaHit(o, dest, 440, { delay: 0, dur: 0.085, peak: 0.15 * v, filterFreq: 1700 });
        marimbaHit(o, dest, 349.23, { delay: 0.085, dur: 0.12, peak: 0.15 * v, filterFreq: 1500 });
        return;
    }
  }

  function stopRingtone(immediate = false) {
    if (!activeRing) return;
    const st = activeRing;
    activeRing = null;
    if (st.timer) {
      clearTimeout(st.timer);
      st.timer = 0;
    }
    try {
      const now = ctx ? ctx.currentTime : 0;
      if (st.fb?.gain && ctx) {
        st.fb.gain.cancelScheduledValues(now);
        st.fb.gain.setValueAtTime(0, now);
      }
      [st.out, st.wet].forEach(node => {
        if (node?.gain && ctx) {
          node.gain.cancelScheduledValues(now);
          node.gain.setValueAtTime(node.gain.value, now);
          node.gain.linearRampToValueAtTime(0.0001, now + (immediate ? 0.018 : 0.08));
        }
      });
    } catch (_) {}
    const cleanup = () => {
      st.oscs.forEach(s => {
        try { s.stop(); } catch (_) {}
        try { s.disconnect(); } catch (_) {}
      });
      try { st.dl?.disconnect(); } catch (_) {}
      try { st.fb?.disconnect(); } catch (_) {}
      try { st.wet?.disconnect(); } catch (_) {}
      try { st.out?.disconnect(); } catch (_) {}
    };
    const fadeMs = immediate ? 25 : 95;
    if (ctx && typeof setTimeout === 'function') {
      setTimeout(cleanup, fadeMs);
    } else {
      cleanup();
    }
  }

  function playRingtoneSeq(o, ringId, isBreakDone, volPct) {
    stopRingtone(true);
    const out = o.createGain();
    const v = clampPct(volPct, 60) / 100;
    out.gain.value = 0.55 * v;
    const dl = o.createDelay();
    const fb = o.createGain();
    const wet = o.createGain();
    dl.delayTime.value = ringId === 'zen' ? 0.28 : 0.2;
    fb.gain.value = ringId === 'beep' ? 0.08 : 0.22;
    wet.gain.value = ringId === 'beep' ? 0.1 : 0.24;
    out.connect(masterBus || o.destination);
    out.connect(dl);
    dl.connect(fb);
    fb.connect(dl);
    dl.connect(wet);
    wet.connect(masterBus || o.destination);

    const oscs = [];
    const regOsc = s => { oscs.push(s); return s; };
    const ringHandle = { out, wet, dl, fb, oscs, timer: 0 };
    activeRing = ringHandle;

    if (ringId === 'zen') {
      const freqs = isBreakDone ? [392, 523.25] : [440, 329.63];
      freqs.forEach((f, idx) => {
        const t0 = o.currentTime + idx * 0.42;
        [[1, 1], [2.76, 0.24], [5.4, 0.06]].forEach(([m, a]) => {
          const s = regOsc(o.createOscillator()), g = o.createGain();
          s.type = 'sine';
          s.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.42 * a, t0 + 0.025);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.1);
          s.connect(g); g.connect(out);
          s.start(t0); s.stop(t0 + 2.2);
        });
      });
    } else if (ringId === 'marimba') {
      const seq = isBreakDone
        ? [[523.25, 0], [659.25, 0.11], [783.99, 0.22], [1046.5, 0.34]]
        : [[783.99, 0], [659.25, 0.13], [587.33, 0.26], [523.25, 0.4]];
      seq.forEach(([f, dly]) => {
        const tap = playSample(o, out, 'uiWood', { delay: dly, peak: 0.22, rate: Math.min(1.2, f / 650) });
        if (tap) regOsc(tap);
        marimbaHit(o, out, f, { delay: dly, dur: 0.3, peak: 0.5, filterFreq: 2300 });
      });
      // Register clean carrier oscillator handle so stopRingtone always cleanly stops
      const guard = regOsc(o.createOscillator()), gg = o.createGain();
      guard.type = 'sine'; guard.frequency.value = 1; gg.gain.value = 0;
      guard.connect(gg); gg.connect(out);
      guard.start(o.currentTime); guard.stop(o.currentTime + 0.6);
    } else if (ringId === 'crystal') {
      const crys = playSample(o, out, 'ringCrystal', { delay: 0, peak: 0.46, dur: 2.0 });
      if (crys) regOsc(crys);
      const seq = isBreakDone
        ? [[659.25, 0, 1.0], [783.99, 0.15, 1.0], [987.77, 0.3, 1.1], [1318.51, 0.46, 1.6]]
        : [[1046.5, 0, 1.1], [783.99, 0.2, 1.1], [659.25, 0.4, 1.6]];
      seq.forEach(([f, t, d]) => {
        const t0 = o.currentTime + t;
        [[1, 0.78, 1], [2, 0.22, 0.4], [3, 0.06, 0.22]].forEach(([m, a, dr]) => {
          if (f * m > 3800) return;
          const s = regOsc(o.createOscillator()), g = o.createGain();
          s.type = 'sine'; s.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.34 * a * eqGain(f), t0 + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + d * dr);
          s.connect(g); g.connect(out);
          s.start(t0); s.stop(t0 + d * dr + 0.05);
        });
      });
    } else if (ringId === 'beep') {
      const seq = isBreakDone
        ? [[698.46, 0, 0.11], [698.46, 0.15, 0.11], [987.77, 0.34, 0.19]]
        : [[698.46, 0, 0.12], [698.46, 0.17, 0.12], [523.25, 0.38, 0.22]];
      seq.forEach(([f, dly, dur]) => {
        const t0 = o.currentTime + dly;
        const s = regOsc(o.createOscillator()), g = o.createGain(), flt = o.createBiquadFilter();
        s.type = 'sine'; s.frequency.setValueAtTime(f, t0);
        flt.type = 'lowpass'; flt.frequency.setValueAtTime(2600, t0); flt.Q.setValueAtTime(0.707, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.5 * eqGain(f), t0 + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        s.connect(flt); flt.connect(g); g.connect(out);
        s.start(t0); s.stop(t0 + dur + 0.04);
      });
    } else {
      // Default: 'classic' — real brass bell resonance + warm resolving arpeggio
      const bell = playSample(o, out, 'ringBell', { delay: 0, peak: 0.44, dur: 2.0 });
      if (bell) regOsc(bell);
      const seq = isBreakDone
        ? [[523.25, 0, 1.1], [659.25, 0.17, 1.1], [783.99, 0.34, 1.2], [1046.5, 0.54, 1.9]]
        : [[783.99, 0, 1.4], [659.25, 0.24, 1.4], [523.25, 0.48, 2.1]];
      seq.forEach(([f, t, d]) => {
        const t0 = o.currentTime + t;
        [[1, 0.9], [2, 0.22], [3, 0.06]].forEach(([m, a]) => {
          const s = regOsc(o.createOscillator()), g = o.createGain();
          s.type = 'sine'; s.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.45 * a, t0 + 0.014);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
          s.connect(g); g.connect(out);
          s.start(t0); s.stop(t0 + d + 0.05);
        });
      });
    }

    ringHandle.timer = setTimeout(() => {
      if (activeRing === ringHandle) activeRing = null;
    }, 3600);
  }

  function play(ev, opts = {}) {
    const cfg = currentCfg();
    if (!opts.force && !canPlaySoundEvent(cfg, ev)) return false;
    if (cfg.muted && !opts.ignoreMute) return false;
    const nowMs = Date.now();
    const minGap = ev.startsWith('tick') ? 250 : 35;
    if (!opts.force && lastAt[ev] && nowMs - lastAt[ev] < minGap) return false;
    lastAt[ev] = nowMs;

    const o = ensureCtx();
    if (!o || !masterBus) return false;
    const pack = SOUND_PACK_IDS.has(opts.pack) ? opts.pack : cfg.soundPack;
    const isBreakTickEv = ev === 'tickBreak';
    const rawVol = isBreakTickEv ? (opts.vol ?? cfg.ambientBreakVol) : (opts.vol ?? cfg.vol);
    const defVol = isBreakTickEv ? SOUND_CFG_DEF.ambientBreakVol : SOUND_CFG_DEF.vol;
    const v = clampPct(rawVol, defVol) / 100;
    if (v <= 0) return false;
    try {
      playEventRecipe(o, sfxBus || masterBus, ev, pack, v);
      return true;
    } catch (_) {
      return false;
    }
  }

  function playRingtone(mode = 'f', opts = {}) {
    const cfg = currentCfg();
    const isBreakDone = mode === 'b';
    const evKey = isBreakDone ? 'ringBreak' : 'ringFocus';
    if (!opts.force && !canPlaySoundEvent(cfg, evKey)) return false;
    if (cfg.muted && !opts.ignoreMute) return false;
    const nowMs = Date.now();
    if (!opts.force && nowMs - lastRingAt < 500) return false;
    lastRingAt = nowMs;
    const o = ensureCtx();
    if (!o) return false;
    const fallbackRing = isBreakDone ? cfg.ringBreak : cfg.ringFocus;
    const ringId = POMO_RINGTONE_IDS.has(opts.ringtone) ? opts.ringtone : fallbackRing;
    try {
      playRingtoneSeq(o, ringId, isBreakDone, opts.vol ?? cfg.vol);
      return true;
    } catch (_) {
      return false;
    }
  }

  function previewPack(packId) {
    return play('taskCheck', { force: true, ignoreMute: true, pack: packId });
  }

  function previewRingtone(ringId, mode = 'f') {
    return playRingtone(mode, { force: true, ignoreMute: true, ringtone: ringId });
  }

  // Smooth finite gain transition safe across rapid switches & Chromium/WebView
  function smoothGain(o, param, target, dur = 0.08) {
    if (!o || !param) return;
    const now = o.currentTime;
    const safeTarget = Number.isFinite(target) ? Math.max(0.0001, target) : 0.0001;
    try {
      if (typeof param.cancelAndHoldAtTime === 'function') {
        param.cancelAndHoldAtTime(now);
      } else {
        param.cancelScheduledValues(now);
        const cur = Number.isFinite(param.value) ? Math.max(0.0001, param.value) : 0.0001;
        param.setValueAtTime(cur, now);
      }
      param.linearRampToValueAtTime(safeTarget, now + Math.max(0.015, dur));
    } catch (_) {
      try { param.setValueAtTime(safeTarget, now); } catch (__) {}
    }
  }

  // Soft warm Brownian noise fallback (cached per context, finite & clamped so filters never NaN)
  function createWarmBrownFallback(o, secs = 10) {
    if (warmBrownBuf && warmBrownBuf.sampleRate === (o.sampleRate || 44100)) return warmBrownBuf;
    const sr = o.sampleRate || 44100;
    const len = Math.max(1024, Math.floor(sr * secs));
    const buf = o.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.045 * w) * 0.992;
      const v = last * 1.65;
      data[i] = Number.isFinite(v) ? Math.max(-0.98, Math.min(0.98, v)) : 0;
    }
    const fade = Math.min(Math.floor(sr * 0.4), Math.floor(len / 6));
    for (let i = 0; i < fade; i++) {
      const t = fade > 0 ? i / fade : 0;
      const v = data[i] * Math.sin(0.5 * Math.PI * t) + data[len - fade + i] * Math.cos(0.5 * Math.PI * t);
      data[i] = Number.isFinite(v) ? Math.max(-0.98, Math.min(0.98, v)) : 0;
    }
    warmBrownBuf = buf;
    return buf;
  }

  function ambGainMult(mode) {
    if (BREAK_TICK_IDS.has(mode)) return isPhoneDevice() ? 1.95 : 0.72;
    if (mode === 'brown') return 0.85;
    if (mode === 'green' || mode === 'alpha' || mode === 'beta' || mode === 'gamma') return 0.72;
    if (mode === 'pink') return 0.66;
    if (mode === 'white') return 0.5;
    return 0.58;
  }

  function stopAmbientPreview(immediate = false) {
    if (ambPreviewTimer) {
      clearTimeout(ambPreviewTimer);
      ambPreviewTimer = 0;
    }
    if (!ambPreviewState) return;
    const st = ambPreviewState;
    ambPreviewState = null;
    st.stopped = true;
    try {
      const o = ctx;
      if (o && st.master) {
        smoothGain(o, st.master.gain, 0.0001, immediate ? 0.025 : 0.22);
      }
      setTimeout(() => {
        st.srcs?.forEach(s => { try { s.stop(); } catch (_) {} });
        st.nodes?.forEach(n => { try { n.disconnect(); } catch (_) {} });
      }, immediate ? 55 : 280);
    } catch (_) {}
  }

  function stopAmbient(immediate = false) {
    stopAmbientPreview(true);
    if (ambTickTimer) {
      clearInterval(ambTickTimer);
      ambTickTimer = 0;
    }
    if (!ambState) return;
    const st = ambState;
    ambState = null;
    st.stopped = true;
    try {
      const o = ctx;
      if (o && st.master) {
        smoothGain(o, st.master.gain, 0.0001, immediate ? 0.025 : 0.24);
      }
      setTimeout(() => {
        st.srcs?.forEach(s => { try { s.stop(); } catch (_) {} });
        st.nodes?.forEach(n => { try { n.disconnect(); } catch (_) {} });
      }, immediate ? 55 : 300);
    } catch (_) {}
  }

  function attachSampleLoop(o, st, mode, isPreview = false) {
    const buf = sampleCache[mode];
    const active = isPreview ? ambPreviewState : ambState;
    if (!buf || !active || active.id !== st.id || st.stopped || typeof o.createBufferSource !== 'function') return;
    try {
      if (o.state === 'suspended' && typeof o.resume === 'function') {
        const p = o.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      const sampleSrc = o.createBufferSource();
      sampleSrc.buffer = buf;
      sampleSrc.loop = true;
      const sampleGain = o.createGain();
      const now = o.currentTime;
      sampleGain.gain.setValueAtTime(0.0001, now);
      sampleGain.gain.linearRampToValueAtTime(1.0, now + 0.3);
      sampleSrc.connect(sampleGain);
      sampleGain.connect(st.master);
      sampleSrc.start();
      st.srcs.push(sampleSrc);
      st.nodes.push(sampleSrc, sampleGain);

      // Smoothly fade down temporary warm brown bed if one was started
      if (st.bedGain) {
        smoothGain(o, st.bedGain.gain, 0.0001, 0.28);
      }
    } catch (_) {}
  }

  function previewAmbient(mode, ambVol) {
    const cfg = currentCfg();
    const idMode = AMBIENT_MODE_IDS.has(mode) ? mode : cfg.ambient;
    if (!idMode || idMode === 'off') {
      stopAmbientPreview(false);
      return false;
    }
    const o = ensureCtx();
    if (!o || !masterBus) return false;
    stopAmbientPreview(true);
    const id = ++ambSeq;
    const volPct = clampPct(ambVol ?? cfg.ambientVol, SOUND_CFG_DEF.ambientVol);
    if (volPct <= 0) return false;
    const master = o.createGain();
    const targetGain = (volPct / 100) * ambGainMult(idMode);
    const now = o.currentTime;
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(Math.max(0.001, targetGain), now + 0.22);
    master.connect(masterBus);
    const st = { id, mode: idMode, srcs: [], bedGain: null, master, nodes: [master], stopped: false };
    ambPreviewState = st;
    if (sampleCache[idMode]) {
      attachSampleLoop(o, st, idMode, true);
    } else {
      void loadSample(idMode, () => attachSampleLoop(o, st, idMode, true));
    }
    ambPreviewTimer = setTimeout(() => {
      if (ambPreviewState && ambPreviewState.id === id) stopAmbientPreview(false);
    }, 2800);
    return true;
  }

  function startAmbient(mode, ambVol) {
    const o = ensureCtx();
    if (!o || !masterBus) return false;
    stopAmbient(true);

    const id = ++ambSeq;
    const master = o.createGain();
    const isTick = BREAK_TICK_IDS.has(mode);
    const targetGain = isTick
      ? breakTickTargetGain(ambVol, mode)
      : (clampPct(ambVol, 35) / 100) * ambGainMult(mode);
    const now = o.currentTime;
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(Math.max(0.001, targetGain), now + (isTick ? 0.14 : 0.32));
    master.connect(masterBus);

    const nodes = [master];
    const srcs = [];
    const st = { id, mode, srcs, bedGain: null, master, nodes, stopped: false };
    ambState = st;

    if (isTick) {
      // Pure dry rhythmic ticks — ZERO artificial room noise air hiss and ZERO compressor overdrive
      const tickBus = o.createGain();
      tickBus.gain.value = 1.25;
      connectTickPresence(o, tickBus, master, nodes);
      nodes.push(tickBus);
      const tickScale = isPhoneDevice() ? 1.35 : 1.0;

      // Warm up decoded buffers for selected tick style immediately
      if (mode === 'tick') { void loadSample('tickWoodA'); void loadSample('tickWoodB'); }
      else if (mode === 'tickQuartz') { void loadSample('tickQuartzA'); void loadSample('tickQuartzB'); }

      ambTickAlt = 0;
      playClockStyleTick(o, tickBus, mode, ambTickAlt, tickScale, 0.08);
      ambTickTimer = setInterval(() => {
        if (!ambState || ambState.mode !== mode || !ctx || ctx.state !== 'running') return;
        ambTickAlt ^= 1;
        try {
          playClockStyleTick(ctx, tickBus, mode, ambTickAlt, tickScale, 0);
        } catch (_) {}
      }, 1000);
      return true;
    }

    // Real field-recorded / mastered ambient loops
    if (sampleCache[mode]) {
      attachSampleLoop(o, st, mode);
    } else {
      // Ultra-soft warm deep bed only while decoding (~50ms); never loud static hiss and never NaN!
      if (typeof o.createBufferSource === 'function') {
        const bed = o.createBufferSource();
        bed.buffer = createWarmBrownFallback(o, 10);
        bed.loop = true;
        const lp = o.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = mode === 'brown' ? 1450 : mode === 'white' ? 4200 : mode === 'pink' ? 3200 : (mode === 'gamma' || mode === 'alpha' || mode === 'beta' || mode === 'green') ? 1600 : 380;
        lp.Q.value = 0.707;
        const bedGain = o.createGain();
        bedGain.gain.value = (mode === 'brown' || mode === 'green' || mode === 'alpha' || mode === 'beta' || mode === 'gamma') ? 0.65 : mode === 'pink' ? 0.45 : mode === 'white' ? 0.35 : 0.16;
        bed.connect(lp);
        lp.connect(bedGain);
        bedGain.connect(master);
        bed.start();
        srcs.push(bed);
        nodes.push(bed, lp, bedGain);
        st.bedGain = bedGain;
      }
      void loadSample(mode, () => attachSampleLoop(o, st, mode));
    }
    return true;
  }

  function syncAmbient() {
    const cfg = currentCfg();
    const pomoRun = typeof P !== 'undefined' && !!P?.run;
    const pomoMode = typeof P !== 'undefined' && P?.mode ? P.mode : 'f';
    const nextMode = resolveAmbientMode(cfg, pomoRun, pomoMode);
    if (nextMode === 'off') {
      if (ambState) stopAmbient(false);
      return false;
    }
    stopAmbientPreview(true);
    const isTick = BREAK_TICK_IDS.has(nextMode);
    const activeVol = isTick ? cfg.ambientBreakVol : cfg.ambientVol;
    if (ambState && ambState.mode === nextMode) {
      if (ctx && ambState.master) {
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          const p = ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
        const target = isTick
          ? breakTickTargetGain(activeVol, nextMode)
          : (clampPct(activeVol, 35) / 100) * ambGainMult(nextMode);
        smoothGain(ctx, ambState.master.gain, Math.max(0.001, target), 0.09);
      }
      return true;
    }
    return startAmbient(nextMode, activeVol);
  }

  function updatePreviewVolume(volPct) {
    if (!ambPreviewState || !ctx || !ambPreviewState.master) return;
    const target = (clampPct(volPct, 35) / 100) * ambGainMult(ambPreviewState.mode);
    smoothGain(ctx, ambPreviewState.master.gain, Math.max(0.001, target), 0.08);
  }

  function toggleMute() {
    if (typeof S === 'undefined' || !S?.cfg) return false;
    S.cfg = normSoundCfg(S.cfg);
    S.cfg.muted = !S.cfg.muted;
    if (typeof save === 'function') save(1);
    syncAmbient();
    if (!S.cfg.muted) play('uiAdd', { force: true });
    else stopRingtone(true);
    return S.cfg.muted;
  }

  function previewBreakTick(styleId) {
    const o = ensureCtx();
    if (!o || !masterBus) return false;
    const cfg = currentCfg();
    const style = BREAK_TICK_IDS.has(styleId)
      ? styleId
      : (BREAK_TICK_IDS.has(cfg.ambientBreak) ? cfg.ambientBreak : 'tick');
    const pct = clampPct(cfg.ambientBreakVol, SOUND_CFG_DEF.ambientBreakVol);
    const phone = isPhoneDevice();
    const v = phone ? Math.max(1.2, breakTickVolScale(pct) * 2.5) : Math.max(0.32, (pct / 100) * 1.35);
    let dest = sfxBus || masterBus;
    const tempNodes = [];
    if (phone && typeof o.createGain === 'function') {
      const pBus = o.createGain();
      pBus.gain.value = 1.15;
      tempNodes.push(pBus);
      connectTickPresence(o, pBus, masterBus, tempNodes);
      dest = pBus;
    }
    playClockStyleTick(o, dest, style, 0, v, 0);
    playClockStyleTick(o, dest, style, 1, v, 0.5);
    if (tempNodes.length) {
      setTimeout(() => {
        tempNodes.forEach(n => { try { n.disconnect(); } catch (_) {} });
      }, 1400);
    }
    return true;
  }

  return {
    PACKS: SOUND_PACKS,
    RINGTONES: POMO_RINGTONES,
    AMBIENTS: AMBIENT_MODES,
    AMBIENTS_BREAK: AMBIENT_BREAK_MODES,
    DEF: SOUND_CFG_DEF,
    normSoundCfg,
    canPlaySoundEvent,
    resolveAmbientMode,
    shouldAmbientPlay,
    unlock,
    play,
    playRingtone,
    stopRingtone,
    previewPack,
    previewRingtone,
    previewBreakTick,
    previewAmbient,
    stopAmbientPreview,
    updatePreviewVolume,
    syncAmbient,
    stopAmbient,
    toggleMute,
    isMuted: () => !!currentCfg().muted,
    isAmbientActive: () => !!ambState,
    getConfig: currentCfg
  };
})();

if (typeof window !== 'undefined') {
  window.FocusSound = FocusSound;
  // Unlock Web Audio silently on first pointer/keyboard interaction
  const _unlockOnce = () => {
    FocusSound.unlock();
    window.removeEventListener('pointerdown', _unlockOnce, true);
    window.removeEventListener('keydown', _unlockOnce, true);
  };
  window.addEventListener('pointerdown', _unlockOnce, true);
  window.addEventListener('keydown', _unlockOnce, true);
}
