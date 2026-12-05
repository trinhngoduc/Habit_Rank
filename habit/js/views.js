import {
  RANKS, DAYS, RANK_XP, FLAME_NAMES, FLAME_BONUS, EMBLEM_NAMES,
  SLOTS, WD_FULL, $, key, add, escapeHtml, today, tk, yk, week,
  formatShortDate, bonusTxt, flameTier, slotOf, titleIndexOf, getLevelAt,
  reduceMotion, store, saveLocalState, requestReminders
} from "./core.js";
import {
  FROST, sh, EMPTY, flameSvg, tierCrestSvg, crestDeco, heroDivider, heroOrnaments
} from "./svg.js";
import {
  habitStartKey, isScheduled, isWeekly, isSkipped, isDone, isSelfFrozen,
  isFrozen, weekStats, isDue, canFreeze, canGlobalRest, getCardRestWarning,
  calc, calcCareer, bestRank, monthInfo, monthAgg, habitMonth, habitScheduleLabel
} from "./logic.js";
import { applyTitleTheme } from "./ui.js";

// ---- Render Thẻ Thói Quen Hôm Nay ----
export function card(h) {
  const s = calc(h);
  const rk = h.type === "ranked";
  const weekly = isWeekly(h);
  const tdDone = isDone(h, tk);
  const tdSkipped = isSkipped(h, tk);
  const tdFrz = isFrozen(h, tk);
  const isFrzToday = isSelfFrozen(h, tk);
  const frzCheck = canFreeze(h, tk);
  const canToggleFreeze = isFrzToday || frzCheck.ok;
  const frzTitle = isFrzToday ? "Bỏ tạm nghỉ" : (canToggleFreeze ? "Nghỉ hôm nay" : frzCheck.msg);
  const crit = Array.isArray(h.criteria) ? h.criteria : ["", "", "", "", "", ""];
  const safeIcon = escapeHtml(h.icon || "✨");
  const stamp = h.type !== "ranked" && h.difficulty === 3 ? '<span class="diff-stamp" title="Rất khó · tương ứng Cao Thủ">CAO THỦ</span>' : "";

  const cells = week.map((d, i) => {
    const k = key(d);
    const done = isDone(h, k);
    const skipped = !done && isSkipped(h, k);
    const frz = !done && !skipped && isFrozen(h, k);
    const sched = isScheduled(h, d);
    const ed = k <= tk && sched;
    const missedYest = k === s.missedKey && sched && s.missed;
    const cls = [
      "day",
      done && "on",
      frz && "frz",
      skipped && "skip",
      ed && "ed",
      !sched && "off-sched",
      k === tk && "now",
      missedYest && "missed-yest",
      store.last === h.id + k && "pop"
    ].filter(Boolean).join(" ");

    const dotInner = done ? (rk ? sh(h.logs[k].rank) : "✓") : (frz ? FROST : (skipped ? "↷" : ""));
    const dayTitle = !sched
      ? `${DAYS[i]} · Ngày nghỉ theo lịch`
      : skipped
        ? `${DAYS[i]} (${d.getDate()}/${d.getMonth() + 1}) · Đã bỏ qua`
        : missedYest
          ? "Buổi trước bỏ lỡ — làm lại hôm nay để giữ đà!"
          : `${DAYS[i]} (${d.getDate()}/${d.getMonth() + 1})`;
    return `<button class="${cls}" data-h="${h.id}" data-k="${k}" ${ed ? "" : "disabled"} aria-label="${DAYS[i]} ngày ${d.getDate()}${!sched ? " (ngày nghỉ theo lịch)" : skipped ? " (đã bỏ qua)" : missedYest ? " (buổi trước bỏ lỡ)" : ""}" title="${dayTitle}">
      <span class="dot${rk && done ? " s" : ""}">${dotInner}</span>
      <span class="dn">${DAYS[i]}</span>
    </button>`;
  }).join("");

  let weekEditor = "";
  const wkK = store.wkSel[h.id];
  if (rk && wkK) {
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

  const todayLog = h.logs[tk];
  const activeRank = (todayLog && !todayLog.frozen && !todayLog.skipped) ? todayLog.rank : 0;
  const activeCrit = activeRank && crit[activeRank - 1] ? crit[activeRank - 1] : "";

  const act = rk
    ? `<button class="big sq rank-open${tdDone ? " on-rank" : ""}" type="button" data-h="${h.id}" data-rankopen="1" aria-haspopup="dialog" aria-label="Chọn Quân công hôm nay">${tdDone ? sh(h.logs[tk].rank) : EMPTY}</button>`
    : `<button class="big${tdDone ? " on" : ""}" data-h="${h.id}" data-big="1" aria-pressed="${tdDone}" aria-label="Hoàn thành hôm nay">✓</button>`;

  const eqDays = s.cur;
  const ft = flameTier(eqDays);
  const wk = weekly ? weekStats(h, today) : null;
  const wkPill = wk ? `<span class="wk-prog${wk.met ? " met" : ""}" title="Tuần này: ${wk.count}/${wk.target} lần" data-tip="Thói quen không cố định ngày: đã tích ${wk.count}/${wk.target} lần tuần này. Có thể bấm ⏭️ để bỏ qua hôm nay nếu chưa định làm.">${wk.count}/${wk.target}</span>` : "";
  const flCls = tdFrz && !tdDone ? "fl frz" : (s.cur ? `fl lit ft${ft}${tdDone ? " hot" : ""}` : "fl");
  const flIcon = tdFrz && !tdDone ? FROST : flameSvg(ft || 1);
  const flTitle = `Chuỗi hiện tại ${s.cur} ngày${FLAME_NAMES[ft] ? " · " + FLAME_NAMES[ft] : ""}${FLAME_BONUS[ft] ? " · Thưởng " + bonusTxt(ft) + " Quân công" : ""} · Kỷ lục ${s.best}`;

  const skipQuickBtn = weekly && !tdDone && !tdSkipped && !store.globalRest[tk] && !wk?.met
    ? `<button class="skip-quick-btn" type="button" data-h="${h.id}" data-skip="1" title="Bỏ qua hôm nay (chỉ tính tuần)" aria-label="Bỏ qua hôm nay">⏭️</button>`
    : "";

  const menuFirstAction = weekly
    ? `<button class="habit-menu-btn${tdSkipped ? " on" : ""}" type="button" data-h="${h.id}" data-skip="1"><span>⏭️</span><span>${tdSkipped ? "Hủy bỏ qua" : "Bỏ qua hôm nay"}</span></button>`
    : `<button class="habit-menu-btn${isFrzToday ? " on" : ""}" type="button" data-h="${h.id}" data-frz="1" title="${escapeHtml(frzTitle)}" ${canToggleFreeze ? "" : "disabled"}><span>❄️</span><span>${isFrzToday ? "Hủy nghỉ" : "Nghỉ hôm nay"}</span></button>`;

  const rw = !store.globalRest[yk] ? getCardRestWarning(h) : null;
  const restWarnHtml = rw
    ? `<div class="card-rest-warn" role="status"><span>⚠️</span><span>${rw.kind === "yesterday" ? "Hôm qua đã nghỉ — hôm nay cần hoàn thành để tránh nghỉ 2 ngày liên tiếp." : `Buổi trước (${formatShortDate(rw.prevKey)}) đã nghỉ — hôm nay không thể nghỉ tiếp.`}</span></div>`
    : "";

  const skipBarHtml = tdSkipped
    ? `<div class="card-skip-bar"><span>⏭️ Đã bỏ qua hôm nay · không trừ điểm kỷ luật</span><button type="button" class="skip-undo-btn" data-h="${h.id}" data-skip="1">Hoàn tác</button></div>`
    : "";

  return `<section class="card habit-card${tdDone ? " done" : (tdFrz ? " frozen" : (tdSkipped ? " skipped" : ""))}" data-habit-id="${h.id}">
    <div class="top">
      <div class="ico drag-handle" data-drag-handle="1" title="Nhấn giữ để đổi vị trí">${safeIcon}</div>
      <div class="meta drag-handle" data-drag-handle="1" title="Nhấn giữ để đổi vị trí">
        <div class="name-row">
          <div class="name">${escapeHtml(h.name)}</div>
          ${h.time ? `<span class="time-tag" title="Giờ thực hiện">${h.time}</span>` : ""}
          <span class="${flCls}" title="${flTitle}" data-tip="${flTitle}. Tích thói quen mỗi ngày để giữ chuỗi."><span>${flIcon}</span>${s.cur}</span>
          ${wkPill}
        </div>
      </div>
      ${stamp}
      <div class="card-controls">
        ${skipQuickBtn}
        ${act}
        <details class="habit-menu">
          <summary aria-label="Thao tác thói quen" title="Thao tác">⋮</summary>
          <div class="habit-menu-items">
            ${menuFirstAction}
            <button class="habit-menu-btn" type="button" data-h="${h.id}" data-edit="1"><span>✏️</span><span>Chỉnh sửa</span></button>
            <button class="habit-menu-btn danger" type="button" data-h="${h.id}" data-del="1"><span>🗑️</span><span>Xóa</span></button>
          </div>
        </details>
      </div>
    </div>
    ${restWarnHtml}
    ${skipBarHtml}
    <div class="week">${cells}</div>
    ${activeCrit ? `<div class="today-criterion"><span>Hôm nay</span><b>${escapeHtml(activeCrit)}</b></div>` : ""}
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
            ? (store.globalRest[selK] ? "Ngày nghỉ toàn cục (❄️)" : "Đang đóng băng (❄️)")
            : skipped
              ? "Đã bỏ qua (⏭️)"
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
            ${weekly
              ? `<button class="opt${skipped ? " on" : ""}" data-h="${h.id}" data-hmskip="${selK}">⏭️ ${skipped ? "Hủy bỏ qua" : "Bỏ qua"}</button>`
              : `<button class="opt${isSelfFrozen(h, selK) ? " on" : ""}${fzBlocked ? " blocked" : ""}" data-h="${h.id}" data-hmfrz="${selK}" title="${escapeHtml(fzBlocked ? frzChk.msg : (isSelfFrozen(h, selK) ? "Bỏ nghỉ ngày này" : "Nghỉ ngày này"))}">❄️ ${isSelfFrozen(h, selK) ? "Hủy nghỉ" : "Nghỉ"}</button>`
            }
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
            <div class="all"><b>${s.best}</b><span>🏆 Kỷ lục</span></div>
          </div>
        </div>
        ${editor}
      </div>`;
    }

    return `<section class="srow${open ? " open" : ""}" data-sid="${h.id}">
      <button type="button" class="srow-hd" data-h="${h.id}" data-statopen="1" aria-expanded="${open}">
        <span class="srow-ico">${escapeHtml(h.icon || "✨")}</span>
        <span class="srow-main">
          <span class="srow-title-line">
            <span class="srow-nm">${escapeHtml(h.name)}</span>
            <span class="srow-kind ${rk ? "rk" : "tk"}">${rk ? "RANK" : "TICK"}</span>
            ${h.type !== "ranked" && h.difficulty === 3 ? '<span class="diff-stamp mini" title="Rất khó · Cao Thủ">CAO THỦ</span>' : ""}
          </span>
          <span class="srow-sub">${habitScheduleLabel(h)} · 🔥 ${s.cur}</span>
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

export function syncPagerH() {
  if (document.body.classList.contains("is-dragging-active")) return;
  const pager = $("pager");
  const l = $("list").offsetHeight, s = $("stats").offsetHeight;
  const h = pager.classList.contains("live") ? Math.max(l, s) : (store.tab === "stats" ? s : l);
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
  const from = startPx ?? (store.tab === "stats" ? -w : 0);
  const to = name === "stats" ? -w : 0;
  store.tab = name;
  ensureStats();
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

  const area = document.querySelector("main");
  const NO_SWIPE = "input, select, textarea, details[open], .hm-pager, .pv-chips, .days-selector, .crit-grid";
  let sx = 0, sy = 0, mode = "idle", w = 1, base = 0, curX = 0, samples = [];

  const canSwipe = t => {
    if (store.dragState || document.body.classList.contains("modal-open")) return false;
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
      base = store.tab === "stats" ? -w : 0;
      pager.classList.add("live");
      syncPagerH();
      track.style.transition = "none";
      track.style.willChange = "transform";
    }
    if (mode !== "swipe") return;
    let x = base + dx;
    if (x > 0) x *= 0.22;
    if (x < -w) x = -w + (x + w) * 0.22;
    curX = x;
    samples.push({ x, t: e.timeStamp });
    if (samples.length > 6) samples.shift();
    track.style.transform = `translate3d(${x}px,0,0)`;
  }, { passive: true });

  area.addEventListener("touchend", () => {
    if (mode !== "swipe") { mode = "idle"; return; }
    mode = "idle";
    const moved = curX - base, v = velocity();
    const dirStats = moved < 0;
    const flick = Math.abs(v) > 0.4 && Math.abs(moved) > 20 && (v < 0) === dirStats;
    const go = Math.abs(moved) > w * 0.28 || flick;
    const valid = (dirStats && store.tab === "today") || (!dirStats && store.tab === "stats");
    if (go && valid) animateTab(store.tab === "today" ? "stats" : "today", curX, Math.abs(v));
    else animateTab(store.tab, curX, Math.abs(v));
  }, { passive: true });
  area.addEventListener("touchcancel", () => {
    if (mode === "swipe") animateTab(store.tab, curX, 0);
    mode = "idle";
  }, { passive: true });
}

// ---- Render Toàn Bộ Giao Diện ----
export function render() {
  const habits = store.habits;
  const settled = h => (isDone(h, tk) || isSkipped(h, tk) || (isWeekly(h) && weekStats(h, today).met)) && !store.holdIds.has(h.id);
  const n = habits.length;
  const scheduledToday = habits.filter(h => isDue(h, today));
  const todayVisible = habits.filter(h => isScheduled(h, today) || isDone(h, tk) || isSkipped(h, tk));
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
  const gChk = canGlobalRest();
  const gBlocked = !gFrz && !gChk.ok;
  $("globalFreezeBtn").classList.toggle("on", gFrz);
  $("globalFreezeBtn").classList.toggle("blocked", gBlocked);
  $("globalFreezeBtn").setAttribute("aria-disabled", String(gBlocked));
  $("globalFreezeBtn").title = gFrz ? "Tắt chế độ nghỉ hôm nay" : gBlocked ? gChk.msg : "Đóng băng toàn bộ chuỗi hôm nay";
  $("globalFreezeBtn").setAttribute("aria-label", gFrz ? "Đang nghỉ" : "Nghỉ hôm nay");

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
    if (gFrz || (scheduledToday.length > 0 && frzCount === scheduledToday.length && d === 0)) {
      heroTitle = "Ngày nghỉ ngơi. Chuỗi được bảo lưu!";
    }
    else if (scheduledToday.length === 0) heroTitle = skipCount ? "Đã bỏ qua thói quen linh hoạt hôm nay" : "Hôm nay không có thói quen theo lịch";
    else if (d >= activeTotal) heroTitle = "Xong hết hôm nay. Giữ vững chuỗi nhé!";
    else heroTitle = `Còn ${activeTotal - d} việc nhỏ hôm nay`;
  }

  const isVictory = scheduledToday.length > 0 && activeTotal > 0 && d >= activeTotal && !gFrz;
  const medals = [];
  if (merit >= 85) medals.push({ icon: "🛡️", label: "Kỷ Luật Thép", tone: "ok", desc: "Điểm kỷ luật từ 85 trở lên (đang \"Vào guồng\", nhận ×1.25 Quân công)." });
  const bestStreak = habits.reduce((max, h) => Math.max(max, calc(h).best), 0);
  if (bestStreak >= 7) {
    const streakLabel = bestStreak >= 30 ? "Bất Bại · 30N" : bestStreak >= 14 ? "Bất Bại · 14N" : "Bất Bại · 7N";
    medals.push({ icon: "🔥", label: streakLabel, tone: "fire", desc: `Có thói quen từng giữ chuỗi liên tiếp ${bestStreak} ngày (mốc 7 / 14 / 30 ngày).` });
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
    ? (skipCount ? `⏭️ Đã bỏ qua ${skipCount} thói quen hôm nay` : "Không có quân vụ theo lịch")
    : frzCount
      ? `❄️ ${frzCount} thói quen đang nghỉ`
      : skipCount
        ? `⏭️ ${skipCount} bỏ qua hôm nay`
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
    return head + g.items.map(h => card(h)).join("");
  }).join("");

  const hasPendingAfterGlobalRest = store.globalRest[yk] && !store.globalRest[tk] && scheduledToday.some(h => !isWeekly(h) && !isDone(h, tk) && !isFrozen(h, tk) && !isSkipped(h, tk));
  const globalRestWarnHtml = hasPendingAfterGlobalRest && !store.onlyDone
    ? `<div class="rest-warn-banner" role="status">
        <span class="rwb-ico" aria-hidden="true">⚠️</span>
        <div class="rwb-copy">
          <b>Hôm qua đã nghỉ 1 ngày</b>
          <span>Hôm nay không thể nghỉ 2 ngày liên tiếp — hãy hoàn thành các thói quen bên dưới để giữ chuỗi!</span>
        </div>
      </div>`
    : "";

  const offToday = store.onlyDone ? [] : habits.filter(h => !isScheduled(h, today) && !isDone(h, tk) && !isSkipped(h, tk));
  const offHtml = offToday.length
    ? `<div class="off-wrap${store.showOff ? " open" : ""}">
        <button type="button" class="off-toggle" data-offtoggle="1" aria-expanded="${store.showOff}">
          <span>📅 Không có lịch hôm nay</span><em>${offToday.length}</em><i aria-hidden="true">›</i>
        </button>
        ${store.showOff ? offToday.map(h => card(h).replace('class="card habit-card', 'class="card habit-card off-today')).join("") : ""}
      </div>`
    : "";

  $("list").innerHTML = n
    ? (globalRestWarnHtml + (visibleHabits.length
      ? cardsHtml
      : scheduledToday.length === 0
        ? (offToday.length ? "" : '<p class="hint">Hôm nay không có thói quen theo lịch.</p>')
        : (store.onlyDone ? '<p class="hint">Chưa có thói quen nào hoàn thành hôm nay. Cố lên!</p>' : '<p class="hint">Tuyệt vời! Bạn đã xong hết các thói quen hôm nay 🎉</p>')) + offHtml)
    : '<p class="hint">Chưa có thói quen nào. Bấm nút bên dưới để tạo mới.</p>';
  store.listHintWanted = scheduledToday.length > 0 || visibleHabits.length > 0;
  store.statsStale = true;
  if (store.tab === "stats") ensureStats(); else prewarmStats();
  applyTabUi();
  store.last = null;
  saveLocalState();
  requestReminders();
}
