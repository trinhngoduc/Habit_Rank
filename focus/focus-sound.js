'use strict';
/* focus-sound.js — Bộ tổng hợp âm thanh Web Audio thống nhất cho toàn ứng dụng (nhiệm vụ, việc con, 12 tuần, thói quen, Pomodoro, âm nền tập trung).
   Không phụ thuộc tệp âm thanh ngoài: hoạt động offline, PWA và Android WebView. */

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
  { id: 'off', name: 'Tắt', desc: 'Không phát tiếng nền' },
  { id: 'rain', name: 'Mưa rơi', desc: 'Tiếng mưa đều dịu nhẹ' },
  { id: 'brown', name: 'Brown Noise', desc: 'Ồn nâu trầm che tạp âm' },
  { id: 'wind', name: 'Gió nhẹ', desc: 'Không gian sâu êm ái' }
];

var AMBIENT_BREAK_MODES = [
  { id: 'tick', name: 'Đồng hồ gỗ' },
  { id: 'tickPendulum', name: 'Quả lắc cổ' },
  { id: 'tickQuartz', name: 'Kim giây êm' },
  { id: 'tickLoft', name: 'Gõ trúc dịu' },
  { id: 'tickDrop', name: 'Giọt nước êm' },
  { id: 'off', name: 'Tắt khi nghỉ' }
];
var BREAK_TICK_IDS = new Set(['tick', 'tickPendulum', 'tickQuartz', 'tickLoft', 'tickDrop']);

var SOUND_CFG_DEF = {
  minrec: 5,
  recp: true,
  ab: false,
  af: false,
  afloat: false,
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
  ambientAuto: false,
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
  src.ambientAuto = src.ambientAuto === true;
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
  return src;
}

