import {
  DAYS, MAX_FREEZES_PER_WEEK, FLAME_BONUS, RANK_XP, DIFF_XP,
  key, add, isDateKey, today, tk, yk, mondayOf, formatShortDate,
  flameTier, getLevelAt, maxLvIndexForXp, store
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
  if (isWeekly(h) || isDone(h, k) || isSkipped(h, k)) return false;
  const startK = habitStartKey(h);
  if (k < startK || !isScheduled(h, dateObj)) return false;

  const prevK = key(add(dateObj, -1));
  if (prevK >= startK && (isSelfFrozen(h, prevK) || store.globalRest[prevK])) return false;
  const prevSchedK = adjacentScheduledKey(h, dateObj, -1);
  if (prevSchedK && prevSchedK !== prevK && (isSelfFrozen(h, prevSchedK) || store.globalRest[prevSchedK])) return false;

  const nextD = add(dateObj, 1);
  const nextK = key(nextD);
  if (nextK <= tk && isSelfFrozen(h, nextK)) return false;
  const nextSchedK = adjacentScheduledKey(h, dateObj, 1);
  if (nextSchedK && nextSchedK !== nextK && nextSchedK <= tk && isSelfFrozen(h, nextSchedK)) return false;

  const mon = mondayOf(dateObj);
  let priorInWeek = 0;
  for (let i = 0; i < 7; i++) {
    const d = add(mon, i);
    const dk = key(d);
    if (dk >= k) break;
    if (dk < startK || !isScheduled(h, d) || isDone(h, dk) || isSkipped(h, dk)) continue;
    if (isSelfFrozen(h, dk) || store.globalRest[dk]) priorInWeek++;
  }
  return priorInWeek < MAX_FREEZES_PER_WEEK;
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
  let count = 0, avail = 0;
  for (let i = 0; i < 7; i++) {
    const k = key(add(mon, i));
    if (isDone(h, k)) count++;
    if (k >= startKey && !store.globalRest[k]) avail++;
  }
  const target = Math.min(h.weekly || 0, avail);
  return { count, target, met: target > 0 && count >= target };
}

// Hôm nay còn "đến hạn" không? (thói quen tuần hết hạn khi đã đủ số lần hoặc đã bỏ qua hôm nay)
export function isDue(h, d) {
  const k = key(d);
  if (!isWeekly(h)) return isScheduled(h, d) && !isSkipped(h, k);
  if (k < habitStartKey(h)) return false;
  if (isDone(h, k)) return true;
  if (isSkipped(h, k)) return false;
  const w = weekStats(h, d);
  return w.target > 0 && w.count < w.target;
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
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const d = add(monday, i);
    const k = key(d);
    if (k <= tk && isScheduled(h, d) && isFrozen(h, k)) count++;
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
  if (isWeekly(h)) return { ok: false, msg: "Thói quen theo tuần không cần đóng băng: dùng nút \"Bỏ qua\" nếu hôm nay chưa làm." };
  const d = new Date(`${dateStr}T00:00:00`);
  if (!Number.isFinite(d.getTime())) return { ok: false, msg: "Ngày không hợp lệ." };
  if (dateStr > tk) return { ok: false, msg: "Không thể đóng băng ngày ở tương lai." };
  const startK = habitStartKey(h);
  if (dateStr < startK) return { ok: false, msg: "Ngày này trước ngày bắt đầu của thói quen." };
  if (!isScheduled(h, d)) return { ok: false, msg: "Ngày này không nằm trong lịch hoạt động." };
  if (store.globalRest[dateStr]) return { ok: false, msg: "Ngày này đang bật Nghỉ cả ngày cho mọi thói quen." };
  if (isDone(h, dateStr)) return { ok: false, msg: "Ngày này đã hoàn thành. Hãy bỏ đánh dấu trước nếu muốn chuyển sang nghỉ." };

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
  const prevSchedK = adjacentScheduledKey(h, d, -1);
  if (prevSchedK && prevSchedK !== prevK && isFrozen(h, prevSchedK)) {
    return {
      ok: false,
      msg: `Buổi có lịch trước đó (${formatShortDate(prevSchedK)}) đã nghỉ — không thể nghỉ 2 buổi liên tiếp.`
    };
  }

  const nextD = add(d, 1);
  const nextK = key(nextD);
  if (nextK <= tk && isFrozen(h, nextK)) {
    return {
      ok: false,
      msg: `Ngày hôm sau (${formatShortDate(nextK)}) đã nghỉ — không thể nghỉ 2 ngày liên tiếp.`
    };
  }
  const nextSchedK = adjacentScheduledKey(h, d, 1);
  if (nextSchedK && nextSchedK !== nextK && nextSchedK <= tk && isFrozen(h, nextSchedK)) {
    return {
      ok: false,
      msg: `Buổi có lịch tiếp theo (${formatShortDate(nextSchedK)}) đã nghỉ — không thể nghỉ 2 buổi liên tiếp.`
    };
  }

  return { ok: true };
}

