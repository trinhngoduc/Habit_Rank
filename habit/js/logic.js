import {
  DAYS, MAX_FREEZES_PER_WEEK, FLAME_AT, FLAME_NAMES, WEEK_FLAME_AT, WEEK_FLAME_NAMES, FLAME_BONUS, RANKS, RANK_XP, DIFF_NAMES, DIFF_XP, IMP_NAMES, IMP_XP, STAMP_MIN_RANK,
  key, add, isDateKey, isValidTimeStr, autoTickTargetTs, today, tk, yk, mondayOf, formatShortDate,
  flameTier, weeklyFlameTier, getLevelAt, maxLvIndexForXp, store
} from "./core.js";

export function habitStartKey(h) {
  const firstLog = Object.keys(h.logs || {}).sort()[0];
  return (isDateKey(h.startDate) && h.startDate) ||
    (isDateKey(h.createdAt) && h.createdAt) ||
    firstLog ||
    tk;
}

export function isScheduled(h, dateObj) {
  if (!Array.isArray(h.days) || h.days.length === 0) return true;
  const days = h.days.filter(day => Number.isInteger(day) && day >= 0 && day < DAYS.length);
  if (!days.length) return true;
  return days.includes((dateObj.getDay() + 6) % 7);
}

// ---- Thói quen theo số lần mỗi tuần (không cố định thứ) ----
export const isWeekly = h => Number.isInteger(h.weekly) && h.weekly >= 1 && h.weekly <= 6;

// ---- Thói quen tính lửa chuỗi theo tuần (gồm lịch linh hoạt hoặc lịch cố định chọn Lửa tuần) ----
export const usesWeeklyFlame = h => isWeekly(h) || h?.streakMode === "week";

// ---- Thuật toán tính điểm & đóng con dấu Rank từ Độ khó + Mức độ quan trọng ----
export function normalizeLevel3(v, fallback = 1) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 3 ? n : fallback;
}

export function rankFromXp(xp) {
  let rank = 1;
  for (let i = 0; i < RANK_XP.length; i++) {
    if (xp >= RANK_XP[i]) rank = i + 1;
  }
  return rank;
}

export function getSimpleHabitScore(hOrDiff, impArg) {
  const isObj = hOrDiff && typeof hOrDiff === "object";
  const diff = normalizeLevel3(isObj ? hOrDiff.difficulty : hOrDiff, 1);
  // Thói quen cũ chưa có trường importance sẽ mặc định mức 2 (Quan trọng) để giữ nguyên điểm XP cũ (20/30/45).
  const imp = normalizeLevel3(isObj ? hOrDiff.importance : impArg, 2);
  const diffXp = DIFF_XP[diff - 1] ?? DIFF_XP[0];
  const impXp = IMP_XP[imp - 1] ?? IMP_XP[1];
  const xp = diffXp + impXp;
  const rank = rankFromXp(xp);
  const stamp = rank >= STAMP_MIN_RANK;
  return {
    diff,
    imp,
    diffName: DIFF_NAMES[diff - 1],
    impName: IMP_NAMES[imp - 1],
    diffXp,
    impXp,
    xp,
    rank,
    rankName: RANKS[rank - 1],
    stamp
  };
}

export function isSkipped(h, k) {
  return !!(h.logs?.[k]?.skipped);
}

export function isDone(h, k) {
  const l = h.logs?.[k];
  return !!(l && !l.frozen && !l.skipped);
}

export function isSelfFrozen(h, k) {
  return !!(h.logs?.[k]?.frozen && !isDone(h, k) && !isSkipped(h, k));
}

function isEffectiveGlobalRest(h, dateObj, k) {
  if (!store.globalRest[k]) return false;
  if (isDone(h, k) || isSkipped(h, k)) return false;
  const startK = habitStartKey(h);
  const weekly = isWeekly(h);
  if (k < startK || (!weekly && !isScheduled(h, dateObj))) return false;

  const mon = mondayOf(dateObj);
  if (weekly) {
    let weekDone = 0;
    for (let i = 0; i < 7; i++) {
      if (isDone(h, key(add(mon, i)))) weekDone++;
    }
    if (weekDone >= (h.weekly || 0)) return false;
  }

  const prevK = key(add(dateObj, -1));
  if (prevK >= startK && isFrozen(h, prevK)) return false;
  if (!weekly) {
    const prevSchedK = adjacentScheduledKey(h, dateObj, -1);
    if (prevSchedK && prevSchedK !== prevK && isFrozen(h, prevSchedK)) return false;
  }

  const nextD = add(dateObj, 1);
  const nextK = key(nextD);
  if (nextK <= tk && isSelfFrozen(h, nextK)) return false;
  if (!weekly) {
    const nextSchedK = adjacentScheduledKey(h, dateObj, 1);
    if (nextSchedK && nextSchedK !== nextK && nextSchedK <= tk && isSelfFrozen(h, nextSchedK)) return false;
  }

  let usedInWeek = 0;
  for (let i = 0; i < 7; i++) {
    const d = add(mon, i);
    const dk = key(d);
    if (dk > tk) break;
    if (dk === k || dk < startK || (!weekly && !isScheduled(h, d)) || isDone(h, dk) || isSkipped(h, dk)) continue;
    if (dk < k ? isFrozen(h, dk) : isSelfFrozen(h, dk)) usedInWeek++;
  }
  return usedInWeek < MAX_FREEZES_PER_WEEK;
}