function canPlaySoundEvent(cfg, ev) {
  if (!cfg || cfg.muted) return false;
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
    case 'tickBreak':
      return !!cfg.tkb;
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
  if (!cfg || cfg.muted) return 'off';
  if (clampPct(cfg.ambientVol, SOUND_CFG_DEF.ambientVol) <= 0) return 'off';
  if (pomoRun && pomoMode === 'b') {
    const brk = cfg.ambientBreak || SOUND_CFG_DEF.ambientBreak;
    if (BREAK_TICK_IDS.has(brk)) return brk;
    return 'off';
  }
  if (cfg.ambientAuto && !pomoRun) return 'off';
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
  let ctx = null;
  let masterBus = null;
  let sfxBus = null;
  let clickNoiseBuf = null;
  let tkAlt = 0;
  let lastRingAt = 0;
  let activeRing = null;
  const lastAt = Object.create(null);

  // Ambient engine state
  let ambState = null; // { mode, src, lfo, master, nodes }
  let rainDropTimer = 0;
  let ambTickTimer = 0;
  let ambTickAlt = 0;

  function ensureCtx() {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!ctx) {
        ctx = new AC();
        // Transparent studio safety limiter (preserves natural transient dynamics)
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -4;
        comp.knee.value = 12;
        comp.ratio.value = 4;
        comp.attack.value = 0.005;
        comp.release.value = 0.16;
        comp.connect(ctx.destination);
        masterBus = comp;

        // Pre-master SFX bus with subtle feedback-free early reflections for natural room air
        const bus = ctx.createGain();
        bus.gain.value = 1;
        bus.connect(masterBus);
        if (typeof ctx.createDelay === 'function') {
          const roomIn = ctx.createGain();
          roomIn.gain.value = 0.16;
          const damp = ctx.createBiquadFilter();
          damp.type = 'lowpass';
          damp.frequency.value = 2400;
          damp.Q.value = 0.707;
          const d1 = ctx.createDelay(0.1);
          const d2 = ctx.createDelay(0.1);
          d1.delayTime.value = 0.014;
          d2.delayTime.value = 0.029;
          const g1 = ctx.createGain();
          const g2 = ctx.createGain();
          g1.gain.value = 0.65;
          g2.gain.value = 0.45;
          bus.connect(roomIn);
          roomIn.connect(damp);
          damp.connect(d1);
          damp.connect(d2);
          d1.connect(g1);
          d2.connect(g2);
          g1.connect(masterBus);
          g2.connect(masterBus);
        }
        sfxBus = bus;

        // Pre-compute smoothed 60ms impulse noise buffer for physical mallet contact
        if (typeof ctx.createBuffer === 'function') {
          const sr = ctx.sampleRate || 44100;
          const len = Math.max(256, Math.floor(sr * 0.06));
          const buf = ctx.createBuffer(1, len, sr);
          const ch = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            const env = Math.exp(-i / (sr * 0.008));
            ch[i] = (Math.random() * 2 - 1) * env;
          }
          clickNoiseBuf = buf;
        }
      }
      if (ctx.state === 'suspended') {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function unlock() {
    const o = ensureCtx();
    if (o) syncAmbient();
    return !!o;
  }

  function currentCfg() {
    const raw = typeof S !== 'undefined' && S?.cfg ? S.cfg : SOUND_CFG_DEF;
    return normSoundCfg(raw);
  }

  // Fletcher-Munson equal-loudness compensation for crisp 800-2400 Hz UI chimes
  function eqGain(freq) {
    return Math.min(1.05, Math.pow(820 / Math.max(420, freq), 0.36));
  }

  // Physical felt/acrylic mallet contact transient (replaces harsh pitch sweeps)
  function malletTap(o, dest, freq, delay = 0, peak = 0.04) {
    if (!clickNoiseBuf || typeof o.createBufferSource !== 'function' || peak <= 0.001) return;
    const t0 = o.currentTime + delay;
    const src = o.createBufferSource();
    src.buffer = clickNoiseBuf;
    const bp = o.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(Math.min(3400, Math.max(700, freq)), t0);
    bp.Q.setValueAtTime(1.4, t0);
    const g = o.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.018);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + 0.025);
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

  // Modal resonator bell/celesta voice: fast-damping upper partials + Butterworth warmth
  function bellChime(o, dest, freq, opts = {}) {
    const {
      delay = 0,
      dur = 0.38,
      peak = 0.26,
      attack = 0.004,
      warm = false,
      mallet = false,
      filterFreq = warm ? 2300 : 3600
    } = opts;
    const t0 = o.currentTime + delay;
    const compPeak = peak * eqGain(freq);

    const bus = o.createBiquadFilter();
    bus.type = 'lowpass';
    bus.frequency.setValueAtTime(filterFreq, t0);
    bus.Q.setValueAtTime(0.707, t0);
    bus.connect(dest);

    // Physics-accurate modal damping: upper partials decay much faster than fundamental
    const partials = warm
      ? [[1, 1, 1], [2, 0.2, 0.36]]
      : [[1, 1, 1], [2, 0.26, 0.38], [3, 0.055, 0.2]];

    partials.forEach(([mult, amp, decayRatio]) => {
      const f = freq * mult;
      if (f > 4400) return; // Stay below harsh 4.5-6 kHz ear-fatigue peak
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
      malletTap(o, dest, Math.min(2400, freq * 1.8), delay, compPeak * 0.16);
    }
  }

  // Physical rosewood marimba bar synthesis
  function marimbaHit(o, dest, freq, opts = {}) {
    const {
      delay = 0,
      dur = 0.14,
      peak = 0.26,
      filterFreq = 2000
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

    // Classic marimba 4th harmonic transient (decays in ~24ms)
    const ovFreq = freq * 3.98;
    if (ovFreq < 4600) {
      const ov = o.createOscillator();
      const og = o.createGain();
      ov.type = 'sine';
      ov.frequency.setValueAtTime(ovFreq, t0);
      og.gain.setValueAtTime(0.0001, t0);
      og.gain.linearRampToValueAtTime(Math.max(0.0005, compPeak * 0.24), t0 + 0.003);
      og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.028);
      ov.connect(og);
      og.connect(lp);
      ov.start(t0);
      ov.stop(t0 + 0.04);
    }

    malletTap(o, dest, Math.min(1200, freq * 1.15), delay, compPeak * 0.22);
  }

  // Smooth Rhodes/kalimba synth pluck for Arcade pack (zero harsh square buzz)
  function arcadePluck(o, dest, freq, opts = {}) {
    const {
      delay = 0,
      dur = 0.24,
      peak = 0.22,
      filterFreq = 2600
    } = opts;
    const t0 = o.currentTime + delay;
    const compPeak = peak * eqGain(freq);
    const flt = o.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(Math.min(4000, filterFreq * 1.4), t0);
    flt.frequency.exponentialRampToValueAtTime(Math.max(900, filterFreq * 0.65), t0 + dur * 0.75);
    flt.Q.setValueAtTime(0.707, t0);
    flt.connect(dest);

    const osc = o.createOscillator();
    const g = o.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0005, compPeak), t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(flt);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);

    malletTap(o, dest, Math.min(2600, freq * 1.6), delay, compPeak * 0.14);
  }

  function playNotes(o, dest, notes, vScale, defaults = {}) {
    notes.forEach(([f0, f1, delay, dur, peak, type]) => {
      tone(o, dest, {
        type: type || defaults.type || 'sine',
        f0,
        f1: f1 || f0,
        delay: delay || 0,
        dur: dur || defaults.dur || 0.16,
        attack: defaults.attack || 0.005,
        peak: (peak ?? 0.22) * vScale,
        filterFreq: defaults.filterFreq || 3200
      });
    });
  }

  // Short damped modal strike (steady frequency, realistic wood/metal decay without synth boop)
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

  // Crafted multi-style acoustic clock tick-tock synthesis
  function playClockStyleTick(o, dest, style, alt, volScale, delay = 0) {
    const v = Math.max(0.08, volScale);
    if (style === 'tickPendulum') {
      // Deep warm grandfather/mantel pendulum: gentle pallet pre-click + rich walnut cavity
      microNoiseBurst(o, dest, alt ? 620 : 760, 2.2, delay, 0.014, 0.13 * v);
      modalPulse(o, dest, alt ? 210 : 258, { delay: delay + 0.008, dur: 0.072, attack: 0.003, peak: 0.38 * v, filterFreq: 960, fEnd: alt ? 196 : 242 });
      modalPulse(o, dest, alt ? 540 : 680, { delay: delay + 0.008, dur: 0.03, attack: 0.002, peak: 0.2 * v, filterFreq: 1450 });
      return;
    }
    if (style === 'tickQuartz') {
      // Minimalist precision Japanese/Braun sweep clock: crisp, clear, zero boom
      microNoiseBurst(o, dest, alt ? 1240 : 1580, 2.8, delay, 0.011, 0.22 * v);
      modalPulse(o, dest, alt ? 1040 : 1320, { delay, dur: 0.02, attack: 0.0018, peak: 0.2 * v, filterFreq: 2300 });
      modalPulse(o, dest, alt ? 410 : 490, { delay, dur: 0.026, attack: 0.002, peak: 0.14 * v, filterFreq: 1350 });
      return;
    }
    if (style === 'tickLoft') {
      // Warm hollow bamboo / marimba woodblock tick: organic, round, clearly present
      const f = alt ? 523.25 : 659.25;
      microNoiseBurst(o, dest, alt ? 880 : 1080, 2.4, delay, 0.013, 0.14 * v);
      modalPulse(o, dest, f, { delay, dur: 0.056, attack: 0.0024, peak: 0.34 * v, filterFreq: 1750 });
      modalPulse(o, dest, f * 2.02, { delay, dur: 0.022, attack: 0.002, peak: 0.1 * v, filterFreq: 2400 });
      return;
    }
    if (style === 'tickDrop') {
      // Calm water-clock droplet: clear liquid bloom ascending gently without harsh clicks
      const f0 = alt ? 440 : 554.37;
      modalPulse(o, dest, f0, { delay, dur: 0.064, attack: 0.004, peak: 0.32 * v, filterFreq: 2050, fEnd: f0 * 1.18 });
      modalPulse(o, dest, f0 * 1.5, { delay: delay + 0.006, dur: 0.036, attack: 0.003, peak: 0.11 * v, filterFreq: 2250, fEnd: f0 * 1.65 });
      return;
    }
    // Default 'tick': Đồng hồ gỗ (authentic walnut mechanical desk clock with zero-latency primary strike + 11ms pallet bounce)
    microNoiseBurst(o, dest, alt ? 880 : 1140, 2.2, delay, 0.015, 0.2 * v);
    modalPulse(o, dest, alt ? 310 : 388, { delay, dur: 0.052, attack: 0.0022, peak: 0.32 * v, filterFreq: 1320, fEnd: alt ? 292 : 365 });
    modalPulse(o, dest, alt ? 760 : 980, { delay, dur: 0.026, attack: 0.0018, peak: 0.21 * v, filterFreq: 1900 });
    microNoiseBurst(o, dest, alt ? 720 : 900, 2.5, delay + 0.011, 0.01, 0.1 * v);
  }

  function playEventRecipe(o, dest, ev, pack, v) {
    // Escapement / studio metronome ticks
    if (ev === 'tickFocus') {
      tkAlt ^= 1;
      if (pack === 'wood') {
        marimbaHit(o, dest, tkAlt ? 660 : 880, { dur: 0.055, peak: 0.58 * v, filterFreq: 2100 });
      } else if (pack === 'zen') {
        bellChime(o, dest, tkAlt ? 520 : 640, { dur: 0.075, peak: 0.38 * v, warm: true, filterFreq: 1850 });
      } else {
        malletTap(o, dest, tkAlt ? 1500 : 2100, 0, 0.36 * v);
        tone(o, dest, { type: 'sine', f0: tkAlt ? 680 : 920, dur: 0.036, attack: 0.0035, peak: 0.42 * v, filterFreq: 2600 });
      }
      return;
    }
    if (ev === 'tickBreak') {
      tkAlt ^= 1;
      const cfg = currentCfg();
      const style = BREAK_TICK_IDS.has(cfg.ambientBreak) ? cfg.ambientBreak : 'tick';
      playClockStyleTick(o, dest, style, tkAlt, v * 1.9);
      return;
    }

    // 1. Zen (Chuông ấm — singing bowl & warm acoustic chime)
    if (pack === 'zen') {
      switch (ev) {
        case 'taskCheck':
          bellChime(o, dest, 587.33, { delay: 0, dur: 0.16, peak: 0.11 * v, attack: 0.006, warm: true });
          bellChime(o, dest, 880, { delay: 0.024, dur: 0.46, peak: 0.26 * v, attack: 0.005, warm: true, mallet: true });
          return;
        case 'subtaskCheck':
          bellChime(o, dest, 783.99, { delay: 0, dur: 0.26, peak: 0.2 * v, attack: 0.005, warm: true, mallet: true });
          return;
        case 'uncheck':
          marimbaHit(o, dest, 392, { delay: 0, dur: 0.09, peak: 0.13 * v, filterFreq: 1400 });
          return;
        case 'habitCheck':
          bellChime(o, dest, 659.25, { delay: 0, dur: 0.16, peak: 0.11 * v, attack: 0.006, warm: true });
          bellChime(o, dest, 987.77, { delay: 0.024, dur: 0.5, peak: 0.27 * v, attack: 0.005, warm: true, mallet: true });
          return;
        case 'habitAllDone':
          [392, 493.88, 587.33, 783.99].forEach((f, i) => bellChime(o, dest, f, { delay: i * 0.075, dur: 0.42, peak: 0.2 * v, warm: true }));
          return;
        case 'habitRankUp':
          [293.66, 440, 587.33, 880].forEach((f, i) => bellChime(o, dest, f, { delay: i * 0.09, dur: 0.65, peak: 0.21 * v, warm: true }));
          return;
        case 'pomoStart':
          bellChime(o, dest, 392, { delay: 0, dur: 0.2, peak: 0.18 * v, warm: true });
          bellChime(o, dest, 523.25, { delay: 0.07, dur: 0.3, peak: 0.2 * v, warm: true });
          return;
        case 'pomoPause':
          bellChime(o, dest, 523.25, { delay: 0, dur: 0.16, peak: 0.16 * v, warm: true });
          bellChime(o, dest, 392, { delay: 0.065, dur: 0.24, peak: 0.16 * v, warm: true });
          return;
        case 'pomoReset':
          tone(o, dest, { type: 'sine', f0: 349.23, f1: 293.66, dur: 0.14, peak: 0.15 * v, filterFreq: 1800 });
          return;
        case 'uiAdd':
          bellChime(o, dest, 659.25, { delay: 0, dur: 0.11, peak: 0.12 * v, warm: true });
          return;
        case 'uiSchedule':
          bellChime(o, dest, 587.33, { delay: 0, dur: 0.14, peak: 0.14 * v, warm: true });
          return;
        case 'uiDelete':
          marimbaHit(o, dest, 246.94, { delay: 0, dur: 0.1, peak: 0.15 * v, filterFreq: 1100 });
          return;
        case 'uiWarn':
          marimbaHit(o, dest, 392, { delay: 0, dur: 0.09, peak: 0.16 * v, filterFreq: 1600 });
          marimbaHit(o, dest, 329.63, { delay: 0.09, dur: 0.12, peak: 0.15 * v, filterFreq: 1400 });
          return;
      }
    }

    // 2. Wood (Gõ gỗ — rosewood marimba physical bar model)
    if (pack === 'wood') {
      switch (ev) {
        case 'taskCheck':
          marimbaHit(o, dest, 659.25, { delay: 0, dur: 0.08, peak: 0.14 * v, filterFreq: 1900 });
          marimbaHit(o, dest, 987.77, { delay: 0.022, dur: 0.2, peak: 0.28 * v, filterFreq: 2300 });
          return;
        case 'subtaskCheck':
          marimbaHit(o, dest, 880, { delay: 0, dur: 0.12, peak: 0.22 * v, filterFreq: 2100 });
          return;
        case 'uncheck':
          marimbaHit(o, dest, 440, { delay: 0, dur: 0.075, peak: 0.16 * v, filterFreq: 1500 });
          return;
        case 'habitCheck':
          marimbaHit(o, dest, 783.99, { delay: 0, dur: 0.085, peak: 0.14 * v, filterFreq: 2000 });
          marimbaHit(o, dest, 1174.66, { delay: 0.024, dur: 0.24, peak: 0.28 * v, filterFreq: 2400 });
          return;
        case 'habitAllDone':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => marimbaHit(o, dest, f, { delay: i * 0.06, dur: 0.22, peak: 0.24 * v, filterFreq: 2400 }));
          return;
        case 'habitRankUp':
          [440, 587.33, 659.25, 880, 1174.66].forEach((f, i) => marimbaHit(o, dest, f, { delay: i * 0.07, dur: 0.28, peak: 0.26 * v, filterFreq: 2500 }));
          return;
        case 'pomoStart':
          marimbaHit(o, dest, 587.33, { delay: 0, dur: 0.1, peak: 0.22 * v });
          marimbaHit(o, dest, 880, { delay: 0.065, dur: 0.16, peak: 0.24 * v });
          return;
        case 'pomoPause':
          marimbaHit(o, dest, 784, { delay: 0, dur: 0.1, peak: 0.2 * v });
          marimbaHit(o, dest, 523.25, { delay: 0.065, dur: 0.14, peak: 0.18 * v });
          return;
        case 'pomoReset':
          marimbaHit(o, dest, 493.88, { delay: 0, dur: 0.09, peak: 0.18 * v });
          return;
        case 'uiAdd':
          marimbaHit(o, dest, 740, { delay: 0, dur: 0.06, peak: 0.16 * v });
          return;
        case 'uiSchedule':
          marimbaHit(o, dest, 659.25, { delay: 0, dur: 0.08, peak: 0.18 * v });
          return;
        case 'uiDelete':
          marimbaHit(o, dest, 261.63, { delay: 0, dur: 0.08, peak: 0.18 * v, filterFreq: 1200 });
          return;
        case 'uiWarn':
          marimbaHit(o, dest, 440, { delay: 0, dur: 0.08, peak: 0.18 * v });
          marimbaHit(o, dest, 349.23, { delay: 0.08, dur: 0.1, peak: 0.18 * v });
          return;
      }
    }

    // 3. Arcade (Vui tai — silky Rhodes/kalimba synth, zero harsh square waves)
    if (pack === 'arcade') {
      switch (ev) {
        case 'taskCheck':
          arcadePluck(o, dest, 783.99, { delay: 0, dur: 0.12, peak: 0.14 * v, filterFreq: 2400 });
          arcadePluck(o, dest, 1174.66, { delay: 0.022, dur: 0.28, peak: 0.22 * v, filterFreq: 2800 });
          bellChime(o, dest, 1174.66, { delay: 0.022, dur: 0.34, peak: 0.16 * v, filterFreq: 3200 });
          return;
        case 'subtaskCheck':
          arcadePluck(o, dest, 1046.5, { delay: 0, dur: 0.18, peak: 0.2 * v, filterFreq: 2600 });
          return;
        case 'uncheck':
          arcadePluck(o, dest, 493.88, { delay: 0, dur: 0.09, peak: 0.14 * v, filterFreq: 1600 });
          return;
        case 'habitCheck':
          arcadePluck(o, dest, 880, { delay: 0, dur: 0.12, peak: 0.14 * v, filterFreq: 2400 });
          arcadePluck(o, dest, 1318.51, { delay: 0.024, dur: 0.32, peak: 0.22 * v, filterFreq: 2900 });
          bellChime(o, dest, 1318.51, { delay: 0.024, dur: 0.38, peak: 0.16 * v, filterFreq: 3300 });
          return;
        case 'habitAllDone':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => arcadePluck(o, dest, f, { delay: i * 0.055, dur: 0.26, peak: 0.2 * v, filterFreq: 2800 }));
          return;
        case 'habitRankUp':
          [523.25, 659.25, 783.99, 987.77, 1318.51].forEach((f, i) => {
            arcadePluck(o, dest, f, { delay: i * 0.065, dur: 0.32, peak: 0.21 * v, filterFreq: 3000 });
          });
          return;
        case 'pomoStart':
          arcadePluck(o, dest, 523.25, { delay: 0, dur: 0.12, peak: 0.18 * v });
          arcadePluck(o, dest, 783.99, { delay: 0.06, dur: 0.22, peak: 0.2 * v });
          return;
        case 'pomoPause':
          arcadePluck(o, dest, 783.99, { delay: 0, dur: 0.11, peak: 0.16 * v });
          arcadePluck(o, dest, 523.25, { delay: 0.06, dur: 0.18, peak: 0.16 * v });
          return;
        case 'pomoReset':
          arcadePluck(o, dest, 440, { delay: 0, dur: 0.12, peak: 0.15 * v, filterFreq: 1800 });
          return;
        case 'uiAdd':
          arcadePluck(o, dest, 783.99, { delay: 0, dur: 0.075, peak: 0.14 * v });
          return;
        case 'uiSchedule':
          arcadePluck(o, dest, 659.25, { delay: 0, dur: 0.1, peak: 0.15 * v });
          return;
        case 'uiDelete':
          arcadePluck(o, dest, 261.63, { delay: 0, dur: 0.09, peak: 0.16 * v, filterFreq: 1300 });
          return;
        case 'uiWarn':
          arcadePluck(o, dest, 392, { delay: 0, dur: 0.08, peak: 0.16 * v, filterFreq: 1800 });
          arcadePluck(o, dest, 311.13, { delay: 0.08, dur: 0.12, peak: 0.15 * v, filterFreq: 1600 });
          return;
      }
    }

    // 4. Default: 'crisp' (Trong trẻo chuẩn studio — độ nảy G5→D6 kiểu TickTick, êm tai & tinh tế)
    switch (ev) {
      case 'taskCheck':
        // Silky two-stage bloom in 800-1200 Hz sweet spot: G5 tactile bloom -> D6 celesta "teng!"
        bellChime(o, dest, 783.99, { delay: 0, dur: 0.13, peak: 0.12 * v, attack: 0.004, warm: true });
        bellChime(o, dest, 1174.66, { delay: 0.022, dur: 0.42, peak: 0.28 * v, attack: 0.0035, mallet: true, filterFreq: 3600 });
        return;
      case 'subtaskCheck':
        bellChime(o, dest, 1046.5, { delay: 0, dur: 0.24, peak: 0.22 * v, attack: 0.0035, mallet: true, filterFreq: 3400 });
        return;
      case 'uncheck':
        marimbaHit(o, dest, 523.25, { delay: 0, dur: 0.065, peak: 0.14 * v, filterFreq: 1700 });
        marimbaHit(o, dest, 392, { delay: 0.022, dur: 0.09, peak: 0.12 * v, filterFreq: 1500 });
        return;
      case 'habitCheck':
        bellChime(o, dest, 880, { delay: 0, dur: 0.14, peak: 0.12 * v, attack: 0.004, warm: true });
        bellChime(o, dest, 1318.51, { delay: 0.024, dur: 0.45, peak: 0.28 * v, attack: 0.0035, mallet: true, filterFreq: 3600 });
        return;
      case 'habitAllDone':
        [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((f, i) => {
          bellChime(o, dest, f, { delay: i * 0.055, dur: i === 4 ? 0.55 : 0.3, peak: (i === 4 ? 0.25 : 0.19) * v, mallet: i === 0 || i === 4, filterFreq: 3500 });
        });
        return;
      case 'habitRankUp':
        [392, 587.33, 783.99, 987.77, 1174.66].forEach((f, i) => {
          bellChime(o, dest, f, { delay: i * 0.07, dur: i === 4 ? 0.72 : 0.36, peak: (i === 4 ? 0.26 : 0.2) * v, mallet: i === 0 || i === 4, filterFreq: 3600 });
        });
        return;
      case 'pomoStart':
        bellChime(o, dest, 523.25, { delay: 0, dur: 0.16, peak: 0.16 * v, warm: true });
        bellChime(o, dest, 783.99, { delay: 0.055, dur: 0.28, peak: 0.22 * v, mallet: true, filterFreq: 3200 });
        return;
      case 'pomoPause':
        bellChime(o, dest, 659.25, { delay: 0, dur: 0.14, peak: 0.15 * v, warm: true });
        bellChime(o, dest, 493.88, { delay: 0.055, dur: 0.22, peak: 0.16 * v, warm: true });
        return;
      case 'pomoReset':
        marimbaHit(o, dest, 440, { delay: 0, dur: 0.09, peak: 0.15 * v, filterFreq: 1700 });
        return;
      case 'uiAdd':
        bellChime(o, dest, 783.99, { delay: 0, dur: 0.1, peak: 0.13 * v, warm: true, mallet: true });
        return;
      case 'uiSchedule':
        bellChime(o, dest, 659.25, { delay: 0, dur: 0.12, peak: 0.14 * v, warm: true });
        bellChime(o, dest, 880, { delay: 0.02, dur: 0.18, peak: 0.16 * v, warm: true });
        return;
      case 'uiDelete':
        marimbaHit(o, dest, 261.63, { delay: 0, dur: 0.085, peak: 0.15 * v, filterFreq: 1200 });
        return;
      case 'uiWarn':
        marimbaHit(o, dest, 440, { delay: 0, dur: 0.085, peak: 0.16 * v, filterFreq: 1800 });
        marimbaHit(o, dest, 349.23, { delay: 0.085, dur: 0.12, peak: 0.16 * v, filterFreq: 1600 });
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
    st.oscs.forEach(s => {
      try { s.stop(); } catch (_) {}
      try { s.disconnect(); } catch (_) {}
    });
    try { st.dl?.disconnect(); } catch (_) {}
    try { st.fb?.disconnect(); } catch (_) {}
    try { st.wet?.disconnect(); } catch (_) {}
    try { st.out?.disconnect(); } catch (_) {}
  }

  function playRingtoneSeq(o, ringId, isBreakDone, volPct) {
    stopRingtone(true);
    const out = o.createGain();
    const v = clampPct(volPct, 60) / 100;
    out.gain.value = 0.55 * v;
    const dl = o.createDelay();
    const fb = o.createGain();
    const wet = o.createGain();
    dl.delayTime.value = ringId === 'zen' ? 0.3 : 0.22;
    fb.gain.value = ringId === 'beep' ? 0.08 : 0.28;
    wet.gain.value = ringId === 'beep' ? 0.12 : 0.3;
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

    // isBreakDone === false means Focus ended -> transition to break (soothing/resolving)
    // isBreakDone === true means Break ended -> transition back to focus (bright/ascending)
    if (ringId === 'zen') {
      const freqs = isBreakDone ? [392, 523.25] : [440, 329.63];
      freqs.forEach((f, idx) => {
        const t0 = o.currentTime + idx * 0.42;
        [[1, 1], [2.76, 0.28], [5.4, 0.08]].forEach(([m, a]) => {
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
      seq.forEach(([f, dly]) => marimbaHit(o, out, f, { delay: dly, dur: 0.3, peak: 0.52, filterFreq: 2400 }));
    } else if (ringId === 'crystal') {
      const seq = isBreakDone
        ? [[783.99, 0, 1.1], [987.77, 0.15, 1.1], [1174.66, 0.3, 1.2], [1567.98, 0.46, 1.8]]
        : [[1318.51, 0, 1.2], [1046.5, 0.2, 1.2], [783.99, 0.4, 1.8]];
      seq.forEach(([f, t, d]) => {
        const t0 = o.currentTime + t;
        [[1, 0.85, 1], [2, 0.28, 0.45], [3, 0.08, 0.25]].forEach(([m, a, dr]) => {
          if (f * m > 4400) return;
          const s = regOsc(o.createOscillator()), g = o.createGain();
          s.type = 'sine'; s.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.36 * a * eqGain(f), t0 + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + d * dr);
          s.connect(g); g.connect(out);
          s.start(t0); s.stop(t0 + d * dr + 0.05);
        });
      });
    } else if (ringId === 'beep') {
      const seq = isBreakDone
        ? [[880, 0, 0.11], [880, 0.15, 0.11], [1174.66, 0.34, 0.18]]
        : [[783.99, 0, 0.12], [783.99, 0.17, 0.12], [587.33, 0.38, 0.22]];
      seq.forEach(([f, dly, dur]) => {
        const t0 = o.currentTime + dly;
        const s = regOsc(o.createOscillator()), g = o.createGain(), flt = o.createBiquadFilter();
        s.type = 'triangle'; s.frequency.setValueAtTime(f, t0);
        flt.type = 'lowpass'; flt.frequency.setValueAtTime(3200, t0); flt.Q.setValueAtTime(0.707, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.55 * eqGain(f), t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        s.connect(flt); flt.connect(g); g.connect(out);
        s.start(t0); s.stop(t0 + dur + 0.04);
      });
    } else {
      // Default: 'classic'
      const seq = isBreakDone
        ? [[523.25, 0, 1.2], [659.25, 0.17, 1.2], [783.99, 0.34, 1.2], [1046.5, 0.54, 2]]
        : [[783.99, 0, 1.6], [659.25, 0.26, 1.6], [523.25, 0.52, 2.4]];
      seq.forEach(([f, t, d]) => {
        const t0 = o.currentTime + t;
        [[1, 1], [2, 0.26], [3, 0.09]].forEach(([m, a]) => {
          const s = regOsc(o.createOscillator()), g = o.createGain();
          s.type = 'sine'; s.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.5 * a, t0 + 0.014);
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
    const v = clampPct(opts.vol ?? cfg.vol, SOUND_CFG_DEF.vol) / 100;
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

  // ---- Continuous Ambient Generator (Zero external files) ----
  function createNoiseBuffer(o, kind) {
    const secs = 4;
    const len = o.sampleRate * secs;
    const buf = o.createBuffer(1, len, o.sampleRate);
    const data = buf.getChannelData(0);
    if (kind === 'brown') {
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        data[i] = last * 3.2;
      }
    } else {
      // Pink-ish noise (Voss-McCartney approximation)
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }
    // Crossfade start & end 100ms for clickless looping
    const fade = Math.min(Math.floor(o.sampleRate * 0.12), Math.floor(len / 8));
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      const tail = data[len - fade + i];
      data[i] = data[i] * k + tail * (1 - k);
    }
    return buf;
  }

  function stopAmbient(immediate = false) {
    if (rainDropTimer) {
      clearInterval(rainDropTimer);
      rainDropTimer = 0;
    }
    if (ambTickTimer) {
      clearInterval(ambTickTimer);
      ambTickTimer = 0;
    }
    if (!ambState) return;
    const st = ambState;
    ambState = null;
    try {
      const o = ctx;
      if (o && st.master) {
        const now = o.currentTime;
        st.master.gain.cancelScheduledValues(now);
        st.master.gain.setValueAtTime(st.master.gain.value, now);
        st.master.gain.linearRampToValueAtTime(0.0001, now + (immediate ? 0.03 : 0.28));
      }
      setTimeout(() => {
        try { st.src?.stop(); } catch (_) {}
        try { st.lfo?.stop(); } catch (_) {}
        st.nodes?.forEach(n => { try { n.disconnect(); } catch (_) {} });
      }, immediate ? 60 : 340);
    } catch (_) {}
  }

  function startAmbient(mode, ambVol) {
    const o = ensureCtx();
    if (!o || !masterBus) return false;
    stopAmbient(true);

    const master = o.createGain();
    const targetGain = (clampPct(ambVol, 35) / 100) * 0.42;
    master.gain.setValueAtTime(0.0001, o.currentTime);
    master.gain.linearRampToValueAtTime(Math.max(0.001, targetGain), o.currentTime + (BREAK_TICK_IDS.has(mode) ? 0.18 : 0.45));
    master.connect(masterBus);

    const src = o.createBufferSource();
    src.buffer = createNoiseBuffer(o, mode === 'brown' ? 'brown' : 'pink');
    src.loop = true;

    const nodes = [master, src];
    let lfo = null;

    if (BREAK_TICK_IDS.has(mode)) {
      // Ultra-soft warm room air + rhythmic crafted acoustic tick-tock every 1s
      const roomLp = o.createBiquadFilter();
      roomLp.type = 'lowpass';
      roomLp.frequency.value = 280;
      const airGain = o.createGain();
      airGain.gain.value = 0.035;
      src.connect(roomLp);
      roomLp.connect(airGain);
      airGain.connect(master);
      nodes.push(roomLp, airGain);

      const tickBus = o.createGain();
      tickBus.gain.value = 7.5;
      tickBus.connect(master);
      nodes.push(tickBus);

      ambTickAlt = 0;
      playClockStyleTick(o, tickBus, mode, ambTickAlt, 1.0, 0.12);
      ambTickTimer = setInterval(() => {
        if (!ambState || ambState.mode !== mode || !ctx || ctx.state !== 'running') return;
        ambTickAlt ^= 1;
        try {
          playClockStyleTick(ctx, tickBus, mode, ambTickAlt, 1.0, 0);
        } catch (_) {}
      }, 1000);
    } else if (mode === 'brown') {
      const lp = o.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      src.connect(lp);
      lp.connect(master);
      nodes.push(lp);
    } else if (mode === 'wind') {
      const bp = o.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 420;
      bp.Q.value = 0.85;
      lfo = o.createOscillator();
      const lfoGain = o.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.12;
      lfoGain.gain.value = 160;
      lfo.connect(lfoGain);
      lfoGain.connect(bp.frequency);
      lfo.start();
      src.connect(bp);
      bp.connect(master);
      nodes.push(bp, lfo, lfoGain);
    } else {
      // 'rain'
      const hp = o.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 260;
      const lp = o.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3400;
      src.connect(hp);
      hp.connect(lp);
      lp.connect(master);
      nodes.push(hp, lp);

      // Gentle occasional droplet shimmer
      rainDropTimer = setInterval(() => {
        if (!ambState || ambState.mode !== 'rain' || !ctx || ctx.state !== 'running') return;
        if (Math.random() > 0.45) return;
        try {
          const f = 1400 + Math.random() * 1400;
          tone(ctx, master, { type: 'sine', f0: f, f1: f * 1.15, dur: 0.045, attack: 0.003, peak: 0.035 });
        } catch (_) {}
      }, 280);
    }

    src.start();
    ambState = { mode, src, lfo, master, nodes };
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
    if (ambState && ambState.mode === nextMode) {
      if (ctx && ambState.master) {
        const target = (clampPct(cfg.ambientVol, 35) / 100) * 0.42;
        ambState.master.gain.setTargetAtTime(Math.max(0.001, target), ctx.currentTime, 0.08);
      }
      return true;
    }
    return startAmbient(nextMode, cfg.ambientVol);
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
    const v = Math.max(0.5, (clampPct(cfg.ambientVol, SOUND_CFG_DEF.ambientVol) / 100) * 1.65);
    playClockStyleTick(o, sfxBus || masterBus, style, 0, v, 0);
    playClockStyleTick(o, sfxBus || masterBus, style, 1, v, 0.5);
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