// Nghỉ cả ngày: tối đa 1 lần/tuần, không nghỉ 2 ngày liên tiếp, và không áp cho thói quen đã nghỉ hôm trước hoặc đã dùng hết lượt nghỉ tuần
export function canGlobalRest(date = today) {
  const k = key(date);
  if (k > tk) return { ok: false, msg: "Không thể nghỉ ngày ở tương lai." };
  const prevK = key(add(date, -1));
  const nextK = key(add(date, 1));
  if (store.globalRest[prevK]) return { ok: false, msg: `Ngày ${formatShortDate(prevK)} đã nghỉ cả ngày rồi — không thể nghỉ 2 ngày liên tiếp.` };
  if (store.globalRest[nextK]) return { ok: false, msg: `Ngày ${formatShortDate(nextK)} đã nghỉ cả ngày — không thể nghỉ 2 ngày liên tiếp.` };
  if (!store.globalRest[k] && getGlobalRestCountThisWeek(date) >= MAX_FREEZES_PER_WEEK) {
    return { ok: false, msg: `Tuần này đã dùng hết ${MAX_FREEZES_PER_WEEK} ngày Nghỉ cả ngày.` };
  }

  for (const h of store.habits) {
    const startK = habitStartKey(h);
    if (isWeekly(h) || k < startK || !isScheduled(h, date) || isDone(h, k) || isSkipped(h, k)) continue;
    if (prevK >= startK && isFrozen(h, prevK)) {
      return { ok: false, msg: `"${h.name}" đã nghỉ ${prevK === yk ? "hôm qua" : formatShortDate(prevK)} rồi — không thể bật Nghỉ cả ngày.` };
    }
    const prevSchedK = adjacentScheduledKey(h, date, -1);
    if (prevSchedK && prevSchedK !== prevK && isFrozen(h, prevSchedK)) {
      return { ok: false, msg: `"${h.name}" đã nghỉ buổi trước (${formatShortDate(prevSchedK)}) — không thể bật Nghỉ cả ngày.` };
    }
    if (nextK <= tk && isFrozen(h, nextK)) {
      return { ok: false, msg: `"${h.name}" đã nghỉ ngày ${formatShortDate(nextK)} — không thể bật Nghỉ cả ngày liền trước.` };
    }
    const nextSchedK = adjacentScheduledKey(h, date, 1);
    if (nextSchedK && nextSchedK !== nextK && nextSchedK <= tk && isFrozen(h, nextSchedK)) {
      return { ok: false, msg: `"${h.name}" đã nghỉ buổi sau (${formatShortDate(nextSchedK)}) — không thể bật Nghỉ cả ngày.` };
    }
    if (getFreezeCountThisWeek(h, date) >= MAX_FREEZES_PER_WEEK) {
      return { ok: false, msg: `"${h.name}" đã dùng hết ${MAX_FREEZES_PER_WEEK} ngày nghỉ tuần này — không thể bật Nghỉ cả ngày.` };
    }
  }
  return { ok: true };
}

