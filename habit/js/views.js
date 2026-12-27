import {
  RANKS, DAYS, RANK_XP, FLAME_NAMES, WEEK_FLAME_NAMES, FLAME_BONUS, EMBLEM_NAMES, NOTIF_KEY,
  SLOTS, WD_FULL, $, key, add, escapeHtml, formatTimerMs, isValidTimeStr, today, tk, yesterday, yk, week, mondayOf,
  formatShortDate, bonusTxt, flameTier, weeklyFlameTier, slotOf, titleIndexOf, getLevelAt,
  reduceMotion, store, saveLocalState, requestReminders
} from "./core.js";
import {
  FROST, MENU_DOTS, MENU_SKIP, MENU_EDIT, MENU_TIMER, AUTO_CLOCK_ICON, MENU_TRASH,
  WARN_TRIANGLE, WARN_TRIANGLE_BG, sh, EMPTY, flameSvg, weeklyFlameSvg, tierCrestSvg, crestDeco, heroDivider, heroOrnaments
} from "./svg.js";
import {
  habitStartKey, isScheduled, isWeekly, usesWeeklyFlame, fixedWeekFlameStats, getSimpleHabitScore, isSkipped, isDone, isSelfFrozen,
  isFrozen, weekStats, isDue, getAutoTickRank, canFreeze, canGlobalRest, getCardRestWarning, getStreakRescueState,
  calc, calcCareer, bestRank, monthInfo, monthAgg, habitMonth, habitScheduleLabel
} from "./logic.js";
import { applyTitleTheme } from "./ui.js";

export function buildRankStamp(h, { mini = false } = {}) {
  if (!h || h.type === "ranked") return "";
  const sc = getSimpleHabitScore(h);
  if (!sc.stamp) return "";
  const tip = `${sc.diffName} (+${sc.diffXp}) + ${sc.impName} (+${sc.impXp}) = ${sc.xp} Quân công · Con dấu ${sc.rankName}`;
  return `<span class="diff-stamp rs-${sc.rank}${mini ? " mini" : ""}" title="${escapeHtml(tip)}"><span class="stamp-ico" aria-hidden="true">${sh(sc.rank)}</span><span class="stamp-txt">${escapeHtml(sc.rankName.toUpperCase())}</span></span>`;
}

export function buildFlameBadge(h, s, { targetDate = today, wk = null, interactive = true } = {}) {
  const targetKey = key(targetDate);
  const flexWeekly = isWeekly(h);
  const weekly = usesWeeklyFlame(h);
  const weekInfo = wk ?? (flexWeekly ? weekStats(h, targetDate) : (weekly ? fixedWeekFlameStats(h, targetDate) : null));
  const tdDone = isDone(h, targetKey);
  const tdFrz = isFrozen(h, targetKey);
  const ft = weekly ? weeklyFlameTier(s.cur) : flameTier(s.cur);
  const flUnitHtml = weekly ? '<span class="fl-u">tuần</span>' : "";
  const flWarm = weekly && s.cur === 0 && (weekInfo?.count || 0) > 0;
  const flHot = tdDone || (weekly && !!weekInfo?.met);
  const flCls = tdFrz && !tdDone
    ? `fl${weekly ? " fl-wk" : ""} frz`
    : (s.cur ? `fl${weekly ? " fl-wk" : ""} lit ft${ft}${flHot ? " hot" : ""}` : `fl${weekly ? " fl-wk" : ""}${flWarm ? " wk-warm" : ""}`);
  const flIcon = tdFrz && !tdDone ? FROST : (weekly ? weeklyFlameSvg(ft || 1) : flameSvg(ft || 1));
  const flNames = weekly ? WEEK_FLAME_NAMES : FLAME_NAMES;
  const flTitle = weekly
    ? `Chuỗi hiện tại ${s.cur} tuần${flNames[ft] ? " · " + flNames[ft] : (flWarm ? " · Đang nhóm lửa tuần đầu" : "")}${FLAME_BONUS[ft] ? " · Thưởng " + bonusTxt(ft) + " Quân công" : ""} · Kỷ lục ${s.best} tuần`
    : `Chuỗi hiện tại ${s.cur} ngày${flNames[ft] ? " · " + flNames[ft] : ""}${FLAME_BONUS[ft] ? " · Thưởng " + bonusTxt(ft) + " Quân công" : ""} · Kỷ lục ${s.best}`;
  const flTip = weekly
    ? (flexWeekly
      ? `${flTitle}. Đủ chỉ tiêu mỗi tuần để giữ và nâng cấp lửa tuần.`
      : `${flTitle}. Hoàn thành đủ lịch mỗi tuần để giữ và nâng cấp lửa tuần.`)
    : `${flTitle}. Tích thói quen mỗi ngày để giữ chuỗi.`;
  const tipAttr = interactive ? ` data-tip="${escapeHtml(flTip)}"` : "";
  return {
    ft,
    flHot,
    flWarm,
    flCls,
    flTitle,
    flTip,
    html: `<span class="${flCls}" title="${escapeHtml(flTitle)}"${tipAttr}><span>${flIcon}</span>${s.cur}${flUnitHtml}</span>`
  };
}

export function refreshTimerBars(nowMs = Date.now()) {
  const listEl = $("list");
  if (!listEl) return;
  listEl.querySelectorAll(".card-timer-bar[data-timer-id]").forEach(bar => {
    const id = bar.dataset.timerId;
    const t = store.timers?.[id];
    if (!t) return;
    const remMs = t.paused ? t.leftMs : Math.max(0, t.endAt - nowMs);
    const pct = t.totalMs > 0 ? Math.max(0, Math.min(100, (1 - remMs / t.totalMs) * 100)) : 0;
    const timeEl = bar.querySelector(".card-timer-time");
    if (timeEl) timeEl.textContent = formatTimerMs(remMs);
    const fillEl = bar.querySelector(".card-timer-fill");
    if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
  });
}