export function isFrozen(h, k) {
  if (isDone(h, k) || isSkipped(h, k)) return false;
  if (h.logs?.[k]?.frozen) return true;
  if (!store.globalRest[k]) return false;
  const d = new Date(`${k}T00:00:00`);
  if (!Number.isFinite(d.getTime())) return false;
  return isEffectiveGlobalRest(h, d, k);
}

export function weekStats(h, d) {
  const mon = mondayOf(d);
  const startKey = habitStartKey(h);
  let count = 0, avail = 0, frozen = 0;
  for (let i = 0; i < 7; i++) {
    const k = key(add(mon, i));
    if (isDone(h, k)) count++;
    if (k >= startKey) {
      const frz = !isDone(h, k) && !isSkipped(h, k) && isFrozen(h, k);
      if (frz) frozen++;
      else avail++;
    }
  }
  const baseWeekly = h.weekly || 0;
  const reduction = baseWeekly >= 2 ? Math.min(frozen, Math.max(0, baseWeekly - 1)) : 0;
  const rawTarget = Math.max(1, baseWeekly - reduction);
  const target = avail > 0 ? Math.min(avail, rawTarget) : 0;
  const preserved = avail === 0 || (baseWeekly === 1 && frozen > 0);
  return {
    count,
    target,
    baseTarget: avail > 0 ? Math.min(avail, baseWeekly) : 0,
    frozen,
    avail,
    preserved,
    met: target > 0 && count >= target
  };
}

// Hôm nay còn "đến hạn" không? (thói quen tuần hết hạn khi đã đủ số lần hoặc đã bỏ qua hôm nay)
export function isDue(h, d) {
  const k = key(d);
  if (!isWeekly(h)) return isScheduled(h, d) && !isSkipped(h, k);
  if (k < habitStartKey(h)) return false;
  if (isDone(h, k) || isFrozen(h, k)) return true;
  if (isSkipped(h, k)) return false;
  const w = weekStats(h, d);
  return w.target > 0 && w.count < w.target;
}

export function getAutoTickRank(h) {
  if (!h || h.type !== "ranked") return null;
  const n = Number(h.autoTickRank);
  return Number.isInteger(n) && n >= 1 && n <= 6 ? n : 1;
}

export function shouldScheduledAutoTick(h, refDate = today, nowMs = Date.now()) {
  if (!h || !h.autoTick || !isValidTimeStr(h.time)) return false;
  if (!(refDate instanceof Date) || !Number.isFinite(refDate.getTime())) return false;
  const k = key(refDate);
  if (k < habitStartKey(h)) return false;
  if (store.globalRest[k]) return false;
  if (isDone(h, k) || isFrozen(h, k) || isSkipped(h, k)) return false;
  if (h.autoTickDoneKey === k) return false;
  if (isWeekly(h)) {
    const w = weekStats(h, refDate);
    if (!w.target || w.met) return false;
  } else if (!isScheduled(h, refDate)) {
    return false;
  }
  const targetTs = autoTickTargetTs(h.time, refDate);
  if (!Number.isFinite(targetTs)) return false;
  if (Number.isFinite(h.autoTickArmedAt) && targetTs < h.autoTickArmedAt) return false;
  return nowMs >= targetTs;
}

export function adjacentScheduledKey(h, dateObj, dir) {
  const startK = habitStartKey(h);
  for (let step = 1; step <= 14; step++) {
    const d = add(dateObj, dir * step);
    const k = key(d);
    if (dir < 0 && k < startK) return null;
    if (dir > 0 && k > tk) return null;
    if (isScheduled(h, d)) return k;
  }
  return null;
}

