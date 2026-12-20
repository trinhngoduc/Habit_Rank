export const RANKS = ["Đồng", "Bạc", "Vàng", "Kim Cương", "Cao Thủ", "Thách Đấu"];
export const DAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
export const MAX_FREEZES_PER_WEEK = 1;
export const ALL_DAYS = DAYS.map((_, i) => i);

export const $ = id => document.getElementById(id);
export const pad = n => String(n).padStart(2, "0");
export const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const add = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
})[char]);

export function isDateKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function isValidTimeStr(value) {
  return typeof value === "string" && /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
}

export function autoTickTargetTs(timeStr, refDate = today) {
  if (!isValidTimeStr(timeStr) || !(refDate instanceof Date) || !Number.isFinite(refDate.getTime())) return null;
  const [hh, mm] = timeStr.split(":").map(Number);
  return new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), hh, mm, 0, 0).getTime();
}

export function formatTimerMs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export let nowTime = new Date();
export let today = new Date(nowTime);
today.setHours(0, 0, 0, 0);
export let tk = key(today);
export let yesterday = add(today, -1);
export let yk = key(yesterday);
export let week = Array.from({ length: 7 }, (_, i) => add(today, i - (today.getDay() + 6) % 7));
export const mondayOf = d => add(d, -((d.getDay() + 6) % 7));

export function refreshCurrentDates(refDate = new Date()) {
  const nextToday = new Date(refDate);
  nextToday.setHours(0, 0, 0, 0);
  const nextTk = key(nextToday);
  if (nextTk === tk) return false;
  nowTime = new Date(refDate);
  today = nextToday;
  tk = nextTk;
  yesterday = add(today, -1);
  yk = key(yesterday);
  week = Array.from({ length: 7 }, (_, i) => add(today, i - (today.getDay() + 6) % 7));
  return true;
}
export const formatShortDate = k => `${k.slice(8, 10)}/${k.slice(5, 7)}`;

export const FLAME_AT = [1, 7, 30, 90, 180, 360, 720];
export const flameTier = n => {
  let t = 0;
  FLAME_AT.forEach((v, i) => {
    if (n >= v) t = i + 1;
  });
  return t;
};
export const FLAME_NAMES = ["", "Đốm lửa", "Ngọn lửa", "Lửa hai cánh", "Lửa xanh", "Lửa tím", "Lửa băng", "Lửa vàng kim"];
export const FLAME_BONUS = [0, 0, 0.10, 0.20, 0.30, 0.40, 0.50, 0.60];
export const bonusTxt = t => FLAME_BONUS[t] ? `+${Math.round(FLAME_BONUS[t] * 100)}%` : "—";

export const WEEK_FLAME_AT = [1, 2, 4, 8, 12, 24, 52];
export const weeklyFlameTier = n => {
  let t = 0;
  WEEK_FLAME_AT.forEach((v, i) => {
    if (n >= v) t = i + 1;
  });
  return t;
};
export const WEEK_FLAME_NAMES = [
  "",
  "Đốm hỏa tuần",
  "Ngọn lửa tuần",
  "Song hỏa tuần",
  "Lam hỏa tuần",
  "Tử hỏa tuần",
  "Băng hỏa tuần",
  "Vương hỏa tuần"
];

export const slotOfTime = t => {
  const hh = parseInt(String(t).slice(0, 2), 10);
  return hh < 12 ? "morning" : hh < 18 ? "afternoon" : "evening";
};
export const slotOf = h => h.slot || (h.time ? slotOfTime(h.time) : "");
export const SLOTS = [
  { id: "morning", ic: "🌅", nm: "Sáng" },
  { id: "", ic: "⏳", nm: "Bất kỳ lúc nào" },
  { id: "afternoon", ic: "☀️", nm: "Chiều" },
  { id: "evening", ic: "🌙", nm: "Tối" }
];
export const WD_FULL = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];

export const TIER_STYLES = [
  { color: "#C77B32", dark: "#6E3514", mark: "chevron", group: "BINH SĨ" },
  { color: "#BCCAD8", dark: "#52657A", mark: "double", group: "HẠ SĨ QUAN" },
  { color: "#F7B801", dark: "#8F5B00", mark: "star", group: "SĨ QUAN" },
  { color: "#00B4D8", dark: "#004E7C", mark: "sword", group: "TƯỚNG LĨNH" },
  { color: "#E6192E", dark: "#6B000D", mark: "tiger", group: "THỐNG LĨNH" },
  { color: "#8B5CF6", dark: "#4C1D95", mark: "wings", group: "VƯƠNG TỘC" },
  { color: "#FFD700", dark: "#8A5A00", mark: "crown", group: "CHÍ TÔN" }
];