// ---- Render Thẻ Thói Quen (Hôm nay hoặc Hôm qua) ----
export function card(h, targetDate = today) {
  const targetKey = key(targetDate);
  const isTodayCard = targetKey === tk;
  const s = calc(h);
  const rk = h.type === "ranked";
  const weekly = isWeekly(h);
  const tdDone = isDone(h, targetKey);
  const tdSkipped = isSkipped(h, targetKey);
  const tdFrz = isFrozen(h, targetKey);
  const isFrzTarget = isSelfFrozen(h, targetKey);
  const frzCheck = canFreeze(h, targetKey);
  const canToggleFreeze = isFrzTarget || frzCheck.ok;
  const frzLabel = isTodayCard ? "Nghỉ hôm nay" : "Nghỉ hôm qua";
  const frzTitle = isFrzTarget ? "Bỏ tạm nghỉ" : (canToggleFreeze ? frzLabel : frzCheck.msg);
  const crit = Array.isArray(h.criteria) ? h.criteria : ["", "", "", "", "", ""];
  const safeIcon = escapeHtml(h.icon || "✨");
  const stamp = buildRankStamp(h);

  const wk = weekly ? weekStats(h, targetDate) : null;
  const targetMon = mondayOf(targetDate);
  const cardWeek = isTodayCard ? week : Array.from({ length: 7 }, (_, i) => add(targetMon, i));
  const cells = cardWeek.map((d, i) => {
    const k = key(d);
    const done = isDone(h, k);
    const skipped = !done && isSkipped(h, k);
    const frz = !done && !skipped && isFrozen(h, k);
    const sched = isScheduled(h, d);
    const ed = k <= tk && sched;
    const missedYest = isTodayCard && k === s.missedKey && sched && s.missed;
    const wkRestCell = weekly && wk?.met && !done && !frz && !skipped;
    const cls = [
      "day",
      done && "on",
      frz && "frz",
      skipped && "skip",
      wkRestCell && "wk-rest",
      ed && "ed",
      !sched && "off-sched",
      k === targetKey && "now",
      missedYest && "missed-yest",
      store.last === h.id + k && "pop"
    ].filter(Boolean).join(" ");

    const dotInner = done ? (rk ? sh(h.logs[k].rank) : "✓") : (frz ? FROST : (skipped ? "↷" : ""));
    const dayTitle = !sched
      ? `${DAYS[i]} · Ngày nghỉ theo lịch`
      : frz
        ? `${DAYS[i]} (${d.getDate()}/${d.getMonth() + 1}) · Ngày nghỉ`
        : skipped
          ? `${DAYS[i]} (${d.getDate()}/${d.getMonth() + 1}) · Đã bỏ qua`
          : missedYest
            ? "Buổi trước bỏ lỡ — làm lại hôm nay để giữ đà!"
            : wkRestCell
              ? `${DAYS[i]} (${d.getDate()}/${d.getMonth() + 1}) · Đã đủ chỉ tiêu tuần (có thể tích thêm)`
              : `${DAYS[i]} (${d.getDate()}/${d.getMonth() + 1})`;
    return `<button class="${cls}" data-h="${h.id}" data-k="${k}" ${ed ? "" : "disabled"} aria-label="${DAYS[i]} ngày ${d.getDate()}${!sched ? " (ngày nghỉ theo lịch)" : frz ? " (ngày nghỉ)" : skipped ? " (đã bỏ qua)" : missedYest ? " (buổi trước bỏ lỡ)" : ""}" title="${dayTitle}">
      <span class="dot${rk && done ? " s" : ""}">${dotInner}</span>
      <span class="dn">${DAYS[i]}</span>
    </button>`;
  }).join("");

  let weekEditor = "";
  const wkK = store.wkSel[h.id];
  const showWkPopup = isTodayCard ? store.tab !== "yesterday" : store.tab === "yesterday";
  if (rk && wkK && showWkPopup) {
    const wkDone = isDone(h, wkK);
    const wkLabel = `${wkK.slice(8, 10)}/${wkK.slice(5, 7)}/${wkK.slice(0, 4)}`;
    const pos = store.wkPos[h.id];
    const posStyle = pos ? `left:${pos.left}px;top:${pos.top}px` : "";
    weekEditor = `<div class="week-rank-popup" style="${posStyle}">
      <div class="tray-hdr">
        <span>Quân công ngày ${wkLabel}${wkDone ? `: <b>${RANKS[h.logs[wkK].rank - 1]}</b>` : ""}</span>
        ${wkDone ? `<button class="action-icon-btn wk-clear" type="button" data-h="${h.id}" data-wkclear="1" title="Bỏ đánh dấu ngày này" aria-label="Bỏ đánh dấu ngày này">🗑️</button>` : ""}
      </div>
      <div class="rank-list">${RANKS.map((r, i) => {
        const on = wkDone && h.logs[wkK].rank === i + 1;
        return `<button class="rk${on ? " on" : ""}" data-h="${h.id}" data-wkrank="${wkK}:${i + 1}">
          ${sh(i + 1)}
          <span>${r}</span><em class="rk-xp">+${RANK_XP[i]}</em>
        </button>`;
      }).join("")}</div>
    </div>`;
  }

  const targetLog = h.logs?.[targetKey];
  const activeRank = (targetLog && !targetLog.frozen && !targetLog.skipped) ? targetLog.rank : 0;
  const activeCrit = activeRank && crit[activeRank - 1] ? crit[activeRank - 1] : "";
  const minNote = !rk && typeof h.note === "string" ? h.note.trim() : "";
  const footerNoteHtml = rk
    ? (activeCrit ? `<div class="today-criterion"><span>${isTodayCard ? "Hôm nay" : "Hôm qua"}</span><b>${escapeHtml(activeCrit)}</b></div>` : "")
    : (minNote ? `<div class="today-criterion is-min"><span>Tối thiểu</span><b>${escapeHtml(minNote)}</b></div>` : "");
  const dayWord = isTodayCard ? "hôm nay" : "hôm qua";

  const act = rk
    ? `<button class="big sq rank-open${tdDone ? " on-rank" : ""}" type="button" data-h="${h.id}" data-rankopen="1" aria-haspopup="dialog" aria-label="Chọn Quân công ${dayWord}">${tdDone ? sh(targetLog.rank) : EMPTY}</button>`
    : `<button class="big${tdDone ? " on" : ""}" data-h="${h.id}" data-big="1" aria-pressed="${tdDone}" aria-label="Hoàn thành ${dayWord}">✓</button>`;

  const flame = buildFlameBadge(h, s, { targetDate, wk, interactive: true });
  const wkPill = wk
    ? `<span class="wk-prog${wk.met ? " met" : ""}${wk.frozen > 0 ? " has-frz" : ""}" title="Thói quen tuần: ${wk.count}/${wk.target} buổi" data-tip="Thói quen theo tuần: đã tích ${wk.count}/${wk.target} buổi tuần này.${wk.frozen ? ` (Đã nghỉ ${wk.frozen} ngày${h.weekly >= 2 ? ", giảm 1 buổi tuần này" : ", bảo lưu chuỗi tuần"})` : ""}">Tuần · ${wk.count}/${wk.target}</span>`
    : "";

  const activeTimer = isTodayCard ? store.timers?.[h.id] : null;
  const hasAutoClock = !!h.autoTick && isValidTimeStr(h.time);
  const autoRankIdx = rk ? getAutoTickRank(h) : null;
  const autoRankTxt = rk && hasAutoClock ? ` (${RANKS[autoRankIdx - 1]})` : "";
  const timeHtml = h.time
    ? `<span class="time-tag${hasAutoClock ? " is-auto" : ""}" title="${hasAutoClock ? `Hẹn tự động tick lúc ${h.time}${autoRankTxt}` : "Giờ thực hiện"}">${hasAutoClock ? `${AUTO_CLOCK_ICON}` : ""}${escapeHtml(h.time)}${hasAutoClock ? '<em class="auto-badge">Tự tick</em>' : ""}</span>`
    : "";

  const timerMenuBtn = isTodayCard
    ? `<button class="habit-menu-btn${activeTimer || hasAutoClock ? " on-timer" : ""}" type="button" data-h="${h.id}" data-timeropen="1"><span class="hm-ic timer">${MENU_TIMER}</span><span class="hm-lbl">${activeTimer ? "Hẹn giờ · đang đếm" : hasAutoClock ? "Hẹn giờ tự tick ✓" : "Hẹn giờ tự tick"}</span></button>`
    : "";

  const freezeMenuBtn = `<button class="habit-menu-btn${isFrzTarget ? " on" : ""}" type="button" data-h="${h.id}" data-frz="1" title="${escapeHtml(frzTitle)}" ${canToggleFreeze ? "" : "disabled"}><span class="hm-ic frz">${FROST}</span><span class="hm-lbl">${isFrzTarget ? "Hủy nghỉ" : frzLabel}</span></button>`;
  const menuFirstAction = weekly
    ? `${freezeMenuBtn}<button class="habit-menu-btn${tdSkipped ? " on-skip" : ""}" type="button" data-h="${h.id}" data-skip="1"><span class="hm-ic skip">${MENU_SKIP}</span><span class="hm-lbl">${tdSkipped ? "Hủy bỏ qua" : `Bỏ qua ${dayWord}`}</span></button>`
    : freezeMenuBtn;

  const rw = isTodayCard ? getCardRestWarning(h) : null;
  const alertCls = rw ? (rw.count >= 2 ? " has-rest-alert alert-multi" : " has-rest-alert") : "";
  const alertBgHtml = rw ? `<div class="alert-bg" aria-hidden="true">${WARN_TRIANGLE_BG}</div>` : "";
  const alertTip = rw
    ? (rw.prevFrozen
      ? `Đã nghỉ ${rw.count} ngày liên tiếp (${formatShortDate(rw.prevKey)}) — hoàn thành hôm nay để giữ chuỗi.`
      : `Đã nghỉ ${rw.count} ngày liên tiếp — hoàn thành hôm nay để giữ nhịp!`)
    : "";
  const restWarnHtml = rw
    ? `<div class="card-rest-alert" role="status" title="${escapeHtml(alertTip)}" data-tip="${escapeHtml(alertTip)}">${WARN_TRIANGLE}<strong>Nghỉ ${rw.count} ngày</strong></div>`
    : "";

  const freezeBarHtml = weekly && tdFrz && !tdDone
    ? `<div class="card-freeze-bar"><span>❄️ Đang nghỉ ${dayWord} · ${h.weekly >= 2 ? `chỉ tiêu tuần còn ${wk.count}/${wk.target} buổi` : "chuỗi tuần được bảo lưu"}</span>${isFrzTarget ? `<button type="button" class="freeze-undo-btn" data-h="${h.id}" data-frz="1">Hủy nghỉ</button>` : ""}</div>`
    : "";
  const skipBarHtml = tdSkipped
    ? `<div class="card-skip-bar"><span>Đã bỏ qua ${dayWord} · không trừ điểm kỷ luật</span><button type="button" class="skip-undo-btn" data-h="${h.id}" data-skip="1">Hoàn tác</button></div>`
    : "";

  let timerBarHtml = "";
  if (activeTimer && !tdDone && !tdFrz && !tdSkipped) {
    const remMs = activeTimer.paused ? activeTimer.leftMs : Math.max(0, activeTimer.endAt - Date.now());
    const pct = activeTimer.totalMs > 0 ? Math.max(0, Math.min(100, (1 - remMs / activeTimer.totalMs) * 100)) : 0;
    const rankLbl = rk ? `<span class="card-timer-rank">${RANKS[(activeTimer.rank || 1) - 1]}</span>` : "";
    timerBarHtml = `<div class="card-timer-bar${activeTimer.paused ? " is-paused" : ""}" data-timer-id="${h.id}">
      <div class="card-timer-main">
        <span class="card-timer-ic">${AUTO_CLOCK_ICON}</span>
        <span class="card-timer-copy">
          <b>${activeTimer.paused ? "Đang tạm dừng" : "Đếm ngược tự tick"}</b>
          ${rankLbl}
        </span>
        <span class="card-timer-time">${formatTimerMs(remMs)}</span>
        <div class="card-timer-acts">
          <button type="button" class="card-timer-btn" data-h="${h.id}" data-timerpause="1" aria-label="${activeTimer.paused ? "Tiếp tục đếm ngược" : "Tạm dừng đếm ngược"}">${activeTimer.paused ? "Tiếp tục" : "Tạm dừng"}</button>
          <button type="button" class="card-timer-btn cancel" data-h="${h.id}" data-timercancel="1" aria-label="Hủy hẹn giờ">Hủy</button>
        </div>
      </div>
      <div class="card-timer-track"><i class="card-timer-fill" style="width:${pct.toFixed(1)}%"></i></div>
    </div>`;
  }

  let wkMeterHtml = "";
  if (weekly && wk) {
    const segTotal = Math.max(wk.target, wk.count);
    let segs = "";
    for (let idx = 0; idx < segTotal; idx++) {
      const filled = idx < wk.count;
      const bonusSeg = filled && idx >= wk.target;
      segs += `<i class="wk-seg${filled ? " on" : ""}${bonusSeg ? " bonus" : ""}" aria-hidden="true"></i>`;
    }
    if (wk.frozen > 0 && h.weekly >= 2) {
      segs += `<i class="wk-seg frz" title="Đã giảm 1 buổi do ngày nghỉ" aria-hidden="true"></i>`;
    }
    const rem = Math.max(0, wk.target - wk.count);
    let statTxt = "";
    if (wk.met) {
      statTxt = wk.count > wk.target
        ? `✓ Vượt chỉ tiêu (${wk.count}/${wk.target})`
        : `✓ Đủ ${wk.count}/${wk.target} tuần này`;
    } else if (wk.frozen > 0 && h.weekly === 1) {
      statTxt = `❄️ Bảo lưu chuỗi · ${wk.count}/${wk.target}`;
    } else if (wk.frozen > 0) {
      statTxt = `❄️ Đã nghỉ (-1 buổi) · còn ${rem}`;
    } else {
      statTxt = `Còn ${rem}/${wk.target} buổi`;
    }
    wkMeterHtml = `<div class="wk-meter${wk.met ? " met" : ""}${wk.frozen > 0 ? " frz" : ""}" aria-label="Tiến độ tuần: ${wk.count} trên ${wk.target} buổi"><div class="wk-segs">${segs}</div><span class="wk-stat">${statTxt}</span></div>`;
  }

  const dragClass = isTodayCard ? " drag-handle" : "";
  const dragAttr = isTodayCard ? ' data-drag-handle="1" title="Nhấn giữ để đổi vị trí"' : "";

  return `<section class="card habit-card${weekly ? " is-weekly" : ""}${wk?.met ? " wk-met" : ""}${tdDone ? " done" : (tdFrz ? " frozen" : (tdSkipped ? " skipped" : ""))}${alertCls}${stamp ? " has-stamp" : ""}" data-habit-id="${h.id}">
    ${alertBgHtml}
    ${stamp}
    <div class="top">
      <div class="ico${dragClass}"${dragAttr}>${safeIcon}</div>
      <div class="meta${dragClass}"${dragAttr}>
        <div class="name-row">
          <div class="name">${escapeHtml(h.name)}</div>
        </div>
        <div class="meta-sub">
          ${timeHtml}
          ${flame.html}
          ${wkPill}
          ${restWarnHtml}
        </div>
      </div>
      <div class="card-controls">
        ${act}
        <details class="habit-menu">
          <summary aria-label="Thao tác thói quen" title="Thao tác">${MENU_DOTS}</summary>
          <div class="habit-menu-items">
            ${timerMenuBtn}
            ${menuFirstAction}
            <div class="habit-menu-sep" role="separator"></div>
            <button class="habit-menu-btn" type="button" data-h="${h.id}" data-edit="1"><span class="hm-ic edit">${MENU_EDIT}</span><span class="hm-lbl">Chỉnh sửa</span></button>
            <button class="habit-menu-btn danger" type="button" data-h="${h.id}" data-del="1"><span class="hm-ic del">${MENU_TRASH}</span><span class="hm-lbl">Xóa</span></button>
          </div>
        </details>
      </div>
    </div>
    ${timerBarHtml}
    ${freezeBarHtml}
    ${skipBarHtml}
    ${wkMeterHtml}
    <div class="week">${cells}</div>
    ${footerNoteHtml}
    ${weekEditor}
  </section>`;
}