// Đếm tổng số ngày nghỉ (tự đóng băng hoặc Nghỉ cả ngày hợp lệ) trong tuần — tối đa 1 ngày/tuần
export function getFreezeCountThisWeek(h, date = today) {
  const monday = mondayOf(date);
  const weekly = isWeekly(h);
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const d = add(monday, i);
    const k = key(d);
    if (k <= tk && (weekly || isScheduled(h, d)) && isFrozen(h, k)) count++;
  }
  return count;
}

export function getGlobalRestCountThisWeek(date = today) {
  const monday = mondayOf(date);
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const k = key(add(monday, i));
    if (k <= tk && store.globalRest[k]) count++;
  }
  return count;
}

export function canFreeze(h, dateStr) {
  const weekly = isWeekly(h);
  const d = new Date(`${dateStr}T00:00:00`);
  if (!Number.isFinite(d.getTime())) return { ok: false, msg: "Ngày không hợp lệ." };
  if (dateStr > tk) return { ok: false, msg: "Không thể đóng băng ngày ở tương lai." };
  const startK = habitStartKey(h);
  if (dateStr < startK) return { ok: false, msg: "Ngày này trước ngày bắt đầu của thói quen." };
  if (!weekly && !isScheduled(h, d)) return { ok: false, msg: "Ngày này không nằm trong lịch hoạt động." };
  if (store.globalRest[dateStr]) return { ok: false, msg: "Ngày này đang bật Nghỉ cả ngày cho mọi thói quen." };
  if (isDone(h, dateStr)) return { ok: false, msg: "Ngày này đã hoàn thành. Hãy bỏ đánh dấu trước nếu muốn chuyển sang nghỉ." };
  if (weekly && !isSelfFrozen(h, dateStr) && weekStats(h, d).met) {
    return { ok: false, msg: "Tuần này đã đủ chỉ tiêu rồi — không cần dùng lượt nghỉ." };
  }

  if (!isSelfFrozen(h, dateStr) && getFreezeCountThisWeek(h, d) >= MAX_FREEZES_PER_WEEK) {
    return { ok: false, msg: `Đã hết lượt nghỉ tuần này (tối đa ${MAX_FREEZES_PER_WEEK} ngày/tuần).` };
  }

  const prevD = add(d, -1);
  const prevK = key(prevD);
  if (prevK >= startK && isFrozen(h, prevK)) {
    return {
      ok: false,
      msg: dateStr === tk
        ? "Hôm qua đã nghỉ rồi! Không thể nghỉ 2 ngày liên tiếp, hãy hoàn thành hôm nay để giữ chuỗi."
        : `Ngày ${formatShortDate(prevK)} liền trước đã nghỉ — không thể nghỉ 2 ngày liên tiếp.`
    };
  }
  if (!weekly) {
    const prevSchedK = adjacentScheduledKey(h, d, -1);
    if (prevSchedK && prevSchedK !== prevK && isFrozen(h, prevSchedK)) {
      return {
        ok: false,
        msg: `Buổi có lịch trước đó (${formatShortDate(prevSchedK)}) đã nghỉ — không thể nghỉ 2 buổi liên tiếp.`
      };
    }
  }

  const nextD = add(d, 1);
  const nextK = key(nextD);
  if (nextK <= tk && isFrozen(h, nextK)) {
    return {
      ok: false,
      msg: `Ngày hôm sau (${formatShortDate(nextK)}) đã nghỉ — không thể nghỉ 2 ngày liên tiếp.`
    };
  }
  if (!weekly) {
    const nextSchedK = adjacentScheduledKey(h, d, 1);
    if (nextSchedK && nextSchedK !== nextK && nextSchedK <= tk && isFrozen(h, nextSchedK)) {
      return {
        ok: false,
        msg: `Buổi có lịch tiếp theo (${formatShortDate(nextSchedK)}) đã nghỉ — không thể nghỉ 2 buổi liên tiếp.`
      };
    }
  }

  return { ok: true };
}