// Cảnh báo khi thói quen đã nghỉ hoặc bỏ lỡ liên tiếp 1+ buổi có lịch trước hôm nay
export function getCardRestWarning(h) {
  if (isWeekly(h) || store.globalRest[tk]) return null;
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

// Chuỗi của thói quen tại từng ngày đã tick (để tính thưởng lửa)
export function streakByDay(h) {
  const map = {};
  let cur = 0;
  const first = Object.keys(h.logs || {}).sort()[0];
  let startKey = habitStartKey(h);
  if (first && first < startKey) startKey = first;
  if (isWeekly(h)) {
    let chain = 0;
    let mon = mondayOf(new Date(startKey + "T00:00:00"));
    while (mon <= today) {
      const ws = weekStats(h, mon);
      let running = 0;
      for (let i = 0; i < 7; i++) {
        const day = add(mon, i);
        if (day > today) break;
        const k = key(day);
        if (isDone(h, k)) { running++; map[k] = chain + running; }
      }
      const isCurrent = add(mon, 6) >= today;
      if (ws.target > 0) {
        if (ws.count >= ws.target) chain += ws.count;
        else if (!isCurrent) chain = 0;
      }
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

// Thói quen theo tuần: mỗi lần tích = 1 lửa. Tuần thiếu chỉ tiêu thì chuỗi về 0.
export function calcWeekly(h) {
  const startKey = habitStartKey(h);
  let chain = 0, best = 0;
  let mon = mondayOf(new Date(startKey + "T00:00:00"));
  while (mon <= today) {
    const ws = weekStats(h, mon);
    const isCurrent = add(mon, 6) >= today;
    if (ws.target > 0) {
      if (ws.count >= ws.target || isCurrent) chain += ws.count;
      else chain = 0;
      if (chain > best) best = chain;
    }
    mon = add(mon, 7);
  }
  return { cur: chain, best, missed: false, missedKey: null, weekly: true };
}

export function calc(h) {
  if (isWeekly(h)) return calcWeekly(h);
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
    if (store.globalRest[k]) {
      prevMissedAll = false;
      d = add(d, 1);
      continue;
    }
    const isPast = k < tk;
    let active = 0, doneCount = 0, baseGain = 0;

    habits.forEach(h => {
      if (k < habitStarts.get(h.id)) return;
      if (isWeekly(h)) {
        if (isDone(h, k)) {
          active++;
          doneCount++;
          const r = h.type === "ranked" ? (h.logs[k].rank || 1) : 1;
          const one = h.type === "ranked" ? (RANK_XP[r - 1] || 10) : (DIFF_XP[(h.difficulty || 1) - 1] || 10);
          baseGain += one * (1 + (FLAME_BONUS[flameTier(streakMaps.get(h.id)?.[k] || 0)] || 0));
        } else if (isPast && d.getDay() === 0) {
          const ws = weekStats(h, d);
          if (ws.target > ws.count) active += ws.target - ws.count;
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
        const one = h.type === "ranked" ? (RANK_XP[r - 1] || 10) : (DIFF_XP[(h.difficulty || 1) - 1] || 10);
        const st = streakMaps.get(h.id)?.[k] || 1;
        baseGain += one * (1 + (FLAME_BONUS[flameTier(st)] || 0));
      }
    });

    if (active > 0) {
      const dayRate = doneCount / active;
      if (doneCount === active) baseGain += 15;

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
    if (!store.globalRest[k]) {
      habits.forEach(h => {
        if (k < starts.get(h.id)) return;
        const dn = isDone(h, k);
        if (isWeekly(h)) { if (dn) { a++; x++; } return; }
        if (!isScheduled(h, dt)) return;
        if (!dn && (isFrozen(h, k) || isSkipped(h, k))) { if (isFrozen(h, k)) fz++; return; }
        if (!dn && k === tk) return;
        a++;
        if (dn) x++;
      });
    }
    days[dd] = { a, x, fz, rest: !!store.globalRest[k] };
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
    if (k < start || store.globalRest[k]) continue;
    elapsed++;
    if (isWeekly(h) || !isScheduled(h, dt)) continue;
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