// ---- Render Tab Thống Kê & Heatmap ----
export function renderStats() {
  const el = $("stats");
  const habits = store.habits;
  if (!habits.length) { el.innerHTML = '<p class="hint">Chưa có dữ liệu thống kê.</p>'; return; }

  const earliest = habits.map(habitStartKey).sort()[0] || tk;
  const idxOf = (y, mo) => y * 12 + mo;
  const eIdx = idxOf(+earliest.slice(0, 4), +earliest.slice(5, 7) - 1);
  store.statMo = Math.min(0, store.statMo);
  const cur = monthInfo(store.statMo);
  while (store.statMo < 0 && idxOf(cur.y, cur.mo) < eIdx) { store.statMo++; return renderStats(); }
  const canPrev = idxOf(monthInfo(store.statMo - 1).y, monthInfo(store.statMo - 1).mo) >= eIdx && store.statMo > -24;
  const agg = monthAgg(store.statMo), prevAgg = monthAgg(store.statMo - 1);
  const pct = r => (r == null ? "–" : Math.round(r * 100) + "%");

  const lead = (cur.first.getDay() + 6) % 7;
  let cells = "";
  for (let b = 0; b < lead; b++) cells += '<span class="ov-blank"></span>';
  for (let dd = 1; dd <= cur.dim; dd++) {
    const d = agg.days[dd];
    const k = key(new Date(cur.y, cur.mo, dd));
    let lv = "n";
    if (d && d.a > 0) { const r = d.x / d.a; lv = r >= 1 ? "4" : r >= 0.67 ? "3" : r >= 0.34 ? "2" : "1"; }
    if (!d) lv = "f";
    const tip = d && d.a ? `${dd}/${cur.mo + 1}: ${d.x}/${d.a} thói quen${d.fz ? ` · ${d.fz} đang nghỉ` : ""}` : (d && d.rest ? `${dd}/${cur.mo + 1}: ngày nghỉ toàn cục` : `${dd}/${cur.mo + 1}`);
    const restCls = d && d.rest ? " rest" : "";
    cells += `<span class="ov-cell lv${lv}${restCls}${k === tk ? " now" : ""}" title="${tip}">${d && d.rest ? "❄" : dd}${d && d.fz && !d.rest ? '<i class="ov-snow">❄</i>' : ""}</span>`;
  }
  let dTxt = "–", dCls = "flat";
  if (agg.rate != null && prevAgg.rate != null && prevAgg.due >= 3) {
    const dv = Math.round((agg.rate - prevAgg.rate) * 100);
    if (dv >= 2) { dTxt = `▲ ${dv}%`; dCls = "up"; } else if (dv <= -2) { dTxt = `▼ ${Math.abs(dv)}%`; dCls = "down"; } else { dTxt = "≈ 0%"; }
  }
  const overview = `
    <section class="card ov-card">
      <div class="stat-nav">
        <button type="button" class="nav-btn" data-statmo="-1" aria-label="Tháng trước" ${canPrev ? "" : "disabled"}>‹</button>
        <b>Tháng ${cur.mo + 1}/${cur.y}</b>
        <button type="button" class="nav-btn" data-statmo="1" aria-label="Tháng sau" ${store.statMo >= 0 ? "disabled" : ""}>›</button>
      </div>
      <div class="ov-week">${DAYS.map(d => `<span>${d}</span>`).join("")}</div>
      <div class="ov-grid">${cells}</div>
      <div class="ov-legend"><span class="ov-lg-rest"><i class="ov-cell rest">❄</i>Nghỉ</span><span>Ít</span><i class="ov-cell lv1"></i><i class="ov-cell lv2"></i><i class="ov-cell lv3"></i><i class="ov-cell lv4"></i><span>Đủ hết</span></div>
      <div class="stat-row four">
        <div><b>${pct(agg.rate)}</b><span>Tỉ lệ tháng</span></div>
        <div><b>${agg.perfect}</b><span>Ngày đủ 100%</span></div>
        <div><b>${agg.done}</b><span>Lượt tích</span></div>
        <div class="${dCls}"><b>${dTxt}</b><span>So tháng trước</span></div>
      </div>
    </section>`;

  const rows = habits.map(h => {
    const mCur = habitMonth(h, store.statMo), mPrev = habitMonth(h, store.statMo - 1);
    const delta = mCur.rate != null && mPrev.rate != null && mPrev.due >= 3 ? Math.round((mCur.rate - mPrev.rate) * 100) : null;
    return { h, mCur, delta };
  }).sort((a, b) => {
    const ra = a.mCur.rate ?? 2, rb = b.mCur.rate ?? 2;
    return ra - rb || (a.delta ?? 0) - (b.delta ?? 0);
  });

  const ins = [];
  const wdR = agg.wd.map((w, i) => ({ i, r: w.a >= 3 ? w.d / w.a : null })).filter(x => x.r !== null);
  if (wdR.length >= 3 && agg.rate != null) {
    const lo = wdR.reduce((p, c) => (c.r < p.r ? c : p));
    if (agg.rate - lo.r >= 0.12) ins.push(`📉 Hay bỏ lỡ nhất vào <b>${WD_FULL[lo.i]}</b> (xong ${Math.round(lo.r * 100)}%)`);
  }
  const withD = rows.filter(r => r.delta !== null);
  const drop = withD.reduce((p, c) => (!p || c.delta < p.delta ? c : p), null);
  const rise = withD.reduce((p, c) => (!p || c.delta > p.delta ? c : p), null);
  if (drop && drop.delta <= -10) ins.push(`⚠️ <b>${escapeHtml(drop.h.name)}</b> tụt ${Math.abs(drop.delta)}% so với tháng trước`);
  if (rise && rise.delta >= 10) ins.push(`🚀 <b>${escapeHtml(rise.h.name)}</b> tăng ${rise.delta}% so với tháng trước`);
  if (!ins.length) {
    const top = rows.filter(r => r.mCur.due >= 5).sort((a, b) => b.mCur.rate - a.mCur.rate)[0];
    if (top && top.mCur.rate >= 0.7) ins.push(`🏅 Đều đặn nhất: <b>${escapeHtml(top.h.name)}</b> (${pct(top.mCur.rate)})`);
  }
  const insHtml = ins.length ? `<section class="card ins-card"><b>Nhận xét</b>${ins.slice(0, 3).map(t => `<p>${t}</p>`).join("")}</section>` : "";

  const hasRanked = habits.some(h => h.type === "ranked");
  const hasWeekly = habits.some(isWeekly);

  const rowsHtml = rows.map(({ h, mCur, delta }) => {
    const rk = h.type === "ranked";
    const weekly = isWeekly(h);
    const open = store.statOpen === h.id;
    const s = calc(h);
    const rate = mCur.rate;
    const tone = rate == null ? "na" : rate >= 0.85 ? "hi" : rate >= 0.6 ? "mid" : "lo";
    const dHtml = delta == null ? "" : `<span class="srow-d ${delta >= 2 ? "up" : delta <= -2 ? "down" : "flat"}">${delta >= 2 ? "▲" : delta <= -2 ? "▼" : "≈"}${Math.abs(delta) >= 2 ? Math.abs(delta) + "%" : ""}</span>`;

    const endD = new Date(cur.y, cur.mo, cur.upto);
    const start = habitStartKey(h);
    let stripWeeks = "";
    for (let w = 0; w < 4; w++) {
      let wkCells = "";
      for (let dIdx = 0; dIdx < 7; dIdx++) {
        const offset = 27 - (w * 7 + dIdx);
        const dt = add(endD, -offset), k = key(dt);
        const dn = isDone(h, k);
        const sk = !dn && isSkipped(h, k);
        const fz = !dn && !sk && isFrozen(h, k);
        let cls = "n";
        let tipState = "Chưa tích";
        if (dn) {
          cls = rk ? "on rk" : "on tk";
          tipState = rk ? RANKS[(h.logs[k].rank || 1) - 1] : "Hoàn thành";
        } else if (sk) {
          cls = "skip";
          tipState = "Bỏ qua";
        } else if (fz) {
          cls = "frz";
          tipState = store.globalRest[k] ? "Nghỉ toàn cục" : "Đóng băng nghỉ";
        } else if (k >= start && k < tk && !weekly && isScheduled(h, dt)) {
          cls = "miss";
          tipState = "Bỏ lỡ";
        } else if (!weekly && !isScheduled(h, dt)) {
          cls = "off";
          tipState = "Ngoài lịch";
        }
        const col = dn && rk ? `var(--r${h.logs[k].rank || 1})` : "";
        const isTodayCell = k === tk ? " now" : "";
        wkCells += `<i class="sd ${cls}${isTodayCell}"${col ? ` style="--c:${col}"` : ""} title="${formatShortDate(k)}: ${tipState}"></i>`;
      }
      stripWeeks += `<span class="srow-wk">${wkCells}</span>`;
    }

    let detail = "";
    if (open) {
      const selK = store.hmSel[h.id];
      let hc = "";
      for (let b = 0; b < lead; b++) hc += '<span class="f-blank"></span>';
      for (let dd = 1; dd <= cur.dim; dd++) {
        const d = new Date(cur.y, cur.mo, dd), k = key(d);
        if (k > tk) { hc += '<button class="f" disabled></button>'; continue; }
        const done = isDone(h, k);
        const skipped = !done && isSkipped(h, k);
        const frz = !done && !skipped && isFrozen(h, k);
        const sched = weekly || isScheduled(h, d);
        const missedCell = !done && !skipped && !frz && !weekly && sched && k >= start && k < tk && !store.globalRest[k];
        const offCell = !done && !skipped && !frz && !sched;
        const rVal = done && rk ? h.logs[k].rank : 0;
        const col = done ? (rk ? `var(--r${rVal})` : "var(--tick)") : "";
        const cls = [
          done && "on",
          rVal && "rk-cell",
          done && !rk && "tk-cell",
          frz && "frz",
          skipped && "skip-cell",
          missedCell && "miss-cell",
          offCell && "off-cell",
          k === tk && "now-cell",
          selK === k && "sel-hm"
        ].filter(Boolean).join(" ");
        const inner = rVal
          ? `<span class="hm-d">${dd}</span>${sh(rVal)}`
          : frz
            ? `<span class="hm-d">${dd}</span>${FROST}`
            : skipped
              ? `<span class="hm-d">${dd}</span><i class="sk-mark">↷</i>`
              : done
                ? `<span class="hm-d">${dd}</span><i class="tk-mark">✓</i>`
                : `<span class="hm-d-only">${dd}</span>`;
        const cellTitle = done
          ? `${k} · ${rk ? RANKS[rVal - 1] : "Đã hoàn thành"}`
          : frz
            ? `${k} · Ngày nghỉ`
            : skipped
              ? `${k} · Đã bỏ qua`
              : missedCell
                ? `${k} · Bỏ lỡ`
                : k;
        hc += `<button class="${cls}" data-h="${h.id}" data-hmk="${k}" style="--c:${col}" title="${cellTitle}">${inner}</button>`;
      }
      let editor = "";
      if (selK) {
        const done = isDone(h, selK);
        const skipped = !done && isSkipped(h, selK);
        const frz = !done && !skipped && isFrozen(h, selK);
        const labelDate = `${selK.slice(8, 10)}/${selK.slice(5, 7)}/${selK.slice(0, 4)}`;
        const statusTxt = done
          ? (rk ? `Đạt Quân công ${RANKS[h.logs[selK].rank - 1]}` : "Đã hoàn thành")
          : frz
            ? (store.globalRest[selK] ? "Nghỉ cả ngày (❄️)" : "Đang đóng băng (❄️)")
            : skipped
              ? "Đã bỏ qua"
              : "Chưa hoàn thành";
        const frzChk = canFreeze(h, selK);
        const fzBlocked = !isSelfFrozen(h, selK) && !frzChk.ok;
        editor = `<div class="hm-editor">
          <div class="hme-top">
            <div class="hme-date"><b>Ngày ${labelDate}</b><span>${statusTxt}</span></div>
            <button class="mbtn" data-h="${h.id}" data-hmclose="1" aria-label="Đóng">✕</button>
          </div>
          <div class="hme-actions">
            ${!rk ? `<button class="opt${done ? " on" : ""}" data-h="${h.id}" data-hmtoggle="${selK}">${done ? "Bỏ tick" : "✓ Tick bù"}</button>` : (done ? `<button class="opt" data-h="${h.id}" data-hmclear="${selK}">🗑️ Bỏ đánh dấu</button>` : "")}
            <button class="opt${isSelfFrozen(h, selK) ? " on" : ""}${fzBlocked ? " blocked" : ""}" data-h="${h.id}" data-hmfrz="${selK}" title="${escapeHtml(fzBlocked ? frzChk.msg : (isSelfFrozen(h, selK) ? "Bỏ nghỉ ngày này" : "Nghỉ ngày này"))}">❄️ ${isSelfFrozen(h, selK) ? "Hủy nghỉ" : "Nghỉ"}</button>
            ${weekly ? `<button class="opt${skipped ? " on" : ""}" data-h="${h.id}" data-hmskip="${selK}">${skipped ? "Hủy bỏ qua" : "↷ Bỏ qua"}</button>` : ""}
          </div>
          ${rk ? `<div class="hm-ranks">${RANKS.map((r, i) => {
            const on = done && h.logs[selK].rank === i + 1;
            return `<button class="hme-rk${on ? " on" : ""}" data-h="${h.id}" data-hmrank="${selK}:${i + 1}">${sh(i + 1)}<b>${r}</b><small>+${RANK_XP[i]}</small></button>`;
          }).join("")}</div>` : ""}
        </div>`;
      }
      detail = `<div class="srow-detail">
        <div class="hm-page">
          <div class="hm-title"><b>Chạm ô ngày để xem hoặc chỉnh sửa</b><span>${mCur.done}/${mCur.due || cur.upto}</span></div>
          <div class="heat">${DAYS.map(d => `<span class="dn" style="text-align:center">${d}</span>`).join("")}${hc}</div>
          <div class="stat-row">
            <div><b>${pct(rate)}</b><span>Tỉ lệ tháng</span></div>
            <div><b>${mCur.done}</b><span>Ngày xong</span></div>
            ${rk ? `<div>${mCur.best ? sh(mCur.best) : "<b>–</b>"}<span>Cao nhất</span></div>` : ""}
            <div class="all"><b>${s.best}${usesWeeklyFlame(h) ? " tuần" : ""}</b><span>🏆 Kỷ lục</span></div>
          </div>
        </div>
        ${editor}
      </div>`;
    }

    const statWk = weekly ? weekStats(h, today) : null;
    const statFlame = buildFlameBadge(h, s, { targetDate: today, wk: statWk, interactive: false });
    const statAutoTag = h.autoTick && isValidTimeStr(h.time)
      ? `<span class="srow-auto" title="Tự động tick lúc ${escapeHtml(h.time)}">${AUTO_CLOCK_ICON}${escapeHtml(h.time)}</span>`
      : "";

    return `<section class="srow${open ? " open" : ""}" data-sid="${h.id}">
      <button type="button" class="srow-hd" data-h="${h.id}" data-statopen="1" aria-expanded="${open}">
        <span class="srow-ico">${escapeHtml(h.icon || "✨")}</span>
        <span class="srow-main">
          <span class="srow-title-line">
            <span class="srow-nm">${escapeHtml(h.name)}</span>
            <span class="srow-kind ${rk ? "rk" : "tk"}">${rk ? "RANK" : "TICK"}</span>
            ${weekly ? '<span class="srow-kind is-wk">TUẦN</span>' : ""}
            ${buildRankStamp(h, { mini: true })}
          </span>
          <span class="srow-sub">
            <span class="srow-sched">${habitScheduleLabel(h)}</span>
            <span class="srow-sep" aria-hidden="true">·</span>
            ${statFlame.html}
            ${statAutoTag}
          </span>
        </span>
        <span class="srow-metrics">
          <span class="srow-rate ${tone}">${pct(rate)}</span>
          ${dHtml}
        </span>
        <i class="srow-chev" aria-hidden="true">›</i>
        <span class="srow-strip srow-weeks" aria-hidden="true">${stripWeeks}</span>
      </button>
      ${detail}
    </section>`;
  }).join("");

  const rankSwatches = hasRanked
    ? `<span class="srow-lg-ranks">${RANKS.map((r, i) => `<i style="--c:var(--r${i + 1})" title="${r}"></i>`).join("")}<em>Rank (Đồng → Thách Đấu)</em></span>`
    : "";
  const skipLegend = hasWeekly ? `<span><i class="sd skip"></i>Bỏ qua</span>` : "";

  el.innerHTML = `${overview}${insHtml}<div class="srow-list"><div class="srow-cap"><span>Cần chú ý nhất ở trên</span><span>4 tuần gần nhất (28 ngày)</span></div><div class="srow-legend"><span><i class="sd on tk"></i>Hoàn thành</span>${rankSwatches}<span><i class="sd frz"></i>Nghỉ</span>${skipLegend}<span><i class="sd miss"></i>Bỏ lỡ</span></div>${rowsHtml}</div>`;
}