function isHabitEligibleForGlobalRest(h, date, k) {
  const startK = habitStartKey(h);
  const weekly = isWeekly(h);
  if (k < startK || (!weekly && !isScheduled(h, date)) || isDone(h, k) || isSkipped(h, k)) return false;
  if (weekly && weekStats(h, date).met) return false;
  if (isSelfFrozen(h, k)) return false;

  const prevK = key(add(date, -1));
  if (prevK >= startK && isFrozen(h, prevK)) return false;
  if (!weekly) {
    const prevSchedK = adjacentScheduledKey(h, date, -1);
    if (prevSchedK && prevSchedK !== prevK && isFrozen(h, prevSchedK)) return false;
  }

  const nextK = key(add(date, 1));
  if (nextK <= tk && isFrozen(h, nextK)) return false;
  if (!weekly) {
    const nextSchedK = adjacentScheduledKey(h, date, 1);
    if (nextSchedK && nextSchedK !== nextK && nextSchedK <= tk && isFrozen(h, nextSchedK)) return false;
  }

  const mon = mondayOf(date);
  let usedInWeek = 0;
  for (let i = 0; i < 7; i++) {
    const d = add(mon, i);
    const dk = key(d);
    if (dk > tk) break;
    if (dk === k || dk < startK || (!weekly && !isScheduled(h, d)) || isDone(h, dk) || isSkipped(h, dk)) continue;
    if (isFrozen(h, dk)) usedInWeek++;
  }
  return usedInWeek < MAX_FREEZES_PER_WEEK;
}

// Nghỉ cả ngày: áp dụng cho mọi thói quen còn lượt nghỉ; chỉ khóa khi thói quen nào cũng đã hết lượt hoặc vừa nghỉ buổi liền kề
export function canGlobalRest(date = today) {
  const k = key(date);
  if (k > tk) return { ok: false, msg: "Không thể nghỉ ngày ở tương lai." };

  const scheduled = store.habits.filter(h => {
    const startK = habitStartKey(h);
    if (k < startK || isDone(h, k) || isSkipped(h, k)) return false;
    if (isWeekly(h)) return !weekStats(h, date).met;
    return isScheduled(h, date);
  });
  if (!scheduled.length) {
    return { ok: false, msg: "Không có thói quen theo lịch nào cần nghỉ trong ngày này." };
  }

  const eligible = [];
  const skippedHabits = [];
  for (const h of scheduled) {
    if (isHabitEligibleForGlobalRest(h, date, k)) eligible.push(h);
    else skippedHabits.push(h);
  }

  if (!eligible.length) {
    return {
      ok: false,
      msg: `Mọi thói quen đều đã hết ${MAX_FREEZES_PER_WEEK} lượt nghỉ tuần này hoặc vừa nghỉ buổi liền kề.`
    };
  }
  return { ok: true, eligibleCount: eligible.length, skippedHabits };
}

// Cảnh báo khi thói quen đã nghỉ hoặc bỏ lỡ liên tiếp 1+ buổi có lịch trước hôm nay
export function getCardRestWarning(h) {
  if (isWeekly(h)) return null;
  const startK = habitStartKey(h);
  if (tk < startK || !isScheduled(h, today)) return null;
  if (isDone(h, tk) || isFrozen(h, tk) || isSkipped(h, tk)) return null;

  let count = 0;
  let freezeDays = 0;
  let prevFrozen = false;
  let prevKey = null;

  for (let step = 1; step <= 90; step++) {
    const d = add(today, -step);
    const k = key(d);
    if (k < startK) break;
    if (!isScheduled(h, d)) continue;
    if (isDone(h, k) || isSkipped(h, k)) break;

    count++;
    const fz = isFrozen(h, k);
    if (fz) freezeDays++;
    if (count === 1) {
      prevKey = k;
      prevFrozen = fz;
    }
  }

  if (count < 1) return null;
  return { count, freezeDays, prevFrozen, prevKey };
}

// Thống kê 1 tuần (T2–CN) cho thói quen cố định ngày nhưng tính lửa theo tuần
export function fixedWeekFlameStats(h, d) {
  const mon = mondayOf(d);
  const startKey = habitStartKey(h);
  let count = 0, due = 0, frozen = 0;
  for (let i = 0; i < 7; i++) {
    const day = add(mon, i);
    const k = key(day);
    if (k < startKey || !isScheduled(h, day)) continue;
    if (isDone(h, k)) {
      count++;
      due++;
    } else if (isSkipped(h, k)) {
      continue;
    } else if (isFrozen(h, k)) {
      frozen++;
      due++;
    } else {
      due++;
    }
  }
  if (due === 0) {
    return { count, target: 0, due: 0, frozen, met: false, preserved: true };
  }
  const target = frozen > 0 && due >= 2 ? due - 1 : due;
  const met = count >= target;
  const preserved = !met && frozen > 0 && due === 1;
  return { count, target, due, frozen, met, preserved };
}

