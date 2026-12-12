'use strict';
/* focus-sound.js — Bộ tổng hợp âm thanh Web Audio thống nhất cho toàn ứng dụng (nhiệm vụ, việc con, 12 tuần, thói quen, Pomodoro, âm nền tập trung).
   Không phụ thuộc tệp âm thanh ngoài: hoạt động offline, PWA và Android WebView. */

var SOUND_PACKS = [
  { id: 'crisp', name: 'Trong trẻo', desc: 'Sáng gọn, độ nảy rõ' },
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

var SOUND_CFG_DEF = {
  minrec: 5,
  recp: true,
  ab: false,
  af: false,
  afloat: false,
  snd: true,
  vib: true,
  tkf: false,
  tkb: true,
  vol: 60,
  muted: false,
  soundPack: 'crisp',
  ringtone: 'classic',
  sfxTask: true,
  sfxHabit: true,
  sfxUi: true,
  sfxPomoAct: true,
  ambient: 'off',
  ambientVol: 35,
  ambientAuto: false
};

var SOUND_PACK_IDS = new Set(SOUND_PACKS.map(x => x.id));
var POMO_RINGTONE_IDS = new Set(POMO_RINGTONES.map(x => x.id));
var AMBIENT_MODE_IDS = new Set(AMBIENT_MODES.map(x => x.id));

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
  src.snd = src.snd !== undefined ? !!src.snd : SOUND_CFG_DEF.snd;
  src.vib = src.vib !== undefined ? !!src.vib : SOUND_CFG_DEF.vib;
  src.tkf = src.tkf !== undefined ? !!src.tkf : SOUND_CFG_DEF.tkf;
  src.tkb = src.tkb !== undefined ? !!src.tkb : SOUND_CFG_DEF.tkb;
  src.sfxTask = src.sfxTask !== undefined ? !!src.sfxTask : SOUND_CFG_DEF.sfxTask;
  src.sfxHabit = src.sfxHabit !== undefined ? !!src.sfxHabit : SOUND_CFG_DEF.sfxHabit;
  src.sfxUi = src.sfxUi !== undefined ? !!src.sfxUi : SOUND_CFG_DEF.sfxUi;
  src.sfxPomoAct = src.sfxPomoAct !== undefined ? !!src.sfxPomoAct : SOUND_CFG_DEF.sfxPomoAct;
  src.ambientAuto = src.ambientAuto === true;
  src.soundPack = SOUND_PACK_IDS.has(src.soundPack) ? src.soundPack : SOUND_CFG_DEF.soundPack;
  src.ringtone = POMO_RINGTONE_IDS.has(src.ringtone) ? src.ringtone : SOUND_CFG_DEF.ringtone;
  src.ambient = AMBIENT_MODE_IDS.has(src.ambient) ? src.ambient : SOUND_CFG_DEF.ambient;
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
    case 'ringBreak':
    case 'ringFocus':
      return !!cfg.snd;
    case 'uiAdd':
    case 'uiSchedule':
    case 'uiDelete':
    case 'uiWarn':
      return !!cfg.sfxUi;
    default:
      return false;
  }
}