export const CREST_PALETTES = [
  { color: "#C77B32", light: "#F5C896", dark: "#5E2B08" },
  { color: "#BCCAD8", light: "#FFFFFF", dark: "#4A5D73" },
  { color: "#F7B801", light: "#FFF3A8", dark: "#855200" },
  { color: "#00B4D8", light: "#CCF7FF", dark: "#004973" },
  { color: "#E6192E", light: "#FFC2C8", dark: "#63000B" },
  { color: "#8B5CF6", light: "#E5D9FF", dark: "#3E1480" },
  { color: "#FFD700", light: "#FFFBE0", dark: "#8C3B00" }
];

export const EMBLEM_NAMES = ["", "Sói", "Đại bàng", "Hổ", "Sư tử", "Nai", "Voi chiến"];

export const MILITARY_TITLES = [
  { name: "Tân Binh", xps: [0, 100, 230] },
  { name: "Binh Nhì", xps: [390, 590, 830] },
  { name: "Binh Nhất", xps: [1110, 1440, 1820] },
  { name: "Hạ Sĩ", xps: [2250, 2750, 3320] },
  { name: "Thượng Sĩ", xps: [3960, 4680, 5480] },
  { name: "Thiếu Úy", xps: [6360, 7360, 8480] },
  { name: "Trung Úy", xps: [9720, 11120, 12680] },
  { name: "Thượng Úy", xps: [14400, 16300, 18400] },
  { name: "Thiếu Tướng", xps: [20700, 23300, 26200] },
  { name: "Trung Tướng", xps: [29400, 33000, 37000] },
  { name: "Thượng Tướng", xps: [41400, 46300, 51700] },
  { name: "Đại Tướng", xps: [57600, 64100, 71200] },
  { name: "Đô Đốc", xps: [78900, 87400, 96700] },
  { name: "Đại Nguyên Soái", xps: [106800, 118000, 130400] },
  { name: "Quốc Công", xps: [144000, 159000, 175500] },
  { name: "Thân Vương", xps: [193500, 213500, 235500] },
  { name: "Chí Tôn", xps: [259500, 286500, 316500] }
];

export const LEVELS = MILITARY_TITLES.flatMap((t, titleIdx) => {
  const tier = titleIdx < 3 ? 0 : titleIdx < 5 ? 1 : titleIdx < 8 ? 2 :
    titleIdx < 12 ? 3 : titleIdx < 14 ? 4 : titleIdx < 16 ? 5 : 6;
  return t.xps.map((xp, i) => ({
    xp,
    title: t.name,
    tier,
    sub: i + 1,
    color: TIER_STYLES[tier].color,
    group: TIER_STYLES[tier].group,
    full: `${t.name} · Bậc ${i + 1}/3`
  }));
});

export const RANK_XP = [10, 15, 20, 30, 45, 60];
export const DIFF_NAMES = ["Thường", "Khó", "Rất khó"];
export const DIFF_XP = [5, 15, 30];
export const IMP_NAMES = ["Bình thường", "Quan trọng", "Cốt lõi"];
export const IMP_XP = [5, 15, 30];
export const STAMP_MIN_RANK = 3; // Đóng con dấu từ mức Vàng (≥20 Quân công) trở lên

export function formOfTitle(i) {
  return i < 3 ? 0 : i < 5 ? 1 : i < 8 ? 2 : i < 12 ? 3 : i < 14 ? 4 : i < 16 ? 5 : 6;
}

export function titleIndexOf(info) {
  return Math.max(0, Math.min(MILITARY_TITLES.length - 1, Math.floor((info.lv - 1) / 3)));
}

export function getLevelAt(lvIdx) {
  if (lvIdx < LEVELS.length) {
    const cur = LEVELS[lvIdx];
    const next = LEVELS[lvIdx + 1];
    const isPromotion = next && next.title !== cur.title;
    return {
      lv: lvIdx + 1,
      title: cur.title,
      tier: cur.tier,
      sub: cur.sub,
      color: cur.color,
      group: cur.group,
      full: cur.full,
      minXp: cur.xp,
      nextXp: next ? next.xp : cur.xp + 35000,
      nextLabel: isPromotion
        ? `Thăng chức ${next.title}`
        : next
          ? `Lên Cấp ${lvIdx + 2} (Bậc ${next.sub}/3)`
          : `Cấp ${lvIdx + 2}`
    };
  }
  const base = LEVELS[LEVELS.length - 1];
  const extra = lvIdx - (LEVELS.length - 1);
  const minXp = base.xp + extra * 35000;
  return {
    lv: lvIdx + 1,
    title: base.title,
    tier: base.tier,
    sub: 3,
    color: base.color,
    group: base.group,
    full: `${base.title} (+${extra})`,
    minXp,
    nextXp: minXp + 35000,
    nextLabel: `Lên Cấp ${lvIdx + 2}`
  };
}