// Chuỗi của thói quen tại từng ngày đã tick (để tính thưởng lửa)
export function streakByDay(h) {
  const map = {};
  let cur = 0;
  const first = Object.keys(h.logs || {}).sort()[0];
  let startKey = habitStartKey(h);
  if (first && first < startKey) startKey = first;
  if (usesWeeklyFlame(h)) {
    const flex = isWeekly(h);
    let weekChain = 0;
    let mon = mondayOf(new Date(startKey + "T00:00:00"));
    while (mon <= today) {
      const ws = flex ? weekStats(h, mon) : fixedWeekFlameStats(h, mon);
      let running = 0;
      for (let i = 0; i < 7; i++) {
        const day = add(mon, i);
        if (day > today) break;
        const k = key(day);
        if ((flex || isScheduled(h, day)) && isDone(h, k)) {
          running++;
          map[k] = ws.target > 0 && running >= ws.target ? weekChain + 1 : weekChain;
        }
      }
      const isCurrent = add(mon, 6) >= today;
      if (ws.met) weekChain++;
      else if (!isCurrent && !ws.preserved) weekChain = 0;
      mon = add(mon, 7);
    }
    return map;
  }
  let d = new Date(startKey + "T00:00:00");
  while (d <= today) {
    const k = key(d);
    if (isScheduled(h, d)) {
      if (isDone(h, k)) { cur++; map[k] = cur; }
      else if (isFrozen(h, k) || isSkipped(h, k)) { /* giữ nguyên chuỗi */ }
      else if (k < tk) cur = 0;
    }
    d = add(d, 1);
  }
  return map;
}

// Thói quen theo tuần: chuỗi tính theo số tuần liên tiếp đạt chỉ tiêu; ngày nghỉ tuần sẽ giảm 1 buổi (với mục tiêu >=2) hoặc bảo lưu chuỗi (1 buổi/tuần).
export function calcWeekly(h) {
  const startKey = habitStartKey(h);
  let chain = 0, best = 0;
  let mon = mondayOf(new Date(startKey + "T00:00:00"));
  while (mon <= today) {
    const ws = weekStats(h, mon);
    const isCurrent = add(mon, 6) >= today;
    if (ws.met) {
      chain++;
      if (chain > best) best = chain;
    } else if (!isCurrent && !ws.preserved) {
      chain = 0;
    }
    mon = add(mon, 7);
  }
  return { cur: chain, best, missed: false, missedKey: null, weekly: true, unit: "week" };
}

// Thói quen cố định ngày nhưng chọn Lửa tuần: hoàn thành đủ lịch trong tuần để giữ và tăng chuỗi tuần.
export function calcFixedWeeklyFlame(h) {
  const first = Object.keys(h.logs || {}).sort()[0];
  let startKey = habitStartKey(h);
  if (first && first < startKey) startKey = first;
  let chain = 0, best = 0;
  let mon = mondayOf(new Date(startKey + "T00:00:00"));
  while (mon <= today) {
    const ws = fixedWeekFlameStats(h, mon);
    const isCurrent = add(mon, 6) >= today;
    if (ws.met) {
      chain++;
      if (chain > best) best = chain;
    } else if (!isCurrent && !ws.preserved) {
      chain = 0;
    }
    mon = add(mon, 7);
  }
  return { cur: chain, best, missed: false, missedKey: null, weekly: true, fixedWeekly: true, unit: "week" };
}

export function calc(h) {
  if (isWeekly(h)) return calcWeekly(h);
  if (h?.streakMode === "week") return calcFixedWeeklyFlame(h);
  const startK = habitStartKey(h);
  const firstLog = Object.keys(h.logs || {}).sort()[0];
  let iterStart = startK;
  if (firstLog && firstLog < iterStart) iterStart = firstLog;

  let run = 0;
  let best = 0;
  let d = new Date(`${iterStart}T00:00:00`);
  if (!Number.isFinite(d.getTime()) || d > today) d = new Date(today);

  while (d <= today) {
    const k = key(d);
    if (isScheduled(h, d)) {
      if (isDone(h, k)) {
        run++;
        if (run > best) best = run;
      } else if (isFrozen(h, k) || isSkipped(h, k)) {
        // Bảo lưu chuỗi khi nghỉ hoặc bỏ qua
      } else if (k < tk) {
        run = 0;
      }
    }
    d = add(d, 1);
  }

  const cur = run;
  const prevSchedK = adjacentScheduledKey(h, today, -1);
  const hasHistory = Object.keys(h.logs || {}).some(k =>
    k < tk && isDone(h, k) && isScheduled(h, new Date(`${k}T00:00:00`))
  );
  const missed = Boolean(
    prevSchedK &&
    prevSchedK >= startK &&
    isScheduled(h, today) &&
    !isDone(h, prevSchedK) &&
    !isFrozen(h, prevSchedK) &&
    !isSkipped(h, prevSchedK) &&
    !isDone(h, tk) &&
    !isFrozen(h, tk) &&
    !isSkipped(h, tk) &&
    hasHistory
  );
  return { cur, best, missed, missedKey: missed ? prevSchedK : null };
}