// ---- Pager & Tab Transitions ----
export function ensureStats() {
  if (!store.statsStale) return;
  store.statsStale = false;
  renderStats();
}

export function prewarmStats() {
  clearTimeout(store.prewarmT);
  store.prewarmT = setTimeout(() => {
    if (window.requestIdleCallback) requestIdleCallback(ensureStats, { timeout: 1500 });
    else ensureStats();
  }, 250);
}

const PAGER_TABS = ["yesterday", "today", "stats"];

function tabOffset(name, w) {
  if (name === "yesterday") return 0;
  if (name === "stats") return -2 * w;
  return -w;
}

export function syncPagerH() {
  if (document.body.classList.contains("hb-dragging")) return;
  const pager = $("pager");
  if (!pager || !pager.closest("#v")) return;
  const y = $("yesterdayList").offsetHeight;
  const l = $("list").offsetHeight;
  const s = $("stats").offsetHeight;
  const curH = store.tab === "yesterday" ? y : store.tab === "stats" ? s : l;
  const h = pager.classList.contains("live") ? Math.max(y, l, s) : curH;
  pager.style.height = h + "px";
}

export function applyTabUi() {
  const pager = $("pager");
  document.querySelectorAll(".tab").forEach(b => {
    const on = b.dataset.tab === store.tab;
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", on);
  });
  $("listHint").hidden = store.tab !== "today" || !store.listHintWanted;
  $("todoFilterBtn").classList.toggle("is-off", store.tab !== "today");
  if (!pager.classList.contains("live")) pager.dataset.tab = store.tab;
  syncPagerH();
}