function shouldAmbientPlay(cfg, pomoRun) {
  if (!cfg || cfg.muted) return false;
  if (!cfg.ambient || cfg.ambient === 'off') return false;
  if (clampPct(cfg.ambientVol, SOUND_CFG_DEF.ambientVol) <= 0) return false;
  if (cfg.ambientAuto && !pomoRun) return false;
  return true;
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
  let tkAlt = 0;
  const lastAt = Object.create(null);

  // Ambient engine state
  let ambState = null; // { mode, src, lfo, master, nodes }
  let rainDropTimer = 0;

  function ensureCtx() {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!ctx) {
        ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.003;
        comp.release.value = 0.12;
        comp.connect(ctx.destination);
        masterBus = comp;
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

  function tone(o, dest, opts) {
    const {
      type = 'sine',
      f0 = 440,
      f1 = f0,
      delay = 0,
      dur = 0.14,
      attack = 0.006,
      peak = 0.28,
      filterFreq = 0,
      filterQ = 1
    } = opts;
    const t0 = o.currentTime + delay;
    const osc = o.createOscillator();
    const g = o.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, f0), t0);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur * 0.85);
    }
    const safePeak = Math.max(0.0005, peak);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(safePeak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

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

  function woodHit(o, dest, freq, delay = 0, dur = 0.06, peak = 0.3) {
    const t0 = o.currentTime + delay;
    const osc = o.createOscillator();
    const flt = o.createBiquadFilter();
    const g = o.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.45, t0);
    osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.018);
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq * 1.4, t0);
    flt.Q.setValueAtTime(2.6, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0005, peak), t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function playNotes(o, dest, notes, vScale, defaults = {}) {
    notes.forEach(([f0, f1, delay, dur, peak, type]) => {
      tone(o, dest, {
        type: type || defaults.type || 'sine',
        f0,
        f1: f1 || f0,
        delay: delay || 0,
        dur: dur || defaults.dur || 0.16,
        attack: defaults.attack || 0.006,
        peak: (peak ?? 0.25) * vScale,
        filterFreq: defaults.filterFreq || 0
      });
    });
  }

  function playEventRecipe(o, dest, ev, pack, v) {
    // Ticks remain crisp/soft regardless of pack, subtly shaped by pack character
    if (ev === 'tickFocus') {
      tkAlt ^= 1;
      if (pack === 'wood') {
        woodHit(o, dest, tkAlt ? 700 : 940, 0, 0.038, 0.34 * v);
      } else if (pack === 'zen') {
        tone(o, dest, { type: 'sine', f0: tkAlt ? 520 : 660, dur: 0.055, attack: 0.004, peak: 0.22 * v });
      } else {
        tone(o, dest, { type: 'triangle', f0: tkAlt ? 760 : 1120, dur: 0.048, attack: 0.003, peak: 0.38 * v });
      }
      return;
    }
    if (ev === 'tickBreak') {
      tkAlt ^= 1;
      tone(o, dest, { type: 'sine', f0: tkAlt ? 392 : 523.25, dur: 0.13, attack: 0.006, peak: 0.32 * v });
      return;
    }

    // Pack-specific recipes
    if (pack === 'zen') {
      switch (ev) {
        case 'taskCheck':
          playNotes(o, dest, [[440, 440, 0, 0.22, 0.24], [659.25, 659.25, 0.055, 0.28, 0.26]], v, { type: 'sine', attack: 0.01 });
          return;
        case 'subtaskCheck':
          playNotes(o, dest, [[587.33, 620, 0, 0.13, 0.2]], v, { type: 'sine', attack: 0.008 });
          return;
        case 'uncheck':
          playNotes(o, dest, [[392, 293.66, 0, 0.12, 0.16]], v, { type: 'sine', attack: 0.008 });
          return;
        case 'habitCheck':
          playNotes(o, dest, [[523.25, 523.25, 0, 0.2, 0.22], [783.99, 783.99, 0.065, 0.3, 0.26]], v, { type: 'sine', attack: 0.01 });
          return;
        case 'habitAllDone':
          playNotes(o, dest, [[392, 392, 0, 0.24, 0.2], [493.88, 493.88, 0.09, 0.26, 0.22], [587.33, 587.33, 0.18, 0.3, 0.24], [783.99, 783.99, 0.28, 0.45, 0.26]], v, { type: 'sine', attack: 0.012 });
          return;
        case 'habitRankUp':
          playNotes(o, dest, [[293.66, 293.66, 0, 0.5, 0.22], [440, 440, 0.09, 0.5, 0.22], [587.33, 587.33, 0.18, 0.55, 0.24], [880, 880, 0.29, 0.75, 0.25]], v, { type: 'sine', attack: 0.014 });
          return;
        case 'pomoStart':
          playNotes(o, dest, [[392, 392, 0, 0.16, 0.2], [523.25, 523.25, 0.07, 0.24, 0.22]], v, { type: 'sine', attack: 0.01 });
          return;
        case 'pomoPause':
          playNotes(o, dest, [[523.25, 392, 0, 0.18, 0.18]], v, { type: 'sine', attack: 0.01 });
          return;
        case 'pomoReset':
          playNotes(o, dest, [[349.23, 293.66, 0, 0.15, 0.16]], v, { type: 'sine', attack: 0.008 });
          return;
        case 'uiAdd':
          playNotes(o, dest, [[523.25, 659.25, 0, 0.08, 0.14]], v, { type: 'sine', attack: 0.006 });
          return;
        case 'uiSchedule':
          playNotes(o, dest, [[440, 587.33, 0, 0.09, 0.15]], v, { type: 'sine', attack: 0.006 });
          return;
        case 'uiDelete':
          playNotes(o, dest, [[246.94, 174.61, 0, 0.11, 0.15]], v, { type: 'sine', attack: 0.006 });
          return;
        case 'uiWarn':
          playNotes(o, dest, [[392, 392, 0, 0.09, 0.15], [329.63, 329.63, 0.1, 0.12, 0.14]], v, { type: 'sine', attack: 0.008 });
          return;
      }
    }

    if (pack === 'wood') {
      switch (ev) {
        case 'taskCheck':
          woodHit(o, dest, 660, 0, 0.055, 0.3 * v);
          woodHit(o, dest, 990, 0.055, 0.08, 0.34 * v);
          return;
        case 'subtaskCheck':
          woodHit(o, dest, 860, 0, 0.05, 0.26 * v);
          return;
        case 'uncheck':
          woodHit(o, dest, 460, 0, 0.055, 0.22 * v);
          return;
        case 'habitCheck':
          woodHit(o, dest, 740, 0, 0.055, 0.28 * v);
          woodHit(o, dest, 1110, 0.06, 0.09, 0.32 * v);
          return;
        case 'habitAllDone':
          [587.33, 739.99, 880, 1174.66].forEach((f, i) => woodHit(o, dest, f, i * 0.065, 0.11, 0.32 * v));
          return;
        case 'habitRankUp':
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => woodHit(o, dest, f, i * 0.075, 0.15, 0.34 * v));
          return;
        case 'pomoStart':
          woodHit(o, dest, 587.33, 0, 0.06, 0.26 * v);
          woodHit(o, dest, 880, 0.07, 0.09, 0.28 * v);
          return;
        case 'pomoPause':
          woodHit(o, dest, 784, 0, 0.06, 0.24 * v);
          woodHit(o, dest, 523.25, 0.07, 0.08, 0.22 * v);
          return;
        case 'pomoReset':
          woodHit(o, dest, 523.25, 0, 0.05, 0.22 * v);
          woodHit(o, dest, 392, 0.06, 0.07, 0.2 * v);
          return;
        case 'uiAdd':
          woodHit(o, dest, 820, 0, 0.04, 0.18 * v);
          return;
        case 'uiSchedule':
          woodHit(o, dest, 690, 0, 0.045, 0.2 * v);
          return;
        case 'uiDelete':
          woodHit(o, dest, 280, 0, 0.06, 0.22 * v);
          return;
        case 'uiWarn':
          woodHit(o, dest, 440, 0, 0.05, 0.2 * v);
          woodHit(o, dest, 370, 0.08, 0.07, 0.2 * v);
          return;
      }
    }

    if (pack === 'arcade') {
      switch (ev) {
        case 'taskCheck':
          playNotes(o, dest, [[587.33, 587.33, 0, 0.065, 0.18], [783.99, 783.99, 0.048, 0.07, 0.19], [1174.66, 1174.66, 0.096, 0.14, 0.21]], v, { type: 'square', attack: 0.003, filterFreq: 2600 });
          return;
        case 'subtaskCheck':
          playNotes(o, dest, [[783.99, 1046.5, 0, 0.08, 0.16]], v, { type: 'square', attack: 0.003, filterFreq: 2400 });
          return;
        case 'uncheck':
          playNotes(o, dest, [[493.88, 329.63, 0, 0.085, 0.14]], v, { type: 'triangle', attack: 0.003, filterFreq: 2000 });
          return;
        case 'habitCheck':
          playNotes(o, dest, [[659.25, 659.25, 0, 0.065, 0.18], [987.77, 987.77, 0.055, 0.15, 0.2]], v, { type: 'square', attack: 0.003, filterFreq: 2600 });
          return;
        case 'habitAllDone':
          playNotes(o, dest, [[523.25, 523.25, 0, 0.08, 0.18], [659.25, 659.25, 0.06, 0.08, 0.18], [783.99, 783.99, 0.12, 0.08, 0.19], [1046.5, 1046.5, 0.18, 0.22, 0.22]], v, { type: 'square', attack: 0.003, filterFreq: 2800 });
          return;
        case 'habitRankUp':
          playNotes(o, dest, [[523.25, 523.25, 0, 0.09, 0.18], [659.25, 659.25, 0.07, 0.09, 0.18], [783.99, 783.99, 0.14, 0.09, 0.19], [987.77, 987.77, 0.21, 0.1, 0.2], [1174.66, 1174.66, 0.28, 0.28, 0.22]], v, { type: 'square', attack: 0.004, filterFreq: 3000 });
          return;
        case 'pomoStart':
          playNotes(o, dest, [[440, 440, 0, 0.065, 0.16], [659.25, 659.25, 0.06, 0.11, 0.18]], v, { type: 'square', attack: 0.003, filterFreq: 2400 });
          return;
        case 'pomoPause':
          playNotes(o, dest, [[659.25, 659.25, 0, 0.06, 0.15], [440, 440, 0.06, 0.1, 0.15]], v, { type: 'triangle', attack: 0.003 });
          return;
        case 'pomoReset':
          playNotes(o, dest, [[440, 293.66, 0, 0.11, 0.16]], v, { type: 'triangle', attack: 0.003 });
          return;
        case 'uiAdd':
          playNotes(o, dest, [[700, 960, 0, 0.055, 0.14]], v, { type: 'triangle', attack: 0.003 });
          return;
        case 'uiSchedule':
          playNotes(o, dest, [[587.33, 880, 0, 0.065, 0.15]], v, { type: 'triangle', attack: 0.003 });
          return;
        case 'uiDelete':
          playNotes(o, dest, [[280, 140, 0, 0.09, 0.16]], v, { type: 'triangle', attack: 0.004 });
          return;
        case 'uiWarn':
          playNotes(o, dest, [[360, 360, 0, 0.06, 0.16], [280, 280, 0.075, 0.09, 0.16]], v, { type: 'square', attack: 0.003, filterFreq: 1800 });
          return;
      }
    }

    // Default: 'crisp' (Trong trẻo kiểu TickTick)
    switch (ev) {
      case 'taskCheck':
        playNotes(o, dest, [
          [783.99, 880, 0, 0.09, 0.22, 'triangle'],
          [1174.66, 1318.51, 0.045, 0.17, 0.25, 'sine']
        ], v, { attack: 0.003 });
        return;
      case 'subtaskCheck':
        playNotes(o, dest, [[987.77, 1318.51, 0, 0.085, 0.2, 'sine']], v, { attack: 0.003 });
        return;
      case 'uncheck':
        playNotes(o, dest, [[587.33, 392, 0, 0.085, 0.16, 'sine']], v, { attack: 0.004 });
        return;
      case 'habitCheck':
        playNotes(o, dest, [
          [783.99, 783.99, 0, 0.1, 0.22, 'sine'],
          [1174.66, 1174.66, 0.055, 0.19, 0.24, 'sine']
        ], v, { attack: 0.004 });
        return;
      case 'habitAllDone':
        playNotes(o, dest, [
          [523.25, 523.25, 0, 0.15, 0.2, 'sine'],
          [659.25, 659.25, 0.07, 0.16, 0.21, 'sine'],
          [783.99, 783.99, 0.14, 0.18, 0.22, 'sine'],
          [1046.5, 1046.5, 0.21, 0.34, 0.26, 'sine']
        ], v, { attack: 0.005 });
        return;
      case 'habitRankUp':
        playNotes(o, dest, [
          [392, 392, 0, 0.22, 0.18, 'triangle'],
          [493.88, 493.88, 0.075, 0.22, 0.2, 'sine'],
          [587.33, 587.33, 0.15, 0.25, 0.22, 'sine'],
          [783.99, 783.99, 0.225, 0.32, 0.24, 'sine'],
          [1174.66, 1174.66, 0.31, 0.55, 0.24, 'sine']
        ], v, { attack: 0.006, filterFreq: 4200 });
        return;
      case 'pomoStart':
        playNotes(o, dest, [
          [523.25, 523.25, 0, 0.1, 0.18, 'sine'],
          [783.99, 783.99, 0.06, 0.16, 0.22, 'sine']
        ], v, { attack: 0.004 });
        return;
      case 'pomoPause':
        playNotes(o, dest, [
          [659.25, 659.25, 0, 0.09, 0.17, 'sine'],
          [493.88, 493.88, 0.055, 0.14, 0.17, 'sine']
        ], v, { attack: 0.004 });
        return;
      case 'pomoReset':
        playNotes(o, dest, [
          [440, 329.63, 0, 0.1, 0.15, 'triangle']
        ], v, { attack: 0.004 });
        return;
      case 'uiAdd':
        playNotes(o, dest, [[698.46, 932.33, 0, 0.06, 0.14, 'sine']], v, { attack: 0.003 });
        return;
      case 'uiSchedule':
        playNotes(o, dest, [[587.33, 880, 0, 0.07, 0.15, 'sine']], v, { attack: 0.003 });
        return;
      case 'uiDelete':
        playNotes(o, dest, [[260, 145, 0, 0.09, 0.16, 'triangle']], v, { attack: 0.004 });
        return;
      case 'uiWarn':
        playNotes(o, dest, [
          [440, 440, 0, 0.08, 0.16, 'triangle'],
          [349.23, 349.23, 0.095, 0.11, 0.16, 'triangle']
        ], v, { attack: 0.004 });
        return;
    }
  }

  function playRingtoneSeq(o, ringId, isBreakDone, volPct) {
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

    // isBreakDone === false means Focus ended -> transition to break (soothing/resolving)
    // isBreakDone === true means Break ended -> transition back to focus (bright/ascending)
    if (ringId === 'zen') {
      const freqs = isBreakDone ? [392, 523.25] : [440, 329.63];
      freqs.forEach((f, idx) => {
        const t0 = o.currentTime + idx * 0.42;
        [[1, 1], [2.76, 0.28], [5.4, 0.08]].forEach(([m, a]) => {
          const s = o.createOscillator(), g = o.createGain();
          s.type = 'sine';
          s.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.42 * a, t0 + 0.025);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.1);
          s.connect(g); g.connect(out);
          s.start(t0); s.stop(t0 + 2.2);
        });
      });
      return;
    }

    if (ringId === 'marimba') {
      const seq = isBreakDone
        ? [[523.25, 0], [659.25, 0.11], [783.99, 0.22], [1046.5, 0.34]]
        : [[783.99, 0], [659.25, 0.13], [587.33, 0.26], [523.25, 0.4]];
      seq.forEach(([f, dly]) => woodHit(o, out, f, dly, 0.28, 0.65));
      return;
    }

    if (ringId === 'crystal') {
      const seq = isBreakDone
        ? [[783.99, 0, 1.1], [987.77, 0.15, 1.1], [1174.66, 0.3, 1.2], [1567.98, 0.46, 1.8]]
        : [[1318.51, 0, 1.2], [1046.5, 0.2, 1.2], [783.99, 0.4, 1.8]];
      seq.forEach(([f, t, d]) => {
        const t0 = o.currentTime + t;
        [[1, 0.85], [2, 0.35], [4, 0.12]].forEach(([m, a]) => {
          const s = o.createOscillator(), g = o.createGain();
          s.type = 'sine'; s.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.38 * a, t0 + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
          s.connect(g); g.connect(out);
          s.start(t0); s.stop(t0 + d + 0.05);
        });
      });
      return;
    }

    if (ringId === 'beep') {
      const seq = isBreakDone
        ? [[880, 0, 0.11], [880, 0.15, 0.11], [1174.66, 0.34, 0.18]]
        : [[783.99, 0, 0.12], [783.99, 0.17, 0.12], [587.33, 0.38, 0.22]];
      seq.forEach(([f, dly, dur]) => {
        tone(o, out, { type: 'triangle', f0: f, delay: dly, dur, attack: 0.004, peak: 0.55, filterFreq: 3200 });
      });
      return;
    }

    // Default: 'classic' (matches existing CH_BRK / CH_FOC signature)
    const seq = isBreakDone
      ? [[523.25, 0, 1.2], [659.25, 0.17, 1.2], [783.99, 0.34, 1.2], [1046.5, 0.54, 2]]
      : [[783.99, 0, 1.6], [659.25, 0.26, 1.6], [523.25, 0.52, 2.4]];
    seq.forEach(([f, t, d]) => {
      const t0 = o.currentTime + t;
      [[1, 1], [2, 0.26], [3, 0.09]].forEach(([m, a]) => {
        const s = o.createOscillator(), g = o.createGain();
        s.type = 'sine'; s.frequency.value = f * m;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.5 * a, t0 + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        s.connect(g); g.connect(out);
        s.start(t0); s.stop(t0 + d + 0.05);
      });
    });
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
      playEventRecipe(o, masterBus, ev, pack, v);
      return true;
    } catch (_) {
      return false;
    }
  }

  function playRingtone(mode = 'f', opts = {}) {
    const cfg = currentCfg();
    if (!opts.force && (!cfg.snd || cfg.muted)) return false;
    if (cfg.muted && !opts.ignoreMute) return false;
    const o = ensureCtx();
    if (!o) return false;
    const ringId = POMO_RINGTONE_IDS.has(opts.ringtone) ? opts.ringtone : cfg.ringtone;
    const isBreakDone = mode === 'b';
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
    master.gain.linearRampToValueAtTime(Math.max(0.001, targetGain), o.currentTime + 0.45);
    master.connect(masterBus);

    const src = o.createBufferSource();
    src.buffer = createNoiseBuffer(o, mode === 'brown' ? 'brown' : 'pink');
    src.loop = true;

    const nodes = [master, src];
    let lfo = null;

    if (mode === 'brown') {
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
    const active = shouldAmbientPlay(cfg, pomoRun);
    if (!active) {
      if (ambState) stopAmbient(false);
      return false;
    }
    if (ambState && ambState.mode === cfg.ambient) {
      if (ctx && ambState.master) {
        const target = (clampPct(cfg.ambientVol, 35) / 100) * 0.42;
        ambState.master.gain.setTargetAtTime(Math.max(0.001, target), ctx.currentTime, 0.08);
      }
      return true;
    }
    return startAmbient(cfg.ambient, cfg.ambientVol);
  }

  function toggleMute() {
    if (typeof S === 'undefined' || !S?.cfg) return false;
    S.cfg = normSoundCfg(S.cfg);
    S.cfg.muted = !S.cfg.muted;
    if (typeof save === 'function') save(1);
    syncAmbient();
    if (!S.cfg.muted) play('uiAdd', { force: true });
    return S.cfg.muted;
  }

  return {
    PACKS: SOUND_PACKS,
    RINGTONES: POMO_RINGTONES,
    AMBIENTS: AMBIENT_MODES,
    DEF: SOUND_CFG_DEF,
    normSoundCfg,
    canPlaySoundEvent,
    shouldAmbientPlay,
    unlock,
    play,
    playRingtone,
    previewPack,
    previewRingtone,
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