export function calcCareer() {
  const habits = store.habits;
  if (!habits.length) {
    return {
      xp: 0,
      merit: 80,
      accused: false,
      rusted: false,
      promoLocked: false,
      multiplier: 1,
      info: getLevelAt(0)
    };
  }

  let minKey = tk;
  const habitStarts = new Map();
  habits.forEach(h => {
    const startKey = habitStartKey(h);
    habitStarts.set(h.id, startKey);
    if (startKey < minKey) minKey = startKey;
  });
  Object.keys(store.globalRest).forEach(k => { if (k < minKey) minKey = k; });
  if (store.careerStartKey && store.careerStartKey > minKey) minKey = store.careerStartKey;

  let xp = 0;
  let merit = 80;
  let unlockedIdx = 0;
  let prevMissedAll = false;
  const streakMaps = new Map(habits.map(h => [h.id, streakByDay(h)]));

  let d = new Date(minKey + "T00:00:00");
  while (d <= today) {
    const k = key(d);
    const isPast = k < tk;
    let active = 0, doneCount = 0, baseGain = 0;

    habits.forEach(h => {
      if (k < habitStarts.get(h.id)) return;
      if (isWeekly(h)) {
        if (isDone(h, k)) {
          active++;
          doneCount++;
          const r = h.type === "ranked" ? (h.logs[k].rank || 1) : 1;
          const one = h.type === "ranked" ? (RANK_XP[r - 1] || 10) : getSimpleHabitScore(h).xp;
          const ft = weeklyFlameTier(streakMaps.get(h.id)?.[k] || 0);
          baseGain += one * (1 + (FLAME_BONUS[ft] || 0));
        } else if (isPast && d.getDay() === 0) {
          const ws = weekStats(h, d);
          if (!ws.preserved && ws.target > ws.count) active += ws.target - ws.count;
        }
        return;
      }
      if (!isScheduled(h, d)) return;
      const done = isDone(h, k);
      if ((isFrozen(h, k) || isSkipped(h, k)) && !done) return;
      active++;

      if (done) {
        doneCount++;
        const r = h.type === "ranked" ? (h.logs[k].rank || 1) : 1;
        const one = h.type === "ranked" ? (RANK_XP[r - 1] || 10) : getSimpleHabitScore(h).xp;
        const st = streakMaps.get(h.id)?.[k] || 0;
        const ft = usesWeeklyFlame(h) ? weeklyFlameTier(st) : flameTier(st || 1);
        baseGain += one * (1 + (FLAME_BONUS[ft] || 0));
      }
    });

    if (active > 0) {
      const dayRate = doneCount / active;
      if (doneCount === active && !store.globalRest[k]) baseGain += 15;

      const multiplier = merit >= 85 ? 1.25 : merit >= 60 ? 1.0 : merit >= 35 ? 0.85 : 0.70;
      xp += Math.round(baseGain * multiplier);

      if (isPast || doneCount > 0) {
        const missedAll = doneCount === 0;
        const alpha = isPast && missedAll && prevMissedAll ? 0.30 : 0.15;
        const targetMerit = dayRate * 100;
        if (isPast || targetMerit > merit) {
          merit = merit * (1 - alpha) + targetMerit * alpha;
        }
        if (isPast) prevMissedAll = missedAll;
      }

      if (Math.round(merit) >= 60) {
        const targetIdx = maxLvIndexForXp(xp);
        if (targetIdx > unlockedIdx) unlockedIdx = targetIdx;
      }
    } else if (isPast) {
      prevMissedAll = false;
    }
    d = add(d, 1);
  }

  const finalMerit = Math.round(Math.max(0, Math.min(100, merit)));
  const finalMult = finalMerit >= 85 ? 1.25 : finalMerit >= 60 ? 1.0 : finalMerit >= 35 ? 0.85 : 0.70;
  const targetIdxNow = maxLvIndexForXp(xp);
  const promoLocked = targetIdxNow > unlockedIdx && finalMerit < 60;

  return {
    xp,
    merit: finalMerit,
    accused: finalMerit < 35,
    rusted: finalMerit < 50,
    promoLocked,
    multiplier: finalMult,
    info: getLevelAt(unlockedIdx)
  };
}