let tabFallback = 0;

function endTabAnim() {
  const pager = $("pager"), track = $("pagerTrack");
  clearTimeout(tabFallback);
  track.style.cssText = "";
  pager.classList.remove("live");
  pager.dataset.tab = store.tab;
  syncPagerH();
}

function animateTab(name, startPx, vel = 0) {
  const pager = $("pager"), track = $("pagerTrack");
  const w = pager.clientWidth || 1;
  const from = startPx ?? tabOffset(store.tab, w);
  const to = tabOffset(name, w);
  store.tab = name;
  if (name === "stats") ensureStats();
  pager.classList.add("live");
  syncPagerH();
  applyTabUi();
  track.style.willChange = "transform";
  track.style.transition = "none";
  track.style.transform = `translate3d(${from}px,0,0)`;
  if (reduceMotion() || Math.abs(from - to) < 1) { endTabAnim(); return; }
  void track.offsetWidth;
  const dist = Math.abs(to - from);
  const dur = Math.round(Math.max(210, Math.min(420, vel > 0.3 ? dist / vel : 180 + (dist / w) * 190)));
  track.style.transition = `transform ${dur}ms cubic-bezier(.2,.85,.3,1)`;
  track.style.transform = `translate3d(${to}px,0,0)`;
  clearTimeout(tabFallback);
  tabFallback = setTimeout(endTabAnim, dur + 90);
}

export function setTab(name) {
  const pager = $("pager");
  if (name === store.tab && !pager.classList.contains("live")) return;
  animateTab(name, null);
}