export function maxLvIndexForXp(xp) {
  let idx = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].xp) idx = i;
    else break;
  }
  if (idx === LEVELS.length - 1 && xp >= LEVELS[idx].xp + 35000) {
    idx += Math.floor((xp - LEVELS[idx].xp) / 35000);
  }
  return idx;
}

export const SK = "atomic-rank-v5";
export const LEGACY_SK = "atomic-rank-v4";
export const TK = "atomic-rank-theme";
export const SYNC_META_KEY = "atomic-rank-sync-meta-v1";
export const NOTIF_KEY = "atomic-rank-notif";
export const TIMER_SK = "atomic-rank-timers-v1";

const seed = (o, r) => Object.fromEntries(o.map((x, i) => [key(add(today, x)), { rank: r ? r[i] : null }]));

export function defaultData() {
  return {
    habits: [
      {
        id: "a",
        icon: "📚",
        name: "Đọc sách chuyên sâu",
        type: "ranked",
        criteria: ["10 trang", "20 trang", "30 trang", "60 trang", "90 trang", "120+ trang"],
        logs: seed([-1, -2, -3, -4, -5, -6], [3, 2, 4, 1, 3, 5])
      },
      {
        id: "b",
        icon: "💧",
        name: "Uống đủ 2 lít nước",
        type: "simple",
        criteria: ["", "", "", "", "", ""],
        logs: seed([-2, -3, -4, -5, -9, -10, -11, -12])
      },
      {
        id: "c",
        icon: "💪",
        name: "Tập thể dục",
        type: "simple",
        criteria: ["", "", "", "", "", ""],
        logs: seed([0, -1, -2])
      }
    ],
    globalRest: {},
    careerStartKey: null,
    careerResetHistory: []
  };
}

export function normalizeCareerResetHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.filter(entry =>
    entry &&
    typeof entry.id === "string" &&
    Number.isFinite(entry.at) &&
    isDateKey(entry.startKey) &&
    (entry.previousStartKey === null || isDateKey(entry.previousStartKey)) &&
    Number.isInteger(entry.fromLevel) &&
    entry.fromLevel > 0 &&
    typeof entry.fromTitle === "string" &&
    Number.isFinite(entry.fromXp) &&
    entry.fromXp >= 0 &&
    Number.isFinite(entry.fromMerit) &&
    entry.fromMerit >= 0 &&
    entry.fromMerit <= 100
  ).slice(-5).map(entry => ({
    id: entry.id,
    at: entry.at,
    startKey: entry.startKey,
    previousStartKey: entry.previousStartKey,
    fromLevel: entry.fromLevel,
    fromTitle: entry.fromTitle,
    fromXp: entry.fromXp,
    fromMerit: entry.fromMerit,
    undoneAt: Number.isFinite(entry.undoneAt) ? entry.undoneAt : null
  }));
}

function migrateSixRankData(habits) {
  habits.forEach(h => {
    if (Array.isArray(h.criteria) && h.criteria.length < 6) {
      h.criteria = [...h.criteria, ...Array(6 - h.criteria.length).fill("")];
    }
  });
}

let initialLocalExists = false;
let initialNeedsMigration = false;

export function loadState() {
  try {
    const currentRaw = typeof localStorage !== "undefined" ? localStorage.getItem(SK) : null;
    const legacyRaw = !currentRaw && typeof localStorage !== "undefined" ? localStorage.getItem(LEGACY_SK) : null;
    const raw = currentRaw || legacyRaw;
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw);
    initialLocalExists = true;
    const loaded = Array.isArray(parsed) ? { habits: parsed, globalRest: {} } : {
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      globalRest: parsed.globalRest || {}
    };
    loaded.careerStartKey = isDateKey(parsed?.careerStartKey) ? parsed.careerStartKey : null;
    loaded.careerResetHistory = normalizeCareerResetHistory(parsed?.careerResetHistory);
    if (legacyRaw) {
      migrateSixRankData(loaded.habits);
      initialNeedsMigration = true;
    }
    return loaded;
  } catch {
    return defaultData();
  }
}

export function loadSyncMeta() {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(SYNC_META_KEY) : null;
    if (!raw) return { uid: null, rev: 0, dirty: false };
    const parsed = JSON.parse(raw);
    return {
      uid: typeof parsed?.uid === "string" ? parsed.uid : null,
      rev: Number.isFinite(parsed?.rev) ? parsed.rev : 0,
      dirty: !!parsed?.dirty
    };
  } catch {
    return { uid: null, rev: 0, dirty: false };
  }
}

const initialState = loadState();