export const bestRank = h => Math.max(0, ...Object.values(h.logs || {}).map(l => (!l.frozen && !l.skipped && l.rank) ? l.rank : 0));

export function monthInfo(off) {
  const first = new Date(today.getFullYear(), today.getMonth() + off, 1);
  const y = first.getFullYear(), mo = first.getMonth();
  const dim = new Date(y, mo + 1, 0).getDate();
  return { y, mo, dim, first, upto: off === 0 ? today.getDate() : dim };
}

// Tổng hợp mọi thói quen trong một tháng (ngày hôm nay chưa xong thì chưa tính là bỏ lỡ)
export function monthAgg(off) {
  const m = monthInfo(off);
  const habits = store.habits;
  const starts = new Map(habits.map(h => [h.id, habitStartKey(h)]));
  const days = [];
  const wd = Array.from({ length: 7 }, () => ({ d: 0, a: 0 }));
  let done = 0, due = 0, perfect = 0;
  for (let dd = 1; dd <= m.upto; dd++) {
    const dt = new Date(m.y, m.mo, dd), k = key(dt);
    let a = 0, x = 0, fz = 0;
    habits.forEach(h => {
      if (k < starts.get(h.id)) return;
      const dn = isDone(h, k);
      if (isWeekly(h)) {
        if (dn) { a++; x++; }
        else if (isFrozen(h, k)) { fz++; }
        return;
      }
      if (!isScheduled(h, dt)) return;
      if (!dn && (isFrozen(h, k) || isSkipped(h, k))) { if (isFrozen(h, k)) fz++; return; }
      if (!dn && k === tk) return;
      a++;
      if (dn) x++;
    });
    days[dd] = { a, x, fz, rest: Boolean(store.globalRest[k] && a === 0) };
    done += x; due += a;
    if (a > 0 && x === a) perfect++;
    const w = (dt.getDay() + 6) % 7;
    wd[w].d += x; wd[w].a += a;
  }
  return { m, days, wd, done, due, perfect, rate: due ? done / due : null };
}

// Số liệu một thói quen trong một tháng
export function habitMonth(h, off) {
  const m = monthInfo(off), start = habitStartKey(h), rk = h.type === "ranked";
  let done = 0, due = 0, best = 0, elapsed = 0;
  for (let dd = 1; dd <= m.upto; dd++) {
    const dt = new Date(m.y, m.mo, dd), k = key(dt);
    const dn = isDone(h, k);
    if (dn) { done++; if (rk) best = Math.max(best, h.logs[k].rank || 0); }
    if (k < start) continue;
    if (isWeekly(h)) {
      if (!isFrozen(h, k)) elapsed++;
      continue;
    }
    elapsed++;
    if (!isScheduled(h, dt)) continue;
    if (!dn && (isFrozen(h, k) || isSkipped(h, k) || k === tk)) continue;
    due++;
  }
  if (isWeekly(h)) due = elapsed ? Math.max(1, Math.round((h.weekly * elapsed) / 7)) : 0;
  return { done, due, best, rate: due ? Math.min(1, done / due) : null };
}

export function habitScheduleLabel(h) {
  if (isWeekly(h)) return `${h.weekly}×/tuần · linh hoạt`;
  if (!Array.isArray(h.days) || h.days.length === 0 || h.days.length === 7) return "Hằng ngày";
  return h.days.map(i => DAYS[i]).join(", ");
}