export function initPager() {
  const pager = $("pager"), track = $("pagerTrack");
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(syncPagerH);
    ro.observe($("yesterdayList"));
    ro.observe($("list"));
    ro.observe($("stats"));
  }
  window.addEventListener("resize", syncPagerH);

  document.querySelector(".tabs").addEventListener("click", e => {
    const b = e.target.closest(".tab");
    if (b) setTab(b.dataset.tab);
  });

  $("stats").addEventListener("scroll", e => {
    const p = e.target;
    if (!p.classList || !p.classList.contains("hm-pager")) return;
    const step = p.children[1] ? p.children[1].offsetLeft - p.children[0].offsetLeft : p.clientWidth;
    const idx = Math.max(0, Math.min(2, Math.round(p.scrollLeft / Math.max(1, step))));
    store.hmPage[p.dataset.pager] = idx;
    const tabs = p.parentElement.querySelectorAll(".hm-tab");
    tabs.forEach((t, i) => t.classList.toggle("on", i === idx));
  }, true);

  const area = $("hbApp") || document.querySelector(".hb-main");
  const NO_SWIPE = "input, select, textarea, details[open], .hm-pager, .pv-chips, .days-selector, .crit-grid";
  let sx = 0, sy = 0, mode = "idle", w = 1, base = 0, curX = 0, samples = [];

  const canSwipe = t => {
    if (!area || !area.closest("#v") || store.dragState || document.body.classList.contains("hb-modal-open")) return false;
    if (t.closest(NO_SWIPE)) return false;
    for (let el = t; el && el !== area; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)) return false;
    }
    return true;
  };
  const velocity = () => {
    const n = samples.length;
    if (n < 2) return 0;
    const a = samples[Math.max(0, n - 4)], b = samples[n - 1];
    return b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0;
  };

  area.addEventListener("touchstart", e => {
    mode = e.touches.length === 1 && canSwipe(e.target) ? "pending" : "idle";
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    samples = [];
    if (mode === "pending") ensureStats();
  }, { passive: true });

  area.addEventListener("touchmove", e => {
    if (mode === "idle") return;
    const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
    if (mode === "pending") {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { mode = "idle"; return; }
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      mode = "swipe";
      clearTimeout(tabFallback);
      w = pager.clientWidth || 1;
      base = tabOffset(store.tab, w);
      pager.classList.add("live");
      syncPagerH();
      track.style.transition = "none";
      track.style.willChange = "transform";
    }
    if (mode !== "swipe") return;
    let x = base + dx;
    const minX = -2 * w;
    if (x > 0) x *= 0.22;
    if (x < minX) x = minX + (x - minX) * 0.22;
    curX = x;
    samples.push({ x, t: e.timeStamp });
    if (samples.length > 6) samples.shift();
    track.style.transform = `translate3d(${x}px,0,0)`;
  }, { passive: true });

  area.addEventListener("touchend", () => {
    if (mode !== "swipe") { mode = "idle"; return; }
    mode = "idle";
    const moved = curX - base, v = velocity();
    const step = moved < 0 ? 1 : -1;
    const flick = Math.abs(v) > 0.4 && Math.abs(moved) > 20 && (v < 0) === (step > 0);
    const go = Math.abs(moved) > w * 0.28 || flick;
    const nextIdx = PAGER_TABS.indexOf(store.tab) + step;
    if (go && nextIdx >= 0 && nextIdx < PAGER_TABS.length) animateTab(PAGER_TABS[nextIdx], curX, Math.abs(v));
    else animateTab(store.tab, curX, Math.abs(v));
  }, { passive: true });
  area.addEventListener("touchcancel", () => {
    if (mode === "swipe") animateTab(store.tab, curX, 0);
    mode = "idle";
  }, { passive: true });
}