export function loadTimers() {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(TIMER_SK) : null;
    if (!raw) return Object.create(null);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return Object.create(null);
    const out = Object.create(null);
    for (const [id, t] of Object.entries(parsed)) {
      if (!t || typeof t !== "object") continue;
      const totalMs = Number(t.totalMs);
      const endAt = Number(t.endAt);
      const leftMs = Number(t.leftMs);
      const paused = !!t.paused;
      const rank = Number.isInteger(t.rank) ? Math.max(1, Math.min(6, t.rank)) : 1;
      if (!Number.isFinite(totalMs) || totalMs <= 0) continue;
      if (paused ? (!Number.isFinite(leftMs) || leftMs <= 0) : !Number.isFinite(endAt)) continue;
      out[id] = {
        totalMs,
        endAt: paused ? 0 : endAt,
        leftMs: paused ? leftMs : Math.max(0, endAt - Date.now()),
        paused,
        rank,
        dateKey: isDateKey(t.dateKey) ? t.dateKey : tk
      };
    }
    return out;
  } catch {
    return Object.create(null);
  }
}

export function saveTimers() {
  try {
    if (typeof localStorage === "undefined") return;
    const clean = {};
    for (const [id, t] of Object.entries(store.timers || {})) {
      if (t) clean[id] = t;
    }
    if (Object.keys(clean).length) localStorage.setItem(TIMER_SK, JSON.stringify(clean));
    else localStorage.removeItem(TIMER_SK);
  } catch { /* ignore storage errors */ }
}

export const store = {
  habits: initialState.habits,
  globalRest: initialState.globalRest,
  careerStartKey: initialState.careerStartKey,
  careerResetHistory: initialState.careerResetHistory,
  localDataExists: initialLocalExists,
  needsStateMigration: initialNeedsMigration,
  applyingCloudState: false,
  syncMeta: loadSyncMeta(),
  last: null,
  listHintWanted: true,
  reminderT: 0,
  inAppTimers: [],
  showOff: false,
  showOffYest: false,
  statsStale: true,
  prewarmT: 0,
  tab: "today",
  onlyDone: false,
  statMo: 0,
  statOpen: null,
  hmSel: Object.create(null),
  wkSel: Object.create(null),
  wkPos: Object.create(null),
  nt: "simple",
  newDiff: 1,
  newImp: 2,
  editDiff: 1,
  editImp: 2,
  newDays: [...ALL_DAYS],
  newMode: "days",
  newWeekly: 3,
  newStreakMode: "day",
  editMode: "days",
  editWeekly: 3,
  editStreakMode: "day",
  newSlot: "",
  editSlot: "",
  newAutoTick: false,
  newAutoTickRank: 1,
  editAutoTick: false,
  editAutoTickRank: 1,
  editingId: null,
  autoTickHabitId: null,
  autoTickDailyOn: false,
  autoTickDailyRank: 1,
  autoTickCountdownRank: 1,
  editDays: [...ALL_DAYS],
  editType: "simple",
  holdIds: new Set(),
  holdTimer: null,
  hmPage: Object.create(null),
  previewLv: null,
  dragState: null,
  sheetCtx: null,
  timers: loadTimers(),
  deferredInstall: null
};

export function stableSerialize(value) {
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stableSerialize(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function syncState() {
  return {
    habits: store.habits,
    globalRest: store.globalRest,
    careerStartKey: store.careerStartKey,
    careerResetHistory: store.careerResetHistory
  };
}

export function saveSyncMeta() {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(store.syncMeta));
  } catch { /* ignore storage errors; saveLocalState reports quota issues */ }
}

export function markLocalDirty() {
  if (store.applyingCloudState) return;
  if (!store.syncMeta.dirty) {
    store.syncMeta.dirty = true;
    saveSyncMeta();
  }
}

let errorHandler = () => {};
export function setErrorNotifier(fn) {
  errorHandler = typeof fn === "function" ? fn : () => {};
}

export function saveLocalState() {
  try {
    localStorage.setItem(SK, JSON.stringify(syncState()));
    store.localDataExists = true;
  } catch (error) {
    errorHandler("Không thể lưu dữ liệu trên thiết bị", error);
  }
}

export const reduceMotion = () => typeof window !== "undefined" && window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

let renderFn = () => {};
let cloudSaveFn = () => {};
let remindersFn = () => {};
let autoTickCheckFn = () => {};

export function setRenderFn(fn) {
  renderFn = typeof fn === "function" ? fn : () => {};
}
export function requestRender() {
  renderFn();
}

export function setScheduleCloudSaveFn(fn) {
  cloudSaveFn = typeof fn === "function" ? fn : () => {};
}
export function requestCloudSave() {
  cloudSaveFn();
}

export function setScheduleRemindersFn(fn) {
  remindersFn = typeof fn === "function" ? fn : () => {};
}
export function requestReminders() {
  remindersFn();
}

export function setAutoTickCheckFn(fn) {
  autoTickCheckFn = typeof fn === "function" ? fn : () => {};
}
export function requestAutoTickCheck() {
  autoTickCheckFn();
}