export function formatCountdownVi(ms) {
  const totalMin = Math.max(0, Math.ceil(ms / 60000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d >= 1) return h > 0 ? `${d}n ${h}g` : `${d} ngày`;
  if (h >= 1) return m > 0 ? `${h}g ${String(m).padStart(2, "0")}p` : `${h}g`;
  return `${Math.max(1, m)}p`;
}

// Tính danh sách thói quen đang có nguy cơ đứt chuỗi (tối ưu Loss Aversion + Zeigarnik + Next Milestone)
export function getStreakRescueState(nowMs = Date.now(), options = {}) {
  const forceAll = !!options.forceAll;
  const now = new Date(nowMs);
  const hr = now.getHours();
  const dayIdx = (now.getDay() + 6) % 7; // 0=T2..6=CN
  const midnightMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0).getTime();
  const sundayEndMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (7 - dayIdx), 0, 0, 0, 0).getTime();
  const leftDayMs = Math.max(0, midnightMs - nowMs);
  const leftWeekMs = Math.max(0, sundayEndMs - nowMs);
  const rankOrder = { critical: 0, high: 1, warn: 2 };
  const items = [];

  if (store.globalRest[tk]) {
    return { items: [], urgency: "none", leftMs: leftDayMs, countdown: formatCountdownVi(leftDayMs), maxStreak: 0 };
  }

  for (const h of store.habits || []) {
    if (tk < habitStartKey(h)) continue;
    if (isDone(h, tk) || isFrozen(h, tk) || isSkipped(h, tk)) continue;
    const s = calc(h);
    if (!s || s.cur < 1) continue;

    const weekly = usesWeeklyFlame(h);
    let urgency = "";
    let leftMs = leftDayMs;
    let remainingSessions = 1;
    let subMeta = "";

    if (weekly) {
      const ws = isWeekly(h) ? weekStats(h, today) : fixedWeekFlameStats(h, today);
      if (ws.met || ws.preserved || ws.target <= 0) continue;
      remainingSessions = Math.max(0, ws.target - ws.count);
      const daysLeftIncl = 7 - dayIdx;
      const mustActNow = daysLeftIncl <= remainingSessions;
      const weekendHeadsUp = dayIdx >= 5 && remainingSessions > 0;
      if (!forceAll && !mustActNow && !weekendHeadsUp) continue;
      leftMs = leftWeekMs;
      if ((dayIdx === 6 && leftWeekMs <= 4 * 3600e3) || (mustActNow && leftDayMs <= 3 * 3600e3)) {
        urgency = "critical";
      } else if (mustActNow || dayIdx === 6) {
        urgency = "high";
      } else {
        urgency = "warn";
      }
      subMeta = `Còn ${remainingSessions} buổi tuần này`;
    } else {
      if (!isScheduled(h, today)) continue;
      const show = forceAll || s.cur >= 14 || (s.cur >= 3 && hr >= 15) || (s.cur >= 1 && hr >= 19);
      if (!show) continue;
      if (leftDayMs <= 2 * 3600e3 && s.cur >= 2) urgency = "critical";
      else if (leftDayMs <= 5 * 3600e3 || (s.cur >= 7 && hr >= 17)) urgency = "high";
      else urgency = "warn";
    }

    const thresholds = weekly ? WEEK_FLAME_AT : FLAME_AT;
    const names = weekly ? WEEK_FLAME_NAMES : FLAME_NAMES;
    const unit = weekly ? "tuần" : "ngày";
    const nextIdx = thresholds.findIndex(v => v > s.cur);
    const nextTarget = nextIdx >= 0 ? thresholds[nextIdx] : 0;
    const nextName = nextIdx >= 0 ? names[nextIdx] : "";
    let milestoneHint = "";
    if (s.cur >= 3 && s.cur === s.best) {
      milestoneHint = `Làm để lập kỷ lục ${s.best + 1} ${unit}`;
    } else if (nextTarget && nextTarget - s.cur <= (weekly ? 2 : 7)) {
      milestoneHint = `Cách ${nextName} ${nextTarget - s.cur} ${unit}`;
    } else if (s.best > s.cur && s.best - s.cur <= (weekly ? 1 : 3)) {
      milestoneHint = `Cách kỷ lục ${s.best - s.cur} ${unit}`;
    }

    const minCue = h.type === "ranked"
      ? (Array.isArray(h.criteria) && h.criteria[0] ? String(h.criteria[0]).trim() : "")
      : (typeof h.note === "string" ? h.note.trim() : "");

    const freezeChk = canFreeze(h, tk);
    items.push({
      h,
      id: h.id,
      name: h.name,
      icon: h.icon || "✨",
      streak: s.cur,
      best: s.best,
      unit,
      weekly,
      ranked: h.type === "ranked",
      urgency,
      leftMs,
      countdown: formatCountdownVi(leftMs),
      remainingSessions,
      subMeta,
      milestoneHint,
      minCue,
      canFreeze: !!freezeChk.ok
    });
  }

  items.sort((a, b) => rankOrder[a.urgency] - rankOrder[b.urgency] || b.streak - a.streak || a.leftMs - b.leftMs);
  if (!items.length) {
    return { items: [], urgency: "none", leftMs: leftDayMs, countdown: formatCountdownVi(leftDayMs), maxStreak: 0 };
  }
  const top = items[0];
  const minLeftMs = Math.min(...items.map(x => x.leftMs));
  return {
    items,
    urgency: top.urgency,
    leftMs: minLeftMs,
    countdown: formatCountdownVi(minLeftMs),
    maxStreak: Math.max(...items.map(x => x.streak)),
    top
  };
}