// ---- Render Toàn Bộ Giao Diện ----
export function render() {
  if (!$("hero")) return;
  const habits = store.habits;
  const settled = h => (isDone(h, tk) || isSkipped(h, tk) || (isWeekly(h) && (weekStats(h, today).met || isFrozen(h, tk)))) && !store.holdIds.has(h.id);
  const n = habits.length;
  const scheduledToday = habits.filter(h => isDue(h, today));
  const todayVisible = habits.filter(h => (isScheduled(h, today) && !isSkipped(h, tk)) || isDone(h, tk));
  const d = scheduledToday.filter(h => isDone(h, tk)).length;
  const frzCount = scheduledToday.filter(h => !isDone(h, tk) && isFrozen(h, tk)).length;
  const skipCount = habits.filter(h => isSkipped(h, tk) && !isDone(h, tk)).length;
  const career0 = calcCareer();
  let { xp: x, merit, accused, rusted, promoLocked, multiplier, info } = career0;
  if (store.previewLv !== null) {
    info = getLevelAt(store.previewLv);
    x = Math.round((info.minXp + info.nextXp) / 2);
    rusted = false;
    promoLocked = false;
  }
  const hr = new Date().getHours();

  $("date").textContent = today.toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric" });
  $("hi").textContent = hr < 11 ? "Chào buổi sáng" : hr < 18 ? "Chào buổi chiều" : "Chào buổi tối";

  const gFrz = !!store.globalRest[tk];
  const gChk = canGlobalRest(today);
  const gBlocked = !gFrz && !gChk.ok;
  $("globalFreezeBtn").classList.toggle("on", gFrz);
  $("globalFreezeBtn").classList.toggle("blocked", gBlocked);
  $("globalFreezeBtn").setAttribute("aria-disabled", String(gBlocked));
  $("globalFreezeBtn").title = gFrz
    ? "Tắt chế độ nghỉ hôm nay"
    : gBlocked
      ? gChk.msg
      : (gChk.skippedHabits?.length ? `Nghỉ cho ${gChk.eligibleCount} thói quen còn lượt (${gChk.skippedHabits.length} thói quen giữ nguyên)` : "Nghỉ cả ngày hôm nay");
  $("globalFreezeBtn").setAttribute("aria-label", gFrz ? "Đang nghỉ" : "Nghỉ cả ngày hôm nay");

  const C = 2 * Math.PI * 22;
  const activeTotal = Math.max(0, scheduledToday.length - frzCount);
  const ratio = activeTotal ? Math.min(1, d / activeTotal) : (scheduledToday.length ? 1 : 0);
  const pct = Math.min(100, Math.round(((x - info.minXp) / (info.nextXp - info.minXp)) * 100));
  const meritCol = merit >= 85 ? "var(--ok)" : merit >= 60 ? "var(--r4)" : merit >= 35 ? "var(--r3)" : "var(--r5)";
  const multTxt = `×${multiplier.toFixed(2).replace(/\.00$/, "")}`;
  const statusTag = accused ? " · Bị luận tội" : (rusted ? " · Xỉn màu" : "");
  const progressNote = promoLocked
    ? `🔒 Đủ Quân công · Cần ≥60 Điểm kỷ luật để ${info.nextLabel.toLowerCase()}`
    : `${x}/${info.nextXp} Quân công · ${info.nextLabel}`;
  let heroTitle = "Thêm thói quen đầu tiên";
  if (n) {
    if (scheduledToday.length > 0 && activeTotal === 0) {
      heroTitle = "Ngày nghỉ ngơi. Chuỗi được bảo lưu!";
    } else if (scheduledToday.length === 0) {
      heroTitle = skipCount ? "Đã bỏ qua thói quen linh hoạt hôm nay" : "Hôm nay không có thói quen theo lịch";
    } else if (d >= activeTotal) {
      heroTitle = "Xong hết hôm nay. Giữ vững chuỗi nhé!";
    } else if (gFrz && activeTotal > 0) {
      heroTitle = `Đang nghỉ · còn ${activeTotal - d} việc hết lượt nghỉ`;
    } else {
      heroTitle = `Còn ${activeTotal - d} việc nhỏ hôm nay`;
    }
  }

  const isVictory = scheduledToday.length > 0 && activeTotal > 0 && d >= activeTotal && !gFrz;
  const medals = [];
  if (merit >= 85) medals.push({ icon: "🛡️", label: "Kỷ Luật Thép", tone: "ok", desc: "Điểm kỷ luật từ 85 trở lên (đang \"Vào guồng\", nhận ×1.25 Quân công)." });
  const bestDayStreak = habits.reduce((max, h) => usesWeeklyFlame(h) ? max : Math.max(max, calc(h).best), 0);
  const bestWeekStreak = habits.reduce((max, h) => usesWeeklyFlame(h) ? Math.max(max, calc(h).best) : max, 0);
  const eqStreak = Math.max(bestDayStreak, bestWeekStreak >= 4 ? 30 : bestWeekStreak >= 2 ? 14 : bestWeekStreak >= 1 ? 7 : 0);
  if (eqStreak >= 7) {
    const isWkBest = bestWeekStreak > 0 && (bestWeekStreak >= 4 ? 30 : bestWeekStreak >= 2 ? 14 : 7) >= bestDayStreak;
    const streakLabel = eqStreak >= 30 ? "Bất Bại · 30N" : eqStreak >= 14 ? "Bất Bại · 14N" : "Bất Bại · 7N";
    const desc = isWkBest
      ? `Có thói quen tuần từng giữ chuỗi ${bestWeekStreak} tuần liên tiếp (mốc 1 / 2 / 4 tuần).`
      : `Có thói quen từng giữ chuỗi liên tiếp ${bestDayStreak} ngày (mốc 7 / 14 / 30 ngày).`;
    medals.push({ icon: "🔥", label: streakLabel, tone: "fire", desc });
  }
  const topRank = habits.reduce((max, h) => h.type === "ranked" ? Math.max(max, bestRank(h)) : max, 0);
  if (topRank >= 5) {
    medals.push({ icon: topRank === 6 ? "👑" : "💎", label: RANKS[topRank - 1], tone: "gold", desc: topRank === 6 ? `Đã từng đạt mức Quân công cao nhất (${RANKS[5]}) ở một thói quen phân cấp.` : `Đã từng đạt mức Quân công ${RANKS[4]} ở một thói quen phân cấp.` });
  }
  if (isVictory) medals.push({ icon: "🚩", label: "Toàn Thắng", tone: "crimson", desc: "Hôm nay bạn đã hoàn thành 100% thói quen theo lịch (+15 Quân công thưởng thêm)." });

  const medalsHtml = medals.length
    ? `<div class="medal-strip" aria-label="Huân chương chiến tích. Chạm vào từng huân chương để xem ý nghĩa.">${medals.map(m =>
        `<button type="button" class="medal-chip tone-${m.tone}" data-medal="${escapeHtml(m.desc)}" title="${escapeHtml(m.desc)}"><span aria-hidden="true">${m.icon}</span>${m.label}</button>`
      ).join("")}</div>`
    : "";

  const heroEl = $("hero");
  applyTitleTheme(info, rusted);
  heroEl.style.setProperty("--tier-c", "var(--tc)");
  heroEl.classList.toggle("has-tier", !rusted);
  heroEl.classList.toggle("is-victory", isVictory);

  const crestSvg = tierCrestSvg(info.tier, Math.min(16, Math.floor((info.lv - 1) / 3)), info.sub);
  const todaySubLabel = scheduledToday.length === 0 && n
    ? (skipCount ? `Đã bỏ qua ${skipCount} thói quen hôm nay` : "Không có quân vụ theo lịch")
    : frzCount && skipCount
      ? `❄️ ${frzCount} đang nghỉ · Bỏ qua ${skipCount}`
      : frzCount
        ? `❄️ ${frzCount} thói quen đang nghỉ`
        : skipCount
          ? `Bỏ qua ${skipCount} thói quen hôm nay`
          : "Quân vụ hôm nay";

  heroEl.innerHTML = `
    ${heroOrnaments(info.tier)}
    <div class="career-box${rusted ? " is-rusted" : ""}${promoLocked ? " is-locked" : ""}" style="--tier-c:var(--tc)">
      <div class="career-head">
        <div class="career-crest" title="${rusted ? "Huy hiệu bị xỉn màu do Điểm kỷ luật dưới 50" : info.full}">${rusted ? "" : crestDeco(info.tier)}${crestSvg}</div>
        <div class="career-ident">
          <div class="career-title">${info.title} · Bậc ${info.sub}/3</div>
          <div class="career-level">Cấp ${info.lv} · ${info.group}${EMBLEM_NAMES[info.tier] ? " · " + EMBLEM_NAMES[info.tier] : ""}</div>
        </div>
        <div class="career-actions">
          <button class="merit-pill" type="button" data-open-help aria-haspopup="dialog" aria-controls="helpModal" title="Xem giải thích Điểm kỷ luật" style="--mc:${meritCol}">📜 Điểm kỷ luật: ${merit}/100 (${multTxt})${statusTag}</button>
          <button class="merit-pill rank-gallery-btn" type="button" data-open-gallery aria-haspopup="dialog" aria-controls="rankGalleryModal" title="Xem 51 cấp quân hàm">🎖️ Quân hàm</button>
        </div>
      </div>
      ${medalsHtml}
      ${heroDivider(info.tier, info.sub)}
      <div class="career-progress">
        <div class="career-bar-labels"><span>Tiến độ thăng cấp</span><b>${promoLocked ? "🔒 100%" : `${pct}%`}</b></div>
        <div class="bar" title="Quân công thăng cấp"><i style="width:${pct}%;background:${promoLocked ? "var(--mut)" : "var(--grad-bar)"}"></i></div>
        <div class="career-next${promoLocked ? " locked-note" : ""}">${progressNote}</div>
      </div>
      <div class="career-today">
        <div class="ring">
          <svg viewBox="0 0 52 52">
            <circle class="t" cx="26" cy="26" r="22"/>
            <circle class="p" cx="26" cy="26" r="22" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - ratio)}"/>
          </svg>
          <b>${d}/${activeTotal}</b>
        </div>
        <div class="career-today-copy">
          <div class="hl">${heroTitle}</div>
          <div class="lbl">${todaySubLabel}</div>
        </div>
        ${isVictory ? `<button type="button" class="victory-stamp" data-medal="Đại Thắng: bạn đã hoàn thành toàn bộ thói quen theo lịch hôm nay." title="Hoàn thành toàn bộ thói quen hôm nay">ĐẠI THẮNG</button>` : ""}
      </div>
    </div>`;

  const todoBtn = $("todoFilterBtn");
  todoBtn.hidden = store.tab !== "today" || (scheduledToday.length === 0 && d === 0);
  todoBtn.classList.toggle("on", store.onlyDone);
  const doneCount = todayVisible.filter(h => isDone(h, tk)).length;
  todoBtn.textContent = store.onlyDone ? `Hoàn thành (${doneCount})` : "Hoàn thành";

  const visibleHabits = store.onlyDone
    ? todayVisible.filter(h => isDone(h, tk))
    : todayVisible;
  const nowSlot = hr < 12 ? "morning" : hr < 18 ? "afternoon" : "evening";
  const hasSlots = visibleHabits.some(h => slotOf(h));
  const byTime = (a, b) => Number(settled(a)) - Number(settled(b)) || (a.time || "99:99").localeCompare(b.time || "99:99");
  const groups = hasSlots
    ? SLOTS.map(s => ({ s, items: visibleHabits.filter(h => slotOf(h) === s.id).sort(byTime) })).filter(g => g.items.length)
    : [{ s: null, items: visibleHabits.slice().sort(byTime) }];
  const cardsHtml = groups.map(g => {
    const head = g.s
      ? `<div class="slot-hd${g.s.id === nowSlot ? " now" : ""}"><span>${g.s.ic} ${g.s.nm}</span>${g.s.id === nowSlot ? "<i>Bây giờ</i>" : ""}<em>${g.items.filter(h => isDone(h, tk)).length}/${g.items.length}</em></div>`
      : "";
    return head + g.items.map(h => card(h, today)).join("");
  }).join("");

  const offToday = store.onlyDone ? [] : habits.filter(h => !isDone(h, tk) && (!isScheduled(h, today) || isSkipped(h, tk)));
  const offHtml = offToday.length
    ? `<div class="off-wrap${store.showOff ? " open" : ""}">
        <button type="button" class="off-toggle" data-offtoggle="1" aria-expanded="${store.showOff}">
          <span>📅 Không có lịch hôm nay</span><em>${offToday.length}</em><i aria-hidden="true">›</i>
        </button>
        ${store.showOff ? offToday.map(h => card(h, today).replace('class="card habit-card', 'class="card habit-card off-today')).join("") : ""}
      </div>`
    : "";

  let rescueHtml = "";
  if (!store.onlyDone && n > 0) {
    const rescue = getStreakRescueState(Date.now());
    if (rescue.items.length > 0) {
      const top = rescue.top;
      const expanded = !!store.rescueExpanded;
      const shown = expanded ? rescue.items : rescue.items.slice(0, 3);
      const moreCount = rescue.items.length - shown.length;
      const titleTxt = rescue.urgency === "critical"
        ? (rescue.items.length === 1 ? `Sắp mất chuỗi ${top.streak} ${top.unit}` : `${rescue.items.length} chuỗi sắp tắt lửa`)
        : (rescue.items.length === 1 ? `Giữ chuỗi ${top.streak} ${top.unit}` : `${rescue.items.length} chuỗi cần giữ`);
      const rows = shown.map(it => {
        const shortUnit = it.weekly ? "t" : "n";
        const metaParts = [];
        if (it.subMeta) metaParts.push(it.subMeta);
        if (it.milestoneHint) metaParts.push(it.milestoneHint);
        const subLine = metaParts.length
          ? metaParts.map(escapeHtml).join(" · ")
          : (it.minCue ? escapeHtml(it.minCue) : `Đang chuỗi ${it.streak} ${it.unit}`);
        const actBtn = it.ranked
          ? `<button type="button" class="rescue-act is-primary" data-h="${it.id}" data-rescue-rank="1">Mức</button>`
          : `<button type="button" class="rescue-act is-primary" data-h="${it.id}" data-rescue-done="1">Tích</button>`;
        const frzBtn = it.canFreeze
          ? `<button type="button" class="rescue-act is-frz" data-h="${it.id}" data-rescue-frz="1" title="Đóng băng để bảo vệ chuỗi" aria-label="Đóng băng ${escapeHtml(it.name)}">${FROST}</button>`
          : "";
        return `<div class="rescue-row">
          <span class="rescue-ico" aria-hidden="true">${escapeHtml(it.icon)}</span>
          <div class="rescue-copy">
            <div class="rescue-name">
              <b>${escapeHtml(it.name)}</b>
              <em class="rescue-st">🔥${it.streak}${shortUnit}</em>
            </div>
            <span class="rescue-sub">${subLine}</span>
          </div>
          <div class="rescue-btns">${frzBtn}${actBtn}</div>
        </div>`;
      }).join("");
      const moreBtn = moreCount > 0
        ? `<button type="button" class="rescue-more" data-rescue-toggle="1">+${moreCount} chuỗi khác</button>`
        : (expanded && rescue.items.length > 3 ? `<button type="button" class="rescue-more" data-rescue-toggle="1">Thu gọn</button>` : "");
      const isAndroid = !!window.FocusAndroid?.isAndroid;
      const isDesktop = !!window.FocusDesktop?.isDesktop;
      const notifSupported = isAndroid || isDesktop || ("Notification" in window);
      const notifEnabled = localStorage.getItem(NOTIF_KEY) === "1" && (
        isAndroid
          ? !!window.FocusAndroid?.hasNotificationPermission?.()
          : isDesktop
            ? true
            : ("Notification" in window && Notification.permission === "granted")
      );
      const notifBtn = notifSupported
        ? (notifEnabled
            ? `<button type="button" class="rescue-notif is-on" data-rescue-notif-test="1">🔔 Thử nhắc</button>`
            : `<button type="button" class="rescue-notif" data-rescue-notif="1">🔔 Bật nhắc 20:30</button>`)
        : "";
      const footHtml = (moreBtn || notifBtn)
        ? `<div class="rescue-foot">${moreBtn}${notifBtn}</div>`
        : "";
      rescueHtml = `<section class="streak-rescue urg-${rescue.urgency}" role="region" aria-label="Cảnh báo giữ chuỗi" data-rescue-card="1">
        <div class="rescue-hd">
          <div class="rescue-ht">
            <span class="rescue-fire" aria-hidden="true">${rescue.urgency === "critical" ? "⏰" : "🔥"}</span>
            <strong>${escapeHtml(titleTxt)}</strong>
          </div>
          <span class="rescue-clock" data-rescue-clock="1" data-target-ms="${Date.now() + rescue.leftMs}">Còn ${escapeHtml(rescue.countdown)}</span>
        </div>
        <div class="rescue-list">${rows}</div>
        ${footHtml}
      </section>`;
    }
  }

  $("list").innerHTML = n
    ? (rescueHtml + (visibleHabits.length
      ? cardsHtml
      : scheduledToday.length === 0
        ? (offToday.length ? "" : '<p class="hint">Hôm nay không có thói quen theo lịch.</p>')
        : (store.onlyDone ? '<p class="hint">Chưa có thói quen nào hoàn thành hôm nay. Cố lên!</p>' : '<p class="hint">Tuyệt vời! Bạn đã xong hết các thói quen hôm nay 🎉</p>')) + offHtml)
    : '<p class="hint">Chưa có thói quen nào. Bấm nút bên dưới để tạo mới.</p>';

  // ---- Tab Hôm qua ----
  const yestScheduled = habits.filter(h => habitStartKey(h) <= yk && isDue(h, yesterday));
  const yestVisible = habits.filter(h =>
    (habitStartKey(h) <= yk && (isScheduled(h, yesterday) || isWeekly(h))) ||
    isDone(h, yk) || isSkipped(h, yk) || isSelfFrozen(h, yk)
  );
  const yDone = yestScheduled.filter(h => isDone(h, yk)).length;
  const yFrz = yestScheduled.filter(h => !isDone(h, yk) && isFrozen(h, yk)).length;
  const yActiveTotal = Math.max(0, yestScheduled.length - yFrz);
  const yGlobal = !!store.globalRest[yk];
  const yGlobalChk = canGlobalRest(yesterday);
  const yGlobalBlocked = !yGlobal && !yGlobalChk.ok;
  const yGlobalTitle = yGlobal
    ? "Hủy nghỉ cả ngày hôm qua"
    : yGlobalBlocked
      ? yGlobalChk.msg
      : (yGlobalChk.skippedHabits?.length ? `Nghỉ cho ${yGlobalChk.eligibleCount} thói quen còn lượt (${yGlobalChk.skippedHabits.length} giữ nguyên)` : "Đóng băng toàn bộ chuỗi hôm qua");
  const yestDateTxt = yesterday.toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric" });
  const yestStatTxt = yGlobal && yActiveTotal === 0
    ? "Đã bật Nghỉ cả ngày hôm qua"
    : yGlobal && yActiveTotal > 0
      ? (yDone >= yActiveTotal ? `Nghỉ ${yFrz} · hoàn thành ${yDone}/${yActiveTotal} 🎉` : `Nghỉ ${yFrz} · đã hoàn thành ${yDone}/${yActiveTotal}`)
      : yActiveTotal === 0
        ? (yFrz ? `❄️ ${yFrz} thói quen nghỉ hôm qua` : "Không có quân vụ theo lịch")
        : yDone >= yActiveTotal
          ? `Hoàn thành ${yDone}/${yActiveTotal} 🎉`
          : `Đã hoàn thành ${yDone}/${yActiveTotal}`;

  const yestHdr = n
    ? `<section class="card yest-hdr">
        <div class="yest-copy">
          <b>Hôm qua · ${yestDateTxt}</b>
          <span>${yestStatTxt}</span>
        </div>
        <button type="button" class="yest-rest-btn${yGlobal ? " on" : ""}${yGlobalBlocked ? " blocked" : ""}" data-yestglobal="1" title="${escapeHtml(yGlobalTitle)}" aria-disabled="${yGlobalBlocked}">${yGlobal ? "❄️ Hủy nghỉ" : "❄️ Nghỉ cả ngày"}</button>
      </section>`
    : "";

  const yHasSlots = yestVisible.some(h => slotOf(h));
  const byYestTime = (a, b) => (a.time || "99:99").localeCompare(b.time || "99:99");
  const yGroups = yHasSlots
    ? SLOTS.map(s => ({ s, items: yestVisible.filter(h => slotOf(h) === s.id).sort(byYestTime) })).filter(g => g.items.length)
    : [{ s: null, items: yestVisible.slice().sort(byYestTime) }];
  const yCardsHtml = yGroups.map(g => {
    const head = g.s
      ? `<div class="slot-hd"><span>${g.s.ic} ${g.s.nm}</span><em>${g.items.filter(h => isDone(h, yk)).length}/${g.items.length}</em></div>`
      : "";
    return head + g.items.map(h => card(h, yesterday)).join("");
  }).join("");

  const offYest = habits.filter(h => !yestVisible.includes(h));
  const offYestHtml = offYest.length
    ? `<div class="off-wrap${store.showOffYest ? " open" : ""}">
        <button type="button" class="off-toggle" data-yestofftoggle="1" aria-expanded="${store.showOffYest}">
          <span>📅 Không có lịch hôm qua</span><em>${offYest.length}</em><i aria-hidden="true">›</i>
        </button>
        ${store.showOffYest ? offYest.map(h => card(h, yesterday).replace('class="card habit-card', 'class="card habit-card off-today')).join("") : ""}
      </div>`
    : "";

  $("yesterdayList").innerHTML = n
    ? (yestHdr + (yestVisible.length ? yCardsHtml : '<p class="hint">Hôm qua không có thói quen theo lịch.</p>') + offYestHtml)
    : '<p class="hint">Chưa có thói quen nào.</p>';

  store.listHintWanted = scheduledToday.length > 0 || visibleHabits.length > 0;
  store.statsStale = true;
  if (store.tab === "stats") ensureStats(); else prewarmStats();
  applyTabUi();
  store.last = null;
  saveLocalState();
  requestReminders();
}
