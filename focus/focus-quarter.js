'use strict';
/* focus-quarter.js — Kế hoạch quý (12 Tuần) & Lịch sử quý nhiều năm.
   Các file focus-*.js dùng chung biến toàn cục: giữ nguyên thứ tự nạp trong focus.html. */

const Q12_STATUS = [
 ['todo', 'Chưa bắt đầu', '#94a3b8'],
 ['doing', 'Đang thực hiện', '#4466f2'],
 ['done', 'Hoàn thành', '#10b981'],
 ['paused', 'Tạm dừng', '#f59e0b']
];
const Q12_GOAL_STAT_ORD = { doing: 0, todo: 1, paused: 2, done: 3 };

function q12SortMode(cycle) {
 return cycle?.sort === 'manual' ? 'manual' : 'auto';
}
function q12ClearManualOrder(cycle) {
 if (!cycle) return;
 (cycle.actions || []).forEach(a => { delete a.ord; });
 cycle.sort = 'auto';
 delete cycle.lastAutoSort;
 delete cycle.sortDir;
}
function q12SortActions(cycle, actions) {
 const arr = [...(actions || [])];
 if (arr.length < 2) return arr;
 const mode = q12SortMode(cycle);
 const goalIdx = new Map((cycle?.goals || []).map((g, i) => [g.id, i]));
 const listIdx = new Map(visibleLists().map((l, i) => [l.id, i]));
 const origIdx = new Map((cycle?.actions || []).map((a, i) => [a.id, i]));
 const byName = (a, b) => String(a.t || '').localeCompare(String(b.t || ''), 'vi', { sensitivity: 'base' });
 const byWeekDesc = (a, b) => (b.wk || 1) - (a.wk || 1);
 const byGoal = (a, b) => (goalIdx.has(a.gid) ? goalIdx.get(a.gid) : 999999) - (goalIdx.has(b.gid) ? goalIdx.get(b.gid) : 999999);
 const byList = (a, b) => {
  const la = listOf(a).id, lb = listOf(b).id;
  return (listIdx.has(la) ? listIdx.get(la) : 999999) - (listIdx.has(lb) ? listIdx.get(lb) : 999999);
 };
 const byOrig = (a, b) => (origIdx.get(a.id) ?? 0) - (origIdx.get(b.id) ?? 0);

 return arr.sort((a, b) => {
  const doneDiff = Number(!!a.done) - Number(!!b.done);
  if (doneDiff) return doneDiff;
  if (mode === 'manual') {
   const ao = Number.isFinite(a.ord), bo = Number.isFinite(b.ord);
   if (ao && bo && a.ord !== b.ord) return a.ord - b.ord;
   if (ao !== bo) return ao ? -1 : 1;
  }
  return byWeekDesc(a, b) || byGoal(a, b) || byList(a, b) || byName(a, b) || byOrig(a, b);
 });
}
function q12ResetActionSort() {
 const cycle = q12Cur();
 q12ClearManualOrder(cycle);
 save(); render();
 toast('Đã sắp xếp lại theo Tuần · Mục tiêu · Danh sách', 'ok');
}
function q12ReorderAction(srcId, dstId, after) {
 const cycle = q12Cur();
 if (!srcId || !dstId || srcId === dstId) return false;
 const ordered = q12SortActions(cycle, cycle.actions);
 const si = ordered.findIndex(a => a.id === srcId);
 const di0 = ordered.findIndex(a => a.id === dstId);
 if (si < 0 || di0 < 0 || !!ordered[si].done !== !!ordered[di0].done) return false;
 const [moved] = ordered.splice(si, 1);
 const di = ordered.findIndex(a => a.id === dstId);
 ordered.splice(after ? di + 1 : di, 0, moved);
 ordered.forEach((a, i) => { a.ord = i + 1; });
 cycle.sort = 'manual';
 delete cycle.lastAutoSort;
 delete cycle.sortDir;
 save(); render();
 return true;
}
function q12ReorderGoal(srcId, dstId, after) {
 const cycle = q12Cur();
 if (!srcId || !dstId || srcId === dstId) return false;
 const si = cycle.goals.findIndex(g => g.id === srcId);
 if (si < 0) return false;
 const [moved] = cycle.goals.splice(si, 1);
 const di = cycle.goals.findIndex(g => g.id === dstId);
 if (di < 0) { cycle.goals.splice(si, 0, moved); return false; }
 cycle.goals.splice(after ? di + 1 : di, 0, moved);
 save(); render();
 return true;
}
function q12SortGoalsAuto() {
 const cycle = q12Cur();
 if (cycle.goals.length < 2) return;
 cycle.goals.sort((a, b) => {
  const sa = Q12_GOAL_STAT_ORD[a.status] ?? 9, sb = Q12_GOAL_STAT_ORD[b.status] ?? 9;
  if (sa !== sb) return sa - sb;
  const pa = q12GoalStats(cycle, a.id).pct, pb = q12GoalStats(cycle, b.id).pct;
  if (pb !== pa) return pb - pa;
  return String(a.title || '').localeCompare(String(b.title || ''), 'vi', { sensitivity: 'base' });
 });
 save(); render();
 toast('Đã sắp xếp mục tiêu theo trạng thái & tiến độ', 'ok');
}

const Q12ST = {
 tab: 'exec',       // 'exec' | 'history'
 histYear: 'all',   // 'all' | '2026' ...
 histOpenId: '',    // cycle id đang mở xem chi tiết trong Lịch sử quý
 wkFilter: null,    // null = mặc định theo tuần hiện tại, 0 = xem tất cả, >0 = tuần được chọn
 goalFilter: '',
 listFilter: '',
 doneFilter: 'all',
 search: '',
 addGoalId: '',
 addListId: '',
 addWeek: 0,
 addEst: 0
};

function q12ActiveWkFilter(sm) {
 if (Q12ST.wkFilter === 0) return 0;
 if (Number.isInteger(Q12ST.wkFilter) && Q12ST.wkFilter > 0) {
  return Math.min(sm.wkCount, Q12ST.wkFilter);
 }
 return sm.curWk || 0;
}

function q12AddDays(ymd, days) {
 const d = toD(ymd);
 d.setDate(d.getDate() + days);
 return ds(d);
}

function q12FmtDmy(ymd) {
 if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return '';
 return `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(0, 4)}`;
}

function q12FmtShort(ymd) {
 if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return '';
 return `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;
}

function q12Cur() {
 if (!S.q12 || !Array.isArray(S.q12.cycles) || !S.q12.cycles.length) {
  S.q12 = normQ12(S.q12);
 }
 return S.q12.cycles.find(c => c.id === S.q12.cur) || S.q12.cycles[0];
}

function q12CycleMonday(cycle) {
 return ds(q12WeekMonday(cycle.start));
}

function q12IsStdQuarterStart(ymd) {
 if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
 if (/^\d{4}-(01|04|07|10)-01$/.test(ymd)) return true;
 return ymd === q12CalQuarter(ymd).start;
}

function q12CycleEnd(cycle) {
 if (cycle.end && /^\d{4}-\d{2}-\d{2}$/.test(cycle.end)) return cycle.end;
 if (q12IsStdQuarterStart(cycle.start)) return q12CalQuarter(cycle.start).end;
 return q12AddDays(q12CycleMonday(cycle), 90);
}

function q12CycleWeekSpan(cycle) {
 const wStart = q12CycleMonday(cycle);
 const rawEnd = q12CycleEnd(cycle);
 const lastMon = ds(q12WeekMonday(rawEnd < wStart ? wStart : rawEnd));
 const wEnd = q12AddDays(lastMon, 6);
 const spanDays = Math.max(7, Math.round((toD(wEnd) - toD(wStart)) / 864e5) + 1);
 const wkCount = Math.max(1, Math.min(26, Math.round(spanDays / 7)));
 return { wStart, wEnd, spanDays, wkCount };
}

function q12CycleDays(cycle) {
 return q12CycleWeekSpan(cycle).spanDays;
}

function q12WeekCount(cycle) {
 return q12CycleWeekSpan(cycle).wkCount;
}

function q12WeekRange(cycle, w) {
 const { wStart, wkCount } = q12CycleWeekSpan(cycle);
 const idx = Math.max(1, Math.min(wkCount, +w || 1)) - 1;
 const s = q12AddDays(wStart, idx * 7);
 const e = q12AddDays(s, 6);
 return { s, e };
}

function q12CurrentWeek(cycle) {
 const td = dstr();
 const { wStart, wkCount } = q12CycleWeekSpan(cycle);
 const diff = Math.round((toD(td) - toD(wStart)) / 864e5);
 if (diff < 0 || diff >= wkCount * 7) return 0;
 return Math.floor(diff / 7) + 1;
}

function q12GoalStats(cycle, gid) {
 const acts = cycle.actions.filter(a => a.gid === gid);
 const total = acts.length;
 const done = acts.filter(a => a.done).length;
 const pct = total ? (done / total) * 100 : 0;
 return { total, done, pct };
}

function q12WeekStats(cycle, w) {
 const acts = cycle.actions.filter(a => a.wk === w);
 const total = acts.length;
 const done = acts.filter(a => a.done).length;
 const pct = total ? Math.round((done / total) * 100) : 0;
 return { total, done, pct };
}

function q12CycleSummary(cycle) {
 const span = q12CycleWeekSpan(cycle);
 const end = q12CycleEnd(cycle);
 const totalDays = span.spanDays;
 const td = dstr();
 const diff = Math.round((toD(td) - toD(span.wStart)) / 864e5);
 const elapsedDays = diff < 0 ? 0 : Math.min(totalDays, diff + 1);
 const daysLeft = diff < 0 ? Math.abs(diff) : Math.max(0, totalDays - elapsedDays);
 const timePct = Math.round((elapsedDays / totalDays) * 100);
 const totalActs = cycle.actions.length;
 const doneActs = cycle.actions.filter(a => a.done).length;
 const execPct = totalActs ? Math.round((doneActs / totalActs) * 100) : 0;
 const totalGoals = cycle.goals.length;
 const doneGoals = cycle.goals.filter(g => g.status === 'done').length;
 const avgGoalPct = totalGoals
  ? Math.round(cycle.goals.reduce((acc, g) => acc + q12GoalStats(cycle, g.id).pct, 0) / totalGoals)
  : 0;
 const focusMins = Math.round(cycle.actions.reduce((acc, a) => acc + (a.tid ? spent(a.tid) : 0), 0));
 return {
  end, totalDays, wkCount: span.wkCount, diff, elapsedDays, daysLeft, timePct,
  totalActs, doneActs, execPct, totalGoals, doneGoals, avgGoalPct, focusMins,
  curWk: q12CurrentWeek(cycle)
 };
}

function q12FmtPct(pct) {
 if (!pct) return '0%';
 if (pct >= 100) return '100%';
 return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

function q12ScoreTone(pct, hasItems) {
 if (!hasItems) return 'mut';
 if (pct >= 85) return 'ok';
 if (pct >= 50) return 'pri';
 return 'warn';
}

function q12SortedCycles() {
 return [...S.q12.cycles].sort((a, b) => (b.start || '').localeCompare(a.start || ''));
}

function q12HeaderHtml(cycle, sm) {
 const totalCycles = S.q12.cycles.length;
 const cycOpts = q12SortedCycles().map(c => [
  c.id,
  `${esc(c.name)} (${q12FmtShort(c.start)}–${q12FmtShort(q12CycleEnd(c))})${c.status === 'archived' ? ' · Lưu trữ' : ''}`
 ]);

 let stateMeta = '';
 if (cycle.status === 'archived') {
  stateMeta = `Đã lưu trữ${cycle.closedAt ? ' ' + q12FmtDmy(cycle.closedAt) : ''}`;
 } else if (sm.diff < 0) {
  stateMeta = `Bắt đầu sau ${sm.daysLeft} ngày`;
 } else if (sm.curWk) {
  stateMeta = `Tuần ${sm.curWk} / ${sm.wkCount} · Còn ${sm.daysLeft} ngày`;
 } else {
  stateMeta = `Đã qua hạn quý · Sẵn sàng tổng kết`;
 }

 return `<header class="card q12-head">
  <div class="q12-head-l">
   <div class="q12-head-cyc">
    ${totalCycles > 1 && Q12ST.tab === 'exec'
     ? dd({ key: 'q12cyc', val: cycle.id, cls: 'q12-dd-cyc', opts: cycOpts })
     : `<h2 class="q12-cyc-name">${Q12ST.tab === 'history' ? 'Lưu trữ & Lịch sử quý' : esc(cycle.name)}</h2>`}
   </div>
   <p class="q12-head-meta">
    ${Q12ST.tab === 'exec'
     ? `<span>${q12FmtDmy(cycle.start)} → ${q12FmtDmy(sm.end)}</span><span aria-hidden="true">·</span><span>${stateMeta}</span>`
     : `<span>${totalCycles} chu kỳ đã ghi nhận</span><span aria-hidden="true">·</span><span>Theo dõi tiến bộ qua nhiều năm</span>`}
   </p>
  </div>
  <div class="q12-head-r">
   ${Q12ST.tab === 'exec' ? `<div class="q12-head-acts">
    <button type="button" class="lm q12-tool-b" data-a="q12cycedit" title="Cài đặt chu kỳ">${ic('settings')}<span>Chu kỳ</span></button>
    <button type="button" class="lm q12-tool-b" data-a="q12close" title="Tổng kết & Lưu trữ quý">${ic('archive')}<span>${cycle.status === 'archived' ? 'Tổng kết' : 'Kết thúc quý'}</span></button>
   </div>` : ''}
   <div class="seg q12-mode-seg" role="tablist" aria-label="Chế độ xem Kế hoạch quý">
    <button type="button" role="tab" aria-selected="${Q12ST.tab === 'exec'}" class="${Q12ST.tab === 'exec' ? 'on' : ''}" data-a="q12tab" data-id="exec">${ic('target')}<span>Thực thi</span></button>
    <button type="button" role="tab" aria-selected="${Q12ST.tab === 'history'}" class="${Q12ST.tab === 'history' ? 'on' : ''}" data-a="q12tab" data-id="history">${ic('history')}<span>Lịch sử quý${totalCycles > 1 ? ` (${totalCycles})` : ''}</span></button>
   </div>
   ${Q12ST.tab === 'exec'
    ? `<button type="button" class="pri q12-new-b" data-a="q12gadd">${ic('plus')}<span>Mục tiêu mới</span></button>`
    : `<button type="button" class="pri q12-new-b" data-a="q12cycnew">${ic('plus')}<span>Quý mới</span></button>`}
  </div>
 </header>`;
}

function q12KpiStripHtml(cycle, sm) {
 const activeWk = q12ActiveWkFilter(sm);
 const focusWk = activeWk || sm.curWk || 1;
 const wkSt = q12WeekStats(cycle, focusWk);
 const wkRg = q12WeekRange(cycle, focusWk);

 const execTone = q12ScoreTone(sm.execPct, sm.totalActs > 0);
 const execNote = !sm.totalActs
  ? 'Chưa có hành động'
  : sm.execPct >= 85 ? 'Đạt chuẩn thực thi ≥85%'
  : `${sm.doneActs}/${sm.totalActs} việc hoàn thành`;

 let paceVal = `${sm.timePct}%`;
 let paceTone = 'mut';
 let paceNote = `Ngày ${sm.elapsedDays}/${sm.totalDays}`;
 if (sm.diff < 0) {
  paceVal = `−${sm.daysLeft}n`;
  paceNote = `Chưa tới ngày bắt đầu`;
 } else if (sm.totalActs > 0) {
  const delta = sm.execPct - sm.timePct;
  if (delta >= 5) {
   paceTone = 'ok';
   paceNote = `Ngày ${sm.elapsedDays}/${sm.totalDays} · +${delta}% vượt nhịp`;
  } else if (delta <= -10) {
   paceTone = 'warn';
   paceNote = `Ngày ${sm.elapsedDays}/${sm.totalDays} · ${delta}% chậm nhịp`;
  } else {
   paceTone = 'pri';
   paceNote = `Ngày ${sm.elapsedDays}/${sm.totalDays} · Đúng nhịp`;
  }
 }

 const wkTone = q12ScoreTone(wkSt.pct, wkSt.total > 0);
 return `<section class="card q12-kpis" aria-label="Tổng quan thực thi quý">
  <div class="q12-kpi">
   <span class="q12-kpi-l">Điểm thực thi quý</span>
   <strong class="q12-kpi-v tone-${execTone}">${sm.totalActs ? sm.execPct + '%' : '—'}</strong>
   <small class="q12-kpi-s">${execNote}</small>
  </div>
  <div class="q12-kpi">
   <span class="q12-kpi-l">Nhịp độ chu kỳ</span>
   <strong class="q12-kpi-v tone-${paceTone}">${paceVal}</strong>
   <small class="q12-kpi-s">${paceNote}</small>
  </div>
  <div class="q12-kpi">
   <span class="q12-kpi-l">${activeWk && activeWk !== sm.curWk ? `Tuần đang lọc (T${focusWk})` : (sm.curWk ? `Tuần hiện tại (T${focusWk})` : `Tuần ${focusWk}`)}</span>
   <strong class="q12-kpi-v tone-${wkTone}">${wkSt.total ? wkSt.pct + '%' : '—'}</strong>
   <small class="q12-kpi-s">${wkSt.done}/${wkSt.total} việc · ${q12FmtShort(wkRg.s)}–${q12FmtShort(wkRg.e)}</small>
  </div>
  <div class="q12-kpi">
   <span class="q12-kpi-l">Mục tiêu trọng tâm</span>
   <strong class="q12-kpi-v">${sm.doneGoals}/${sm.totalGoals}</strong>
   <small class="q12-kpi-s">${sm.totalGoals ? `TB ${sm.avgGoalPct}%` : 'Khuyến nghị 1–3 mục tiêu'}${sm.focusMins ? ` · ${fmt(sm.focusMins)} tập trung` : ''}</small>
  </div>
 </section>`;
}

function q12CadenceHtml(cycle, sm) {
 const wkCount = sm.wkCount;
 const activeWk = q12ActiveWkFilter(sm);
 const cells = [...Array(wkCount)].map((_, idx) => {
  const w = idx + 1;
  const st = q12WeekStats(cycle, w);
  const rg = q12WeekRange(cycle, w);
  const on = activeWk === w;
  const isNow = sm.curWk === w;
  const tone = q12ScoreTone(st.pct, st.total > 0);
  const monShort = `${+rg.s.slice(8, 10)}/${+rg.s.slice(5, 7)}`;
  return `<button type="button" class="q12-wcell ${on ? 'on' : ''} ${isNow ? 'is-now' : ''} tone-${tone}" data-a="q12fw" data-id="${w}" title="Tuần ${w} (T2 ${q12FmtShort(rg.s)} – CN ${q12FmtShort(rg.e)}): ${st.done}/${st.total} hành động (${st.pct}%)" aria-label="Tuần ${w}, ${q12FmtShort(rg.s)} đến ${q12FmtShort(rg.e)}, ${st.done}/${st.total} hoàn thành">
   <div class="q12-wc-top">
    <b>T${w}</b>
    <span>${st.total ? st.pct + '%' : '—'}</span>
   </div>
   <div class="q12-wbar"><i style="width:${st.total ? st.pct : 0}%"></i></div>
   <div class="q12-wc-bot"><span>${st.done}/${st.total}</span><small class="q12-wc-d" title="Bắt đầu Thứ 2 ${q12FmtShort(rg.s)}">${monShort}</small></div>
  </button>`;
 }).join('');

 const cols = Math.min(wkCount, 14);
 const cadBtn = activeWk
  ? `<button type="button" class="lm" data-a="q12fw" data-id="0">${ic('layers')}<span>Xem tất cả</span></button>`
  : (sm.curWk ? `<button type="button" class="lm" data-a="q12fw" data-id="${sm.curWk}">${ic('calendar')}<span>Về Tuần ${sm.curWk}</span></button>` : '');
 return `<section class="card q12-cadence">
  <div class="q12-sec-h">
   <div class="q12-sec-t">
    <h3>Nhịp độ ${wkCount} tuần</h3>
    <span class="q12-sub-hint">Mỗi tuần tròn T2–CN · Chuẩn thực thi ≥85%/tuần</span>
   </div>
   ${cadBtn}
  </div>
  <div class="q12-wgrid" style="--q12-wks:${cols}">${cells}</div>
 </section>`;
}

function q12GoalsPanelHtml(cycle, sm) {
 const cycEnd = sm.end;
 const rowsHtml = cycle.goals.map(g => {
  const st = Q12_STATUS.find(x => x[0] === g.status) || Q12_STATUS[1];
  const gs = q12GoalStats(cycle, g.id);
  const active = Q12ST.goalFilter === g.id;
  const stOpts = Q12_STATUS.map(([k, lbl, col]) => [k, `<b class="ldot" style="background:${col}"></b>${lbl}`]);
  const hasCustomDates = (g.start && g.start !== cycle.start) || (g.end && g.end !== cycEnd);
  const gStart = g.start || cycle.start;
  const gEnd = g.end || cycEnd;
  const barTone = g.status === 'done' || gs.pct >= 85 ? 'ok' : 'pri';

  return `<article class="q12-gitem ${active ? 'active' : ''}" data-gid="${g.id}" draggable="true" data-q12gdrag="${g.id}">
   <div class="q12-gi-top">
    <button type="button" class="q12-glink" data-a="q12fg" data-id="${g.id}" title="Lọc hành động theo mục tiêu này">
     <span class="q12-gic" style="--gc:${esc(g.c)}">${g.icon ? esc(g.icon) : `<b class="ldot" style="background:${esc(g.c)}"></b>`}</span>
     <span class="q12-gt">${esc(g.title)}</span>
    </button>
    <div class="q12-gi-acts">
     <button type="button" class="pk" data-a="q12gedit" data-id="${g.id}" title="Sửa mục tiêu" aria-label="Sửa mục tiêu">${ic('edit')}</button>
     <button type="button" class="pk dg" data-a="q12gdel" data-id="${g.id}" title="Xóa mục tiêu" aria-label="Xóa mục tiêu">${ic('trash')}</button>
    </div>
   </div>
   ${g.target ? `<p class="q12-gtarget">Kết quả đích: ${esc(g.target)}</p>` : ''}
   <div class="q12-gi-meta">
    <div class="q12-gi-st" style="--sc:${st[2]}">
     ${dd({ key: `q12gs:${g.id}`, val: g.status, cls: 'q12-dd-st', opts: stOpts })}
    </div>
    <span class="q12-gi-stats">${gs.done}/${gs.total} việc · ${q12FmtPct(gs.pct)}${hasCustomDates ? ` · ${q12FmtShort(gStart)}–${q12FmtShort(gEnd)}` : ''}</span>
   </div>
   <div class="q12-bar tone-${barTone}"><i style="width:${Math.min(100, gs.pct).toFixed(2)}%"></i></div>
  </article>`;
 }).join('');

 return `<section class="card q12-goals-panel">
  <div class="q12-sec-h">
   <div class="q12-sec-t">
    <h3>Mục tiêu trọng tâm</h3>
    <span class="q12-sub-hint">${cycle.goals.length} mục tiêu</span>
   </div>
   ${cycle.goals.length > 1 ? `<div class="q12-gacts">
    <button type="button" class="lm" data-a="q12gsort" title="Tự động sắp xếp mục tiêu theo trạng thái & tiến độ">${ic('sort')}<span>Sắp xếp</span></button>
   </div>` : ''}
  </div>

  ${cycle.goals.length > 3 ? `<p class="q12-advice">Đang có ${cycle.goals.length} mục tiêu. Giữ 1–3 mục tiêu trọng tâm mỗi quý giúp tỷ lệ hoàn thành cao hơn.</p>` : ''}

  ${cycle.goals.length ? `<div class="q12-glist">${rowsHtml}</div>` : `<div class="nv-empty q12-empty">
   <p>Chưa có mục tiêu trọng tâm nào.</p>
   <small>Đặt 1–3 mục tiêu rõ ràng kèm kết quả đo lường được cho quý này.</small>
   <div class="q12-empty-act"><button type="button" class="pri q12-new-b" data-a="q12gadd">${ic('plus')}<span>Tạo mục tiêu đầu tiên</span></button></div>
  </div>`}

  ${cycle.goals.length ? `<button type="button" class="q12-add-row" data-a="q12gadd">${ic('plus')}<span>Thêm mục tiêu mới</span></button>` : ''}
 </section>`;
}

function q12ActionsPanelHtml(cycle, sm) {
 const wkCount = sm.wkCount;
 const activeWk = q12ActiveWkFilter(sm);
 const lists = visibleLists();
 const listMap = new Map(lists.map(l => [l.id, l]));
 const defaultAddWk = Math.min(wkCount, Q12ST.addWeek || activeWk || sm.curWk || 1);
 const defaultAddGid = (Q12ST.addGoalId && cycle.goals.some(g => g.id === Q12ST.addGoalId))
  ? Q12ST.addGoalId
  : (Q12ST.goalFilter && cycle.goals.some(g => g.id === Q12ST.goalFilter) ? Q12ST.goalFilter : (cycle.goals[0]?.id || ''));
 const defaultAddLid = (Q12ST.addListId && listMap.has(Q12ST.addListId))
  ? Q12ST.addListId
  : (Q12ST.listFilter && Q12ST.listFilter !== '__none__' && listMap.has(Q12ST.listFilter) ? Q12ST.listFilter : '');

 const goalMap = new Map(cycle.goals.map(g => [g.id, g]));
 const q = Q12ST.search.trim().toLowerCase();

 const isManualSort = q12SortMode(cycle) === 'manual';
 const filtered = q12SortActions(cycle, cycle.actions.filter(a => {
  const aLid = listOf(a).id;
  if (activeWk && a.wk !== activeWk) return false;
  if (Q12ST.goalFilter === '__none__' && a.gid) return false;
  if (Q12ST.goalFilter && Q12ST.goalFilter !== '__none__' && a.gid !== Q12ST.goalFilter) return false;
  if (Q12ST.listFilter === '__none__' && aLid !== 'inbox') return false;
  if (Q12ST.listFilter && Q12ST.listFilter !== '__none__' && aLid !== Q12ST.listFilter) return false;
  if (Q12ST.doneFilter === 'todo' && a.done) return false;
  if (Q12ST.doneFilter === 'done' && !a.done) return false;
  if (q && !a.t.toLowerCase().includes(q)) return false;
  return true;
 }));

 const goalBadge = g => `${g.icon ? esc(g.icon) + ' ' : `<b class="ldot" style="background:${esc(g.c)}"></b>`}${esc(g.title)}`;
 const listBadge = l => `<b class="ldot" style="background:${esc(l.c)}"></b>${esc(l.n)}`;
 const goalFilterOpts = [
  ['', 'Tất cả mục tiêu'],
  ...cycle.goals.map(g => [g.id, goalBadge(g)]),
  ['__none__', 'Chưa gắn mục tiêu']
 ];
 const listFilterOpts = [
  ['', 'Tất cả danh sách'],
  ...lists.map(l => [l.id, listBadge(l)]),
  ['__none__', 'Chưa gắn danh sách']
 ];
 const wkNumsDesc = [...Array(wkCount)].map((_, i) => wkCount - i);
 const wkFilterOpts = [
  ['0', `Xem tất cả ${wkCount} tuần`],
  ...wkNumsDesc.map(w => {
   const rg = q12WeekRange(cycle, w);
   return [String(w), `Tuần ${w} (${q12FmtShort(rg.s)}–${q12FmtShort(rg.e)})`];
  })
 ];
 const addGoalOpts = [
  ['', 'Không gắn mục tiêu'],
  ...cycle.goals.map(g => [g.id, goalBadge(g)])
 ];
 const addListOpts = [
  ['', 'Không gắn danh sách'],
  ...lists.map(l => [l.id, listBadge(l)])
 ];
 const addWkOpts = wkNumsDesc.map(w => [String(w), `Tuần ${w}`]);

 const rowsHtml = filtered.map(a => {
  const g = a.gid ? goalMap.get(a.gid) : null;
  const al = listOf(a);
  const linkedTask = a.tid ? task(a.tid) : null;
  const ps = linkedTask && typeof playState === 'function' ? playState(linkedTask.id) : null;
  const mins = a.tid ? spent(a.tid) : 0;
  const estVal = +a.est || 0;
  const aRg = activeWk ? q12WeekRange(cycle, activeWk) : q12WeekRange(cycle, a.wk);
  const schedBlks = a.tid && typeof wkActiveBlocksForTask === 'function' ? wkActiveBlocksForTask(a.tid, aRg.s, aRg.e) : [];
  const schedBadge = schedBlks.length ? `<button type="button" class="q12-asched" data-a="q12jumpblk" data-id="${schedBlks[0].id}" title="Đã xếp lịch · Chạm để mở trên Lịch Tuần">${ic('calendar')}<span>${wkBlockLabel(schedBlks[0])}${schedBlks.length > 1 ? ` +${schedBlks.length - 1}` : ''}</span></button>` : '';
  const metaParts = [
   schedBadge,
   estVal > 0 ? `<small class="q12-aest">${wkFmtDur(estVal)}</small>` : '',
   mins > 0 ? `<small class="q12-afoc">${fmt(mins)} đã tập trung</small>` : ''
  ].filter(Boolean).join('');
  const rowGoalOpts = [
   ['', 'Chưa gắn mục tiêu'],
   ...cycle.goals.map(x => [x.id, goalBadge(x)])
  ];
  return `<div class="q12-ar ${a.done ? 'done' : ''}" data-aid="${a.id}" draggable="true" data-q12drag="${a.id}">
   <div class="q12-ac-main">
    <button type="button" class="ck p1 ${a.done ? 'dn' : ''}" data-a="q12ack" data-id="${a.id}" aria-label="Hoàn thành"></button>
    <div class="q12-at-wrap">
     <button type="button" class="q12-at" data-a="q12aedit" data-id="${a.id}" title="Chạm để sửa">${chip(al)}${esc(a.t)}</button>
     ${metaParts ? `<div class="q12-ameta">${metaParts}</div>` : ''}
    </div>
   </div>
   <div class="q12-ac-goal">
    ${dd({ key: `q12ag:${a.id}`, val: g ? g.id : '', ph: 'Chọn mục tiêu', cls: 'q12-dd-ag', opts: rowGoalOpts })}
   </div>
   <div class="q12-ac-wk">
    ${dd({ key: `q12aw:${a.id}`, val: String(a.wk), cls: 'q12-dd-aw', opts: addWkOpts })}
   </div>
   <div class="q12-ac-acts">
    <button type="button" class="pk ${ps?.on ? 'on' : (linkedTask ? 'on' : '')}" data-a="q12send" data-id="${a.id}" title="${ps?.run ? 'Đang chạy Pomodoro · Bấm để tạm dừng' : (linkedTask ? 'Đã đưa vào Việc hôm nay · Bấm để tập trung Pomodoro' : 'Đưa vào Việc hôm nay')}">${ic(ps?.run ? 'pause' : (linkedTask ? 'play' : 'clock'))}</button>
    <button type="button" class="pk dg" data-a="q12adel" data-id="${a.id}" title="Xóa hành động" aria-label="Xóa hành động">${ic('trash')}</button>
   </div>
  </div>`;
 }).join('');

 const scopeParts = [];
 if (activeWk) {
  const rg = q12WeekRange(cycle, activeWk);
  scopeParts.push(`Tuần ${activeWk} (${q12FmtShort(rg.s)}–${q12FmtShort(rg.e)})`);
 } else if (cycle.actions.length) {
  scopeParts.push(`Tất cả ${wkCount} tuần`);
 }
 if (Q12ST.goalFilter) {
  scopeParts.push(Q12ST.goalFilter === '__none__' ? 'Chưa gắn mục tiêu' : (goalMap.get(Q12ST.goalFilter)?.title || 'Mục tiêu'));
 }
 if (Q12ST.listFilter) {
  scopeParts.push(Q12ST.listFilter === '__none__' ? 'Chưa gắn danh sách' : (listMap.get(Q12ST.listFilter)?.n || 'Danh sách'));
 }
 const hasNonWkFilter = !!(Q12ST.goalFilter || Q12ST.listFilter || Q12ST.doneFilter !== 'all' || Q12ST.search.trim());
 const isOtherWeek = !!(sm.curWk && activeWk && activeWk !== sm.curWk);
 const hasAnyFilter = hasNonWkFilter || isOtherWeek;
 const wkQuickBtn = activeWk
  ? `<button type="button" class="lm q12-allwk-b" data-a="q12fw" data-id="0" title="Hiện hành động của tất cả ${wkCount} tuần">${ic('layers')}<span>Xem tất cả</span></button>`
  : (sm.curWk ? `<button type="button" class="lm q12-allwk-b" data-a="q12fw" data-id="${sm.curWk}" title="Chỉ hiện hành động của Tuần ${sm.curWk}">${ic('calendar')}<span>Tuần ${sm.curWk}</span></button>` : '');

 let wkCapHtml = '';
 let pushWkBtn = '';
 if (activeWk && typeof wkBounds === 'function' && typeof wkSummary === 'function' && typeof wkQ12ForRange === 'function') {
  const rg = q12WeekRange(cycle, activeWk);
  const wqInfo = wkQ12ForRange(rg.s, rg.e, { cycle, wk: activeWk });
  const wsum = wkSummary(wkBounds(rg.s).days);
  const need = wqInfo ? wqInfo.unschedEstMin : 0;
  const over = need > 0 && need > wsum.safeFreeMin;
  const unCnt = wqInfo ? wqInfo.unschedCount : 0;
  pushWkBtn = `<button type="button" class="lm q12-pushwk-b" data-a="q12pushwk" data-id="${activeWk}" title="Mở Lịch Tuần ${activeWk} kèm danh sách hành động chờ xếp">${ic('calendarDays')}<span>Lên lịch tuần</span></button>`;
  if (wqInfo && wqInfo.items.length) {
   const statusTxt = unCnt === 0
    ? `Đã xếp đủ trên Lịch Tuần`
    : (over ? `Vượt đệm 20% (${wkFmtDur(wsum.safeFreeMin)} an toàn)` : `Đủ chỗ (đệm an toàn ${wkFmtDur(wsum.safeFreeMin)})`);
   wkCapHtml = `<div class="q12-wkcap ${over ? 'is-over' : (unCnt === 0 ? 'is-ok' : '')}">
    <span class="q12-wkcap-main">${ic('clock')}<span><b>Tuần ${activeWk}</b> (${q12FmtShort(rg.s)}–${q12FmtShort(rg.e)}) · ${unCnt ? `Chưa xếp ${unCnt} việc (~<b>${wkFmtDur(need)}</b>) · ` : ''}Trống <b>${wkFmtDur(wsum.freeMin)}</b></span></span>
    <span class="q12-wkcap-tag">${statusTxt}</span>
   </div>`;
  }
 }

 return `<section class="card q12-actions-panel">
  <div class="q12-sec-h">
   <div class="q12-sec-t">
    <h3>Hành động thực thi</h3>
    <span class="q12-sub-hint">${filtered.length} việc${scopeParts.length ? ' · ' + esc(scopeParts.join(' · ')) : ''}</span>
   </div>
   <div class="q12-act-tools">
    ${isManualSort ? `<button type="button" class="lm q12-reset-sort" data-a="q12asort" title="Sắp xếp lại theo Tuần (cao → thấp) · Mục tiêu · Danh sách">${ic('sort')}<span>Về mặc định</span></button>` : ''}
    ${pushWkBtn}
    ${wkQuickBtn}
    ${hasAnyFilter ? `<button type="button" class="lm" data-a="q12fclr">${ic('x')}<span>Xóa lọc</span></button>` : ''}
    <div class="seg q12-dseg">
     <button type="button" data-a="q12fd" data-id="all" class="${Q12ST.doneFilter === 'all' ? 'on' : ''}">Tất cả</button>
     <button type="button" data-a="q12fd" data-id="todo" class="${Q12ST.doneFilter === 'todo' ? 'on' : ''}">Chưa xong</button>
     <button type="button" data-a="q12fd" data-id="done" class="${Q12ST.doneFilter === 'done' ? 'on' : ''}">Đã xong</button>
    </div>
   </div>
  </div>
  ${wkCapHtml}

  <div class="q12-fbar">
   ${dd({ key: 'q12fldd', val: Q12ST.listFilter, cls: 'q12-dd-fl', opts: listFilterOpts })}
   ${dd({ key: 'q12fgdd', val: Q12ST.goalFilter, cls: 'q12-dd-fg', opts: goalFilterOpts })}
   ${dd({ key: 'q12fwdd', val: String(activeWk), cls: 'q12-dd-fw', opts: wkFilterOpts })}
   <div class="q12-srch">${ic('search')}<input id="q12-search" autocomplete="off" value="${esc(Q12ST.search)}" placeholder="Tìm hành động…"></div>
  </div>

  <div class="q12-qadd">
   <div class="add q12-qadd-inp">${ic('plus', 'add-ic')}<input id="q12-add-inp" autocomplete="off" placeholder="Thêm hành động tuần, nhấn Enter…" enterkeyhint="done"></div>
   <div class="q12-qadd-meta">
    ${dd({ key: 'q12addl', val: defaultAddLid, ph: 'Danh sách', cls: 'q12-dd-addl', opts: addListOpts })}
    ${dd({ key: 'q12addg', val: defaultAddGid, ph: 'Mục tiêu', cls: 'q12-dd-addg', opts: addGoalOpts })}
    ${dd({ key: 'q12addw', val: String(defaultAddWk), cls: 'q12-dd-addw', opts: addWkOpts })}
    ${dd({ key: 'q12addest', val: Q12ST.addEst ? String(Q12ST.addEst) : '', ph: 'Thời lượng', cls: 'q12-dd-adde', opts: [['', 'Ước lượng'], ['30', '30p'], ['45', '45p'], ['60', '1g'], ['90', '1g30'], ['120', '2g']] })}
    <button type="button" class="pri q12-add-btn" data-a="q12aadd">Thêm</button>
   </div>
  </div>

  ${filtered.length ? `<div class="q12-atbl">
   <div class="q12-ah">
    <span>Hành động</span>
    <span>Mục tiêu</span>
    <span>Tuần</span>
    <span></span>
   </div>
   <div class="q12-abody">${rowsHtml}</div>
  </div>` : `<div class="nv-empty q12-empty">
   <p>${cycle.actions.length ? (activeWk && !hasNonWkFilter ? `Chưa có hành động nào trong Tuần ${activeWk}.` : 'Không có hành động nào khớp bộ lọc.') : 'Chưa có hành động nào trong chu kỳ này.'}</p>
   <small>${cycle.actions.length ? (activeWk ? `Hiện đang lọc theo Tuần ${activeWk}. Bấm “Xem tất cả” để xem ${cycle.actions.length} việc của cả quý.` : 'Thử bỏ lọc hoặc chọn tuần khác để xem thêm.') : `Chia nhỏ mỗi mục tiêu thành các đầu việc cụ thể theo từng tuần (T1 → T${wkCount}).`}</small>
   ${cycle.actions.length && activeWk ? `<div class="q12-empty-act"><button type="button" class="lm" data-a="q12fw" data-id="0">${ic('layers')}<span>Xem tất cả ${wkCount} tuần</span></button></div>` : ''}
  </div>`}
 </section>`;
}

function q12TrendChartHtml(cyclesAsc) {
 const items = cyclesAsc.map(c => ({ c, s: q12CycleSummary(c) }));
 if (!items.length) return '';
 const n = items.length;
 const bw = 34, gap = 16, padL = 34, padR = 14, padT = 16, padB = 26, h = 112;
 const w = Math.max(320, padL + padR + n * bw + Math.max(0, n - 1) * gap);
 const yOf = pct => padT + ((100 - pct) / 100) * h;
 const y85 = yOf(85).toFixed(1);

 const bars = items.map((it, idx) => {
  const x = padL + idx * (bw + gap);
  const pct = it.s.totalActs ? it.s.execPct : 0;
  const bh = Math.max(pct ? 4 : 2, (pct / 100) * h);
  const y = padT + h - bh;
  const col = !it.s.totalActs ? 'var(--line-2)' : pct >= 85 ? 'var(--ok)' : pct >= 50 ? 'var(--pri)' : '#f59e0b';
  const shortLbl = it.c.name.replace(/^Quý\s*/i, 'Q').replace(/\s*\/\s*/g, '/');
  return `<g class="q12-tc-bar" data-a="q12hopen" data-id="${esc(it.c.id)}" style="cursor:pointer">
   <title>${esc(it.c.name)}: ${pct}% (${it.s.doneActs}/${it.s.totalActs} việc)</title>
   <rect x="${x}" y="${y.toFixed(1)}" width="${bw}" height="${bh.toFixed(1)}" rx="6" fill="${col}"/>
   <text x="${x + bw / 2}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--ink)">${it.s.totalActs ? pct + '%' : '—'}</text>
   <text x="${x + bw / 2}" y="${padT + h + 16}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--mut)">${esc(shortLbl.slice(0, 9))}</text>
  </g>`;
 }).join('');

 return `<div class="q12-tchart">
  <div class="q12-tc-hd">
   <span>Xu hướng điểm thực thi qua các quý</span>
   <small>Đường nét đứt: Chuẩn 85% hoàn thành</small>
  </div>
  <div class="q12-tc-scroll">
   <svg viewBox="0 0 ${w} ${padT + h + padB}" width="${w}" height="${padT + h + padB}" role="img" aria-label="Biểu đồ so sánh điểm thực thi các quý">
    <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" stroke="var(--line)" stroke-width="1"/>
    <line x1="${padL}" y1="${y85}" x2="${w - padR}" y2="${y85}" stroke="var(--ok)" stroke-width="1.2" stroke-dasharray="4 3"/>
    <text x="${padL - 5}" y="${Number(y85) + 3.5}" text-anchor="end" font-size="10" font-weight="700" fill="var(--ok)">85%</text>
    <line x1="${padL}" y1="${padT + h}" x2="${w - padR}" y2="${padT + h}" stroke="var(--line-2)" stroke-width="1"/>
    ${bars}
   </svg>
  </div>
 </div>`;
}

function q12HistoryDetailHtml(cycle) {
 const cycEnd = q12CycleEnd(cycle);
 const goalMap = new Map(cycle.goals.map(g => [g.id, g]));
 const goalsHtml = cycle.goals.length
  ? cycle.goals.map(g => {
   const gs = q12GoalStats(cycle, g.id);
   const st = Q12_STATUS.find(x => x[0] === g.status) || Q12_STATUS[1];
   return `<div class="q12-hd-g">
    <div class="q12-hd-gt">
     ${g.icon ? `<span>${esc(g.icon)}</span>` : `<b class="ldot" style="background:${esc(g.c)};margin-top:4px"></b>`}
     <div>
      <b>${esc(g.title)}</b>
      ${g.target ? `<small>${esc(g.target)}</small>` : ''}
     </div>
    </div>
    <span class="q12-hd-gs">${st[1]} · ${gs.done}/${gs.total} (${q12FmtPct(gs.pct)})</span>
   </div>`;
  }).join('')
  : '<p class="q12-hd-empty">Không có mục tiêu nào được ghi trong quý này.</p>';

 const maxWk = Math.max(q12WeekCount(cycle), ...cycle.actions.map(a => a.wk || 1));
 const weeksWithActs = [...Array(maxWk)].map((_, i) => i + 1)
  .map(w => ({ w, acts: cycle.actions.filter(a => a.wk === w) }))
  .filter(x => x.acts.length > 0);

 const actsHtml = weeksWithActs.length
  ? weeksWithActs.map(x => {
   const rg = q12WeekRange(cycle, x.w);
   return `<div class="q12-hd-wk">
   <div class="q12-hd-wkh">Tuần ${x.w} (${q12FmtShort(rg.s)}–${q12FmtShort(rg.e)}) · ${x.acts.filter(a => a.done).length}/${x.acts.length} xong</div>
   <ul>${x.acts.map(a => {
    const g = a.gid ? goalMap.get(a.gid) : null;
    return `<li class="${a.done ? 'done' : ''}">
     <span class="q12-hd-dot">${a.done ? '✓' : '○'}</span>
     <span class="q12-hd-at">${chip(listOf(a))}${esc(a.t)}</span>
     ${g ? `<small>${esc(g.icon || '')} ${esc(g.title)}</small>` : ''}
    </li>`;
   }).join('')}</ul>
   </div>`;
  }).join('')
  : '<p class="q12-hd-empty">Chưa có hành động tuần nào trong quý này.</p>';

 return `<div class="q12-hd-body">
  <div class="q12-hd-col">
   <h4>Mục tiêu (${cycle.goals.length}) · ${q12FmtDmy(cycle.start)} → ${q12FmtDmy(cycEnd)}</h4>
   ${goalsHtml}
  </div>
  <div class="q12-hd-col">
   <h4>Nhật ký hành động (${cycle.actions.filter(a => a.done).length}/${cycle.actions.length})</h4>
   <div class="q12-hd-wks">${actsHtml}</div>
  </div>
 </div>`;
}

function q12HistoryHtml() {
 const allSorted = q12SortedCycles();
 const years = [...new Set(allSorted.map(c => (c.start || '').slice(0, 4)).filter(Boolean))].sort((a, b) => b.localeCompare(a));
 if (Q12ST.histYear !== 'all' && !years.includes(Q12ST.histYear)) Q12ST.histYear = 'all';

 const visible = Q12ST.histYear === 'all' ? allSorted : allSorted.filter(c => c.start.startsWith(Q12ST.histYear));
 const summaries = visible.map(c => ({ c, s: q12CycleSummary(c) }));
 const archivedCount = visible.filter(c => c.status === 'archived').length;
 const withActs = summaries.filter(x => x.s.totalActs > 0);
 const avgExec = withActs.length ? Math.round(withActs.reduce((acc, x) => acc + x.s.execPct, 0) / withActs.length) : 0;
 const pass85Count = withActs.filter(x => x.s.execPct >= 85).length;
 const totGoals = summaries.reduce((acc, x) => acc + x.s.totalGoals, 0);
 const totDoneGoals = summaries.reduce((acc, x) => acc + x.s.doneGoals, 0);
 const totActs = summaries.reduce((acc, x) => acc + x.s.totalActs, 0);
 const totDoneActs = summaries.reduce((acc, x) => acc + x.s.doneActs, 0);

 // Nhóm theo năm giảm dần để dễ tra cứu qua nhiều năm
 const byYear = new Map();
 summaries.forEach(item => {
  const yr = (item.c.start || '').slice(0, 4) || 'Khác';
  if (!byYear.has(yr)) byYear.set(yr, []);
  byYear.get(yr).push(item);
 });

 const ascForChart = [...visible].sort((a, b) => (a.start || '').localeCompare(b.start || ''));

 const yearSections = [...byYear.entries()].map(([yr, list]) => `<section class="q12-yr-grp">
  <div class="q12-yr-h">
   <h3>Năm ${yr}</h3>
   <span>${list.length} quý</span>
  </div>
  <div class="q12-hlist">
   ${list.map(({ c, s }) => {
    const isOpen = Q12ST.histOpenId === c.id;
    const isCur = S.q12.cur === c.id;
    const scoreTone = q12ScoreTone(s.execPct, s.totalActs > 0);
    const hasRev = !!(c.review?.win || c.review?.lesson || c.review?.nextFocus);
    const wkCnt = q12WeekCount(c);
    const miniBars = [...Array(wkCnt)].map((_, idx) => {
     const ws = q12WeekStats(c, idx + 1);
     const rg = q12WeekRange(c, idx + 1);
     const hPct = ws.total ? Math.max(18, ws.pct) : 12;
     const cls = !ws.total ? 'is-empty' : ws.pct >= 85 ? 'is-ok' : ws.pct >= 50 ? 'is-pri' : 'is-warn';
     return `<span class="q12-hm-b ${cls}" style="height:${hPct}%" title="Tuần ${idx + 1} (${q12FmtShort(rg.s)}–${q12FmtShort(rg.e)}): ${ws.done}/${ws.total} (${ws.pct}%)"></span>`;
    }).join('');

    return `<article class="card q12-hcard ${isOpen ? 'open' : ''}">
     <div class="q12-hc-top">
      <div class="q12-hc-main">
       <div class="q12-hc-title">
        <h4>${esc(c.name)}</h4>
        <span class="q12-hc-meta">${q12FmtDmy(c.start)} → ${q12FmtDmy(s.end)} · ${c.status === 'archived' ? 'Đã lưu trữ' : 'Đang thực thi'}${isCur ? ' · Đang mở' : ''}</span>
       </div>
       <div class="q12-hc-nums">
        <strong class="tone-${scoreTone}">${s.totalActs ? s.execPct + '%' : '—'}</strong>
        <span>${s.doneGoals}/${s.totalGoals} mục tiêu · ${s.doneActs}/${s.totalActs} hành động${s.focusMins ? ` · ${fmt(s.focusMins)}` : ''}</span>
       </div>
      </div>
      <div class="q12-hm" aria-label="Biểu đồ ${wkCnt} tuần">${miniBars}</div>
     </div>

     ${hasRev ? `<div class="q12-hc-rev">
      ${c.review.win ? `<div><span>Thành tựu</span><p>${esc(c.review.win)}</p></div>` : ''}
      ${c.review.lesson ? `<div><span>Bài học</span><p>${esc(c.review.lesson)}</p></div>` : ''}
      ${c.review.nextFocus ? `<div><span>Hướng quý sau</span><p>${esc(c.review.nextFocus)}</p></div>` : ''}
     </div>` : `<p class="q12-hc-norev">Chưa có ghi chú tổng kết cho quý này — ghi lại thành tựu và bài học để vài năm sau xem lại.</p>`}

     <div class="q12-hc-acts">
      <button type="button" class="lm" data-a="q12hopen" data-id="${c.id}">${ic('fileText')}<span>${isOpen ? 'Thu gọn chi tiết' : 'Xem mục tiêu & việc'}</span></button>
      <button type="button" class="lm" data-a="q12rev" data-id="${c.id}">${ic('edit')}<span>${hasRev ? 'Sửa tổng kết' : 'Viết tổng kết'}</span></button>
      <button type="button" class="lm" data-a="q12cycpick" data-id="${c.id}">${ic('arrowUpRight')}<span>Mở không gian làm việc</span></button>
      <button type="button" class="lm" data-a="q12togarch" data-id="${c.id}">${ic('archive')}<span>${c.status === 'archived' ? 'Khôi phục đang chạy' : 'Lưu trữ'}</span></button>
      ${S.q12.cycles.length > 1 ? `<button type="button" class="pk dg" data-a="q12cycdelid" data-id="${c.id}" title="Xóa quý này" aria-label="Xóa quý này">${ic('trash')}</button>` : ''}
     </div>

     ${isOpen ? q12HistoryDetailHtml(c) : ''}
    </article>`;
   }).join('')}
  </div>
 </section>`).join('');

 return `<div class="q12-hist">
  <section class="card q12-hist-hero">
   <div class="q12-hist-top">
    <div class="seg q12-yr-seg" role="tablist" aria-label="Lọc theo năm">
     <button type="button" data-a="q12hy" data-id="all" class="${Q12ST.histYear === 'all' ? 'on' : ''}">Tất cả năm</button>
     ${years.map(y => `<button type="button" data-a="q12hy" data-id="${y}" class="${Q12ST.histYear === y ? 'on' : ''}">${y}</button>`).join('')}
    </div>
   </div>
   <div class="q12-kpis q12-kpis-hist">
    <div class="q12-kpi">
     <span class="q12-kpi-l">Tổng số quý</span>
     <strong class="q12-kpi-v">${visible.length}</strong>
     <small class="q12-kpi-s">${archivedCount} đã lưu trữ · ${visible.length - archivedCount} đang chạy</small>
    </div>
    <div class="q12-kpi">
     <span class="q12-kpi-l">Điểm thực thi TB</span>
     <strong class="q12-kpi-v tone-${q12ScoreTone(avgExec, withActs.length > 0)}">${withActs.length ? avgExec + '%' : '—'}</strong>
     <small class="q12-kpi-s">${withActs.length ? `${pass85Count}/${withActs.length} quý đạt ≥85%` : 'Chưa có dữ liệu hành động'}</small>
    </div>
    <div class="q12-kpi">
     <span class="q12-kpi-l">Mục tiêu hoàn thành</span>
     <strong class="q12-kpi-v">${totDoneGoals}/${totGoals}</strong>
     <small class="q12-kpi-s">${totGoals ? Math.round((totDoneGoals / totGoals) * 100) + '% đạt trọn vẹn' : 'Chưa có mục tiêu'}</small>
    </div>
    <div class="q12-kpi">
     <span class="q12-kpi-l">Hành động đã xong</span>
     <strong class="q12-kpi-v">${totDoneActs}/${totActs}</strong>
     <small class="q12-kpi-s">Tích lũy toàn bộ ${Q12ST.histYear === 'all' ? 'các năm' : 'năm ' + Q12ST.histYear}</small>
    </div>
   </div>
   ${q12TrendChartHtml(ascForChart)}
  </section>
  ${yearSections}
 </div>`;
}

function q12Render() {
 const cycle = q12Cur();
 const sm = q12CycleSummary(cycle);
 if (Q12ST.wkFilter && Q12ST.wkFilter > sm.wkCount) Q12ST.wkFilter = null;
 if (Q12ST.addWeek > sm.wkCount) Q12ST.addWeek = 0;
 if (Q12ST.goalFilter && Q12ST.goalFilter !== '__none__' && !cycle.goals.some(g => g.id === Q12ST.goalFilter)) {
  Q12ST.goalFilter = '';
 }
 if (Q12ST.listFilter && Q12ST.listFilter !== '__none__' && !visibleLists().some(l => l.id === Q12ST.listFilter)) {
  Q12ST.listFilter = '';
 }

 if (Q12ST.tab === 'history') {
  return `<div class="q12-page">
   ${q12HeaderHtml(cycle, sm)}
   ${q12HistoryHtml()}
  </div>`;
 }

 return `<div class="q12-page">
  ${q12HeaderHtml(cycle, sm)}
  ${cycle.status === 'archived' ? `<div class="q12-arch-banner">
   <span>Quý <b>${esc(cycle.name)}</b> đang được lưu trữ làm hồ sơ lịch sử${cycle.closedAt ? ` (đóng ngày ${q12FmtDmy(cycle.closedAt)})` : ''}.</span>
   <div class="q12-arch-acts">
    <button type="button" class="lm" data-a="q12togarch" data-id="${cycle.id}">Khôi phục đang chạy</button>
    <button type="button" class="lm" data-a="q12tab" data-id="history">Về Lịch sử quý</button>
   </div>
  </div>` : ''}
  ${q12KpiStripHtml(cycle, sm)}
  ${q12CadenceHtml(cycle, sm)}
  <div class="q12-workspace">
   ${q12GoalsPanelHtml(cycle, sm)}
   ${q12ActionsPanelHtml(cycle, sm)}
  </div>
 </div>`;
}

/* ---------- Các hộp thoại Modal ---------- */
async function q12GoalModal(gid) {
 const cycle = q12Cur();
 const g = gid ? cycle.goals.find(x => x.id === gid) : null;
 const used = cycle.goals.map(x => x.c);
 const defCol = g ? g.c : (LCOL.find(c => !used.includes(c)) || LCOL[cycle.goals.length % LCOL.length]);
 const stOpts = Q12_STATUS.map(([k, lbl, col]) => [k, `<b class="ldot" style="background:${col}"></b>${lbl}`]);
 const cycEnd = q12CycleEnd(cycle);

 $('#dl').innerHTML = `<form class="fm q12-mform" id="q12-gform" data-gid="${esc(gid || '')}">
  <div class="pmf-h">
   <span class="pmf-ic">${ic('target')}</span>
   <h3>${g ? 'Sửa mục tiêu quý' : 'Mục tiêu quý mới'}</h3>
   <button type="button" class="x" data-a="close" aria-label="Đóng">${ic('x')}</button>
  </div>
  <label>Tiêu đề mục tiêu
   <input type="text" name="title" value="${esc(g ? g.title : '')}" placeholder="Vd: Đột phá N5 Tiếng Nhật, GPA ≥ 3.6…" required maxlength="120">
  </label>
  <label>Kết quả đích đo lường được (tùy chọn)
   <input type="text" name="target" value="${esc(g ? (g.target || '') : '')}" placeholder="Vd: Thi thử N5 đạt ≥ 120/180 hoặc thuộc 800 từ vựng" maxlength="160">
  </label>
  <label>Biểu tượng (tùy chọn)
   <input type="text" name="icon" value="${esc(g ? (g.icon || '') : '')}" placeholder="Dán hoặc nhập emoji của bạn (để trống nếu không cần)" maxlength="8">
  </label>
  <label>Trạng thái
   ${dd({ key: 'q12gm_st', val: g ? g.status : 'doing', cls: 'q12-dd-gmst', opts: stOpts })}
   <input type="hidden" name="status" value="${esc(g ? g.status : 'doing')}">
  </label>
  <div class="ui-fl">
   <span class="ui-lb">Màu nhấn</span>
   <div class="ui-sws" role="radiogroup">
    ${LCOL.map(c => `<label class="ui-sw"><input type="radio" name="c" value="${c}" ${c === defCol ? 'checked' : ''}><i style="--c:${c}"></i></label>`).join('')}
   </div>
  </div>
  <div class="fr">
   <label>Ngày bắt đầu (tùy chọn)<input type="date" name="start" value="${esc(g?.start || cycle.start)}"></label>
   <label>Ngày kết thúc (tùy chọn)<input type="date" name="end" value="${esc(g?.end || cycEnd)}"></label>
  </div>
  <div class="fb">
   ${g ? `<button type="button" class="del" data-a="q12gdel" data-id="${g.id}">Xóa</button>` : ''}
   <span class="sp"></span>
   <button type="button" data-a="close">Hủy</button>
   <button type="submit" class="pri">${g ? 'Lưu' : 'Tạo mục tiêu'}</button>
  </div>
 </form>`;
 const dl=$('#dl');if(!dl.open)dl.showModal();
 $('#q12-gform input[name="title"]')?.focus();
}

function q12QuarterSpanLabel(yr, q) {
 const b = q12QuarterBounds(yr, q);
 const sd = b.start, ed = b.end;
 return `${+sd.slice(8, 10)}/${+sd.slice(5, 7)}–${+ed.slice(8, 10)}/${+ed.slice(5, 7)}`;
}

function q12SyncQuarterPickUI(fm, yr, selQ) {
 const yEl = fm.querySelector('.q12-qp-yr');
 if (yEl) {
  yEl.dataset.yr = String(yr);
  yEl.textContent = `Năm ${yr}`;
 }
 fm.querySelectorAll('.q12-qp-q').forEach(btn => {
  const q = +btn.dataset.q12q;
  btn.classList.toggle('on', q === selQ);
  const sm = btn.querySelector('small');
  if (sm && q) sm.textContent = q12QuarterSpanLabel(yr, q);
 });
}

function q12CycleModal(isNew = false) {
 const cur = q12Cur();
 const seed = isNew ? q12NextCycleSuggestion(cur) : { name: cur.name, start: cur.start, end: q12CycleEnd(cur) };
 const initQ = q12CalQuarter(seed.start);
 const activeQ = seed.start === initQ.start && seed.end === initQ.end ? initQ.q : 0;

 $('#dl').innerHTML = `<form class="fm" id="q12-cform" data-mode="${isNew ? 'new' : 'edit'}" data-cid="${esc(cur.id)}">
  <div class="pmf-h">
   <span class="pmf-ic">${ic('calendarDays')}</span>
   <h3>${isNew ? 'Tạo quý mới' : 'Cài đặt chu kỳ quý'}</h3>
   <button type="button" class="x" data-a="close" aria-label="Đóng">${ic('x')}</button>
  </div>
  <div class="q12-qpick">
   <div class="q12-qp-top">
    <span class="q12-qp-lbl">Chọn nhanh theo quý (tuần T2–CN)</span>
    <div class="q12-qp-nav">
     <button type="button" class="nv" data-q12yr="-1" aria-label="Năm trước">${ic('chevronLeft')}</button>
     <b class="q12-qp-yr" data-yr="${initQ.y}">Năm ${initQ.y}</b>
     <button type="button" class="nv" data-q12yr="1" aria-label="Năm sau">${ic('chevronRight')}</button>
    </div>
   </div>
   <div class="q12-qp-grid">
    ${[1, 2, 3, 4].map(q => `<button type="button" class="q12-qp-q ${activeQ === q ? 'on' : ''}" data-q12q="${q}"><b>Quý ${q}</b><small>${q12QuarterSpanLabel(initQ.y, q)}</small></button>`).join('')}
   </div>
  </div>
  <label>Tên chu kỳ / Quý
   <input type="text" name="name" value="${esc(seed.name)}" placeholder="Vd: Quý 1 / ${initQ.y}" required maxlength="60">
  </label>
  <div class="fr">
   <label>Ngày bắt đầu<input type="date" name="start" value="${esc(seed.start)}" required></label>
   <label>Ngày kết thúc<input type="date" name="end" value="${esc(seed.end)}"></label>
  </div>
  <p class="hint" style="margin:0">Mỗi tuần luôn tròn từ Thứ 2 đến Chủ nhật (7 ngày). Tuần giao tháng được xếp vào quý có nhiều ngày hơn (≥4 ngày), nên mỗi quý gồm 12–14 tuần nối tiếp không trùng lặp.</p>
  <div class="fb">
   ${!isNew ? `<button type="button" class="q12-new-cyc-b" data-a="q12cycnew">${ic('plus')}<span>Quý mới</span></button>` : ''}
   ${!isNew && S.q12.cycles.length > 1 ? `<button type="button" class="del" data-a="q12cycdel">Xóa</button>` : ''}
   <span class="sp"></span>
   <button type="button" data-a="close">Hủy</button>
   <button type="submit" class="pri">${isNew ? 'Tạo quý' : 'Lưu'}</button>
  </div>
 </form>`;
 const dl=$('#dl');if(!dl.open)dl.showModal();
}

function q12NextCycleSuggestion(cycle) {
 const end = q12CycleEnd(cycle);
 const curQ = q12CalQuarter(cycle.start);
 if (cycle.start === curQ.start && end === curQ.end) {
  return curQ.q < 4 ? q12QuarterBounds(curQ.y, curQ.q + 1) : q12QuarterBounds(curQ.y + 1, 1);
 }
 return q12CalQuarter(q12AddDays(end, 1));
}

function q12ReviewModal(cid, closeMode) {
 const cycle = S.q12.cycles.find(c => c.id === cid) || q12Cur();
 const sm = q12CycleSummary(cycle);
 const next = q12NextCycleSuggestion(cycle);
 const hasUnfinished = cycle.goals.some(g => g.status !== 'done') || cycle.actions.some(a => !a.done);

 $('#dl').innerHTML = `<form class="fm q12-rform" id="q12-rform" data-cid="${esc(cycle.id)}" data-close="${closeMode ? '1' : '0'}">
  <div class="pmf-h">
   <span class="pmf-ic">${ic('archive')}</span>
   <h3>${closeMode ? `Tổng kết & Kết thúc ${esc(cycle.name)}` : `Tổng kết ${esc(cycle.name)}`}</h3>
   <button type="button" class="x" data-a="close" aria-label="Đóng">${ic('x')}</button>
  </div>
  <p class="hint" style="margin:0">Kết quả đạt được: <b>${sm.execPct}%</b> (${sm.doneActs}/${sm.totalActs} hành động · ${sm.doneGoals}/${sm.totalGoals} mục tiêu). Ghi lại tổng kết để sau này nhìn lại quá trình phát triển qua từng năm.</p>
  <label>Thành tựu lớn nhất trong quý
   <textarea name="win" rows="2" placeholder="Điều bạn tự hào nhất hoặc cột mốc quan trọng đã đạt được…" maxlength="400">${esc(cycle.review?.win || '')}</textarea>
  </label>
  <label>Bài học & Điểm cần cải thiện
   <textarea name="lesson" rows="2" placeholder="Điều gì chưa hiệu quả, nguyên nhân chậm nhịp và cách khắc phục…" maxlength="400">${esc(cycle.review?.lesson || '')}</textarea>
  </label>
  <label>Trọng tâm cho quý tiếp theo
   <input type="text" name="nextFocus" value="${esc(cycle.review?.nextFocus || '')}" placeholder="1–2 ưu tiên quan trọng nhất bước sang quý mới" maxlength="200">
  </label>
  ${closeMode && cycle.status !== 'archived' ? `<div class="q12-close-opts">
   <label class="chk"><input type="checkbox" name="archiveNow" checked><span>Lưu trữ quý này vào Lịch sử &amp; mở quý mới</span></label>
   <label>Tên quý mới<input type="text" name="nextName" value="${esc(next.name)}" maxlength="60"></label>
   <div class="fr">
    <label>Ngày bắt đầu<input type="date" name="nextStart" value="${esc(next.start)}"></label>
    <label>Ngày kết thúc<input type="date" name="nextEnd" value="${esc(next.end)}"></label>
   </div>
   ${hasUnfinished ? `<label class="chk"><input type="checkbox" name="carryOver"><span>Chuyển mục tiêu chưa xong &amp; việc dở sang Tuần 1 quý mới</span></label>` : ''}
  </div>` : ''}
  <div class="fb">
   <span class="sp"></span>
   <button type="button" data-a="close">Hủy</button>
   <button type="submit" class="pri">${closeMode && cycle.status !== 'archived' ? 'Lưu tổng kết & Kết thúc' : 'Lưu tổng kết'}</button>
  </div>
 </form>`;
 const dl=$('#dl');if(!dl.open)dl.showModal();
 $('#q12-rform textarea[name="win"]')?.focus();
}

function q12AssignList(aid, lid, silent = false) {
 const cycle = q12Cur();
 const a = cycle.actions.find(x => x.id === aid);
 if (!a) return;
 if (!lid || lid === 'inbox') {
  if (listOf(a).id === 'inbox') { if (!silent) toast('Hành động chưa gắn danh sách nào', 'info'); return; }
  a.l = 'inbox';
  if (a.tid) { const tk = task(a.tid); if (tk) tk.l = 'inbox'; }
  q12ClearManualOrder(cycle);
  save(); render();
  if (!silent) toast('Đã bỏ khỏi danh sách', 'ok');
  return;
 }
 const L = visibleLists().find(x => x.id === lid);
 if (!L) return;
 if (listOf(a).id === lid) { if (!silent) toast('Hành động đã nằm trong “' + L.n + '”', 'info'); return; }
 a.l = lid;
 if (a.tid) { const tk = task(a.tid); if (tk) tk.l = lid; }
 q12ClearManualOrder(cycle);
 save(); render();
 if (!silent) toast('Đã chuyển vào “' + L.n + '”', 'ok');
}

function q12ActionModal(aid) {
 const cycle = q12Cur();
 const a = cycle.actions.find(x => x.id === aid);
 if (!a) return;
 const lCur = listOf(a).id === 'inbox' ? '' : listOf(a).id;
 const lOpts = [['', 'Không gắn danh sách'], ...visibleLists().map(l => [l.id, `<b class="ldot" style="background:${esc(l.c)}"></b>${esc(l.n)}`])];
 const gOpts = [['', 'Không gắn mục tiêu'], ...cycle.goals.map(g => [g.id, `${g.icon ? esc(g.icon) + ' ' : `<b class="ldot" style="background:${esc(g.c)}"></b>`}${esc(g.title)}`])];
 const wkCount = q12WeekCount(cycle);
 const wOpts = [...Array(wkCount)].map((_, i) => {
  const w = wkCount - i;
  const rg = q12WeekRange(cycle, w);
  return [String(w), `Tuần ${w} (${q12FmtShort(rg.s)}–${q12FmtShort(rg.e)})`];
 });
 $('#dl').innerHTML = `<form class="fm" id="q12-aform" data-aid="${esc(a.id)}">
  <div class="pmf-h">
   <span class="pmf-ic">${ic('edit')}</span>
   <h3>Sửa hành động</h3>
   <button type="button" class="x" data-a="close" aria-label="Đóng">${ic('x')}</button>
  </div>
  <label>Tên hành động
   <input type="text" name="t" value="${esc(a.t)}" required maxlength="180">
  </label>
  <label>Danh sách
   ${dd({ key: 'q12am_l', val: lCur, ph: 'Không gắn danh sách', opts: lOpts })}
   <input type="hidden" name="l" value="${esc(lCur)}">
  </label>
  <label>Mục tiêu quý
   ${dd({ key: 'q12am_g', val: a.gid || '', ph: 'Không gắn mục tiêu', opts: gOpts })}
   <input type="hidden" name="gid" value="${esc(a.gid || '')}">
  </label>
  <label>Tuần thực hiện
   ${dd({ key: 'q12am_w', val: String(a.wk), opts: wOpts })}
   <input type="hidden" name="wk" value="${a.wk}">
  </label>
  <label>Thời lượng ước tính (phút, để trống = mặc định 60p)
   <input type="number" name="est" min="0" max="480" step="15" inputmode="numeric" value="${+a.est > 0 ? +a.est : ''}" placeholder="Vd: 45, 60, 90…">
  </label>
  <div class="fb">
   <button type="button" class="del" data-a="q12adel" data-id="${a.id}">Xóa</button>
   <span class="sp"></span>
   <button type="button" data-a="close">Hủy</button>
   <button type="submit" class="pri">Lưu</button>
  </div>
 </form>`;
 const dl=$('#dl');if(!dl.open)dl.showModal();
 $('#q12-aform input[name="t"]')?.focus();
}

function q12AddActionFromBar() {
 const inp = $('#q12-add-inp');
 const val = inp?.value.trim();
 if (!val) return;
 const cycle = q12Cur();
 const sm = q12CycleSummary(cycle);
 const wkCount = sm.wkCount;
 const activeWk = q12ActiveWkFilter(sm);
 const wk = Math.min(wkCount, Q12ST.addWeek || activeWk || sm.curWk || 1);
 const gid = (Q12ST.addGoalId && cycle.goals.some(g => g.id === Q12ST.addGoalId))
  ? Q12ST.addGoalId
  : (Q12ST.goalFilter && Q12ST.goalFilter !== '__none__' && cycle.goals.some(g => g.id === Q12ST.goalFilter) ? Q12ST.goalFilter : (cycle.goals[0]?.id || ''));
 const lists = visibleLists();
 const lid = (Q12ST.addListId && lists.some(l => l.id === Q12ST.addListId))
  ? Q12ST.addListId
  : (Q12ST.listFilter && Q12ST.listFilter !== '__none__' && lists.some(l => l.id === Q12ST.listFilter) ? Q12ST.listFilter : 'inbox');
 const item = { id: uid(), t: val, l: lid, gid, wk, done: false, tid: '' };
 if (Q12ST.addEst >= 15) item.est = Math.min(480, Math.round(+Q12ST.addEst));
 cycle.actions.push(item);
 q12ClearManualOrder(cycle);
 if (Q12ST.doneFilter === 'done') Q12ST.doneFilter = 'all';
 inp.value = '';
 if (typeof FocusSound !== 'undefined') FocusSound.play('uiAdd');
 save();
 render();
 $('#q12-add-inp')?.focus();
}

function q12OnDropdown(k, id, d, b) {
 const cycle = q12Cur();
 if (k === 'q12cyc') {
  S.q12.cur = id;
  Q12ST.wkFilter = null;
  Q12ST.addWeek = 0;
  Q12ST.goalFilter = '';
  Q12ST.listFilter = '';
  save(); render(); return true;
 }
 if (k === 'q12fldd') {
  Q12ST.listFilter = id;
  Q12ST.addListId = id && id !== '__none__' ? id : '';
  render(); return true;
 }
 if (k === 'q12fgdd') {
  Q12ST.goalFilter = id;
  render(); return true;
 }
 if (k === 'q12fwdd') {
  const v = +id || 0;
  Q12ST.wkFilter = v === 0 ? 0 : v;
  Q12ST.addWeek = v;
  render(); return true;
 }
 if (k === 'q12addl') {
  Q12ST.addListId = id;
  render(); return true;
 }
 if (k === 'q12addg') {
  Q12ST.addGoalId = id;
  render(); return true;
 }
 if (k === 'q12addw') {
  Q12ST.addWeek = +id || 1;
  render(); return true;
 }
 if (k === 'q12addest') {
  Q12ST.addEst = +id || 0;
  render(); return true;
 }
 if (k === 'q12gm_st' || k === 'q12am_l' || k === 'q12am_g' || k === 'q12am_w') {
  const fm = d.closest('form');
  if (!fm) return true;
  const name = k === 'q12gm_st' ? 'status' : k === 'q12am_l' ? 'l' : k === 'q12am_g' ? 'gid' : 'wk';
  const inp = fm.querySelector(`input[name="${name}"]`);
  const btn = d.querySelector('.dd-b'), sp = btn?.querySelector('span');
  if (inp) inp.value = id;
  if (sp && b) sp.innerHTML = b.querySelector('span')?.innerHTML || '';
  if (btn) btn.classList.toggle('empty', !id);
  d.querySelectorAll('.dd-o').forEach(o => {
   const on = o.dataset.id === String(id);
   o.classList.toggle('on', on);
   o.setAttribute('aria-selected', String(on));
  });
  return true;
 }
 if (k.startsWith('q12gs:')) {
  const gid = k.slice(6);
  const g = cycle.goals.find(x => x.id === gid);
  if (g) { g.status = id; save(); render(); }
  return true;
 }
 if (k.startsWith('q12al:')) {
  const aid = k.slice(6);
  q12AssignList(aid, id || 'inbox', true);
  return true;
 }
 if (k.startsWith('q12ag:')) {
  const aid = k.slice(6);
  const a = cycle.actions.find(x => x.id === aid);
  if (a) {
   if ((a.gid || '') !== (id || '')) q12ClearManualOrder(cycle);
   a.gid = id;
   save(); render();
  }
  return true;
 }
 if (k.startsWith('q12aw:')) {
  const aid = k.slice(6);
  const a = cycle.actions.find(x => x.id === aid);
  if (a) {
   const nextWk = Math.max(1, Math.min(q12WeekCount(cycle), +id || 1));
   if (a.wk !== nextWk) q12ClearManualOrder(cycle);
   a.wk = nextWk;
   save(); render();
  }
  return true;
 }
 return false;
}

async function q12DeleteCycle(cid) {
 if (S.q12.cycles.length <= 1) return toast('Cần giữ ít nhất 1 chu kỳ', 'warn');
 const cycle = S.q12.cycles.find(c => c.id === cid);
 if (!cycle) return;
 if (!await uiConfirm('Xóa chu kỳ này?', `“${cycle.name}” cùng ${cycle.goals.length} mục tiêu và ${cycle.actions.length} hành động sẽ bị xóa vĩnh viễn.`, 'Xóa', 'dg')) return;
 S.q12.cycles = S.q12.cycles.filter(c => c.id !== cycle.id);
 if (S.q12.cur === cycle.id) S.q12.cur = S.q12.cycles[0].id;
 if (Q12ST.histOpenId === cycle.id) Q12ST.histOpenId = '';
 Q12ST.wkFilter = null; Q12ST.addWeek = 0; Q12ST.goalFilter = ''; Q12ST.listFilter = ''; Q12ST.addListId = '';
 $('#dl').open && $('#dl').close();
 save(); render(); toast('Đã xóa chu kỳ', 'ok');
}

Object.assign(A, {
 q12tab: id => { Q12ST.tab = id === 'history' ? 'history' : 'exec'; render(); },
 q12hy: id => { Q12ST.histYear = id || 'all'; render(); },
 q12hopen: id => { Q12ST.histOpenId = Q12ST.histOpenId === id ? '' : id; render(); },
 q12cycpick: id => {
  if (!S.q12.cycles.some(c => c.id === id)) return;
  S.q12.cur = id;
  Q12ST.tab = 'exec';
  Q12ST.wkFilter = null;
  Q12ST.addWeek = 0;
  Q12ST.goalFilter = '';
  Q12ST.listFilter = '';
  Q12ST.addListId = '';
  save(); render();
 },
 q12togarch: id => {
  const cycle = S.q12.cycles.find(c => c.id === id) || q12Cur();
  if (cycle.status === 'archived') {
   cycle.status = 'active';
   toast(`Đã khôi phục “${cycle.name}” về trạng thái đang chạy`, 'ok');
  } else {
   cycle.status = 'archived';
   if (!cycle.closedAt) cycle.closedAt = dstr();
   toast(`Đã lưu trữ “${cycle.name}” vào Lịch sử quý`, 'ok');
  }
  save(); render();
 },
 q12rev: id => q12ReviewModal(id, false),
 q12close: () => q12ReviewModal(q12Cur().id, true),
 q12gadd: () => q12GoalModal(),
 q12gedit: id => q12GoalModal(id),
 q12gdel: async id => {
  const cycle = q12Cur();
  const g = cycle.goals.find(x => x.id === id);
  if (!g) return;
  if (!await uiConfirm('Xóa mục tiêu này?', `“${g.title}” sẽ bị xóa. Các hành động liên kết sẽ giữ nguyên nhưng bỏ gắn mục tiêu.`, 'Xóa', 'dg')) return;
  cycle.goals = cycle.goals.filter(x => x.id !== id);
  cycle.actions.forEach(a => { if (a.gid === id) a.gid = ''; });
  if (Q12ST.goalFilter === id) Q12ST.goalFilter = '';
  if (Q12ST.addGoalId === id) Q12ST.addGoalId = '';
  $('#dl').open && $('#dl').close();
  save(); render(); toast('Đã xóa mục tiêu', 'ok');
 },
 q12cycedit: () => q12CycleModal(false),
 q12cycnew: () => q12CycleModal(true),
 q12cycdel: () => q12DeleteCycle(q12Cur().id),
 q12cycdelid: id => q12DeleteCycle(id),
 q12fw: id => {
  const w = +id || 0;
  if (w === 0) {
   Q12ST.wkFilter = 0;
   Q12ST.addWeek = 0;
  } else {
   const activeWk = q12ActiveWkFilter(q12CycleSummary(q12Cur()));
   Q12ST.wkFilter = activeWk === w ? 0 : w;
   Q12ST.addWeek = Q12ST.wkFilter;
  }
  render();
 },
 q12fg: id => {
  Q12ST.goalFilter = Q12ST.goalFilter === id ? '' : id;
  Q12ST.addGoalId = Q12ST.goalFilter && Q12ST.goalFilter !== '__none__' ? Q12ST.goalFilter : '';
  render();
 },
 q12fd: id => { Q12ST.doneFilter = id || 'all'; render(); },
 q12fclr: () => { Q12ST.wkFilter = null; Q12ST.goalFilter = ''; Q12ST.listFilter = ''; Q12ST.addWeek = 0; Q12ST.addGoalId = ''; Q12ST.addListId = ''; Q12ST.doneFilter = 'all'; Q12ST.search = ''; render(); },
 q12asort: () => q12ResetActionSort(),
 q12gsort: () => q12SortGoalsAuto(),
 q12aadd: () => q12AddActionFromBar(),
 q12aedit: id => q12ActionModal(id),
 q12ack: (id, b) => {
  const cycle = q12Cur();
  const a = cycle.actions.find(x => x.id === id);
  if (!a) return;
  const apply = () => {
   a.done = !a.done;
   if (a.tid) {
    const t = task(a.tid);
    if (t) {
     t.done = a.done;
     if (t.done) t.doneAt = Date.now();
     else delete t.doneAt;
    }
   }
   save(); render();
  };
  if (a.done || !b || b.dataset.busy) {
   if (typeof FocusSound !== 'undefined') FocusSound.play(a.done ? 'uncheck' : 'taskCheck');
   apply(); return;
  }
  b.dataset.busy = '1'; b.classList.add('anim');
  b.closest('.q12-ar')?.classList.add('completing');
  burst(b);
  if (typeof FocusSound !== 'undefined') FocusSound.play('taskCheck');
  try { navigator.vibrate?.(12); } catch (_) {}
  setTimeout(apply, 420);
 },
 q12adel: async id => {
  const cycle = q12Cur();
  const a = cycle.actions.find(x => x.id === id);
  if (!a) return;
  if (!await uiConfirm('Xóa hành động?', `“${a.t}” sẽ bị xóa khỏi tuần ${a.wk}.`, 'Xóa', 'dg')) return;
  if (a.tid) {
   const tk = task(a.tid);
   if (tk && tk.q12Aid === a.id) delete tk.q12Aid;
  }
  cycle.actions = cycle.actions.filter(x => x.id !== id);
  $('#dl').open && $('#dl').close();
  if (typeof FocusSound !== 'undefined') FocusSound.play('uiDelete');
  save(); render(); toast('Đã xóa hành động', 'ok');
 },
 q12send: id => {
  const cycle = q12Cur();
  const a = cycle.actions.find(x => x.id === id);
  if (!a) return;
  let t = a.tid ? task(a.tid) : null;
  if (t) {
   if (t.done) { toast('Việc này đã hoàn thành', 'info'); return; }
   A.play(t.id);
   return;
  }
  const g = a.gid ? cycle.goals.find(x => x.id === a.gid) : null;
  const aLid = listOf(a).id;
  t = {
   id: uid(),
   t: a.t,
   done: !!a.done,
   l: aLid !== 'inbox' ? aLid : 'inbox',
   p: 2,
   imp: true,
   u: false,
   tags: [],
   due: dstr(),
   est: Math.max(0, Math.round(+a.est || 0)),
   note: g ? `Mục tiêu quý: ${g.icon ? g.icon + ' ' : ''}${g.title} (Tuần ${a.wk})` : `Kế hoạch quý · Tuần ${a.wk}`,
   q12Aid: a.id
  };
  S.tasks.push(t);
  a.tid = t.id;
  save(); render();
  toast('Đã đưa vào Việc hôm nay — bấm lại nút phát để tập trung', 'ok');
 },
 q12pushwk: id => {
  const cycle = q12Cur();
  const sm = q12CycleSummary(cycle);
  const w = Math.max(1, Math.min(sm.wkCount, +id || q12ActiveWkFilter(sm) || sm.curWk || 1));
  const rg = q12WeekRange(cycle, w);
  let linked = 0;
  cycle.actions.filter(a => a.wk === w && !a.done).forEach(a => {
   if (!a.tid || !task(a.tid)) {
    if (typeof ensureQ12Task === 'function') {
     ensureQ12Task(a.id, { due: '' });
     linked++;
    }
   }
  });
  const td = dstr();
  day = (td >= rg.s && td <= rg.e) ? td : rg.s;
  view = 'plan';
  cmode = 'w';
  wkRailOpen = true;
  wkRailTab = 'q12';
  if (typeof _tlS !== 'undefined') _tlS = null;
  if (linked > 0) save();
  render();
  const unCnt = cycle.actions.filter(a => a.wk === w && !a.done).length;
  toast(unCnt ? `Đã mở Lịch Tuần ${w} · ${unCnt} việc sẵn sàng kéo xếp` : `Đã mở Lịch Tuần ${w}`, 'ok');
 },
 q12jumpblk: id => {
  const b = S.blocks.find(x => x.id === id);
  if (!b) return;
  day = b.day;
  view = 'plan';
  cmode = 'w';
  if (typeof _tlS !== 'undefined') _tlS = null;
  render();
 }
});

document.addEventListener('click', e => {
 const qb = e.target.closest('[data-q12q]');
 if (qb) {
  const fm = qb.closest('#q12-cform');
  if (!fm) return;
  const yr = +(fm.querySelector('.q12-qp-yr')?.dataset.yr || new Date().getFullYear());
  const bnd = q12QuarterBounds(yr, +qb.dataset.q12q);
  const nInp = fm.querySelector('input[name="name"]');
  const sInp = fm.querySelector('input[name="start"]');
  const eInp = fm.querySelector('input[name="end"]');
  if (nInp) nInp.value = bnd.name;
  if (sInp) sInp.value = bnd.start;
  if (eInp) eInp.value = bnd.end;
  q12SyncQuarterPickUI(fm, bnd.y, bnd.q);
  return;
 }
 const yb = e.target.closest('[data-q12yr]');
 if (yb) {
  const fm = yb.closest('#q12-cform');
  if (!fm) return;
  const yEl = fm.querySelector('.q12-qp-yr');
  const curYr = +(yEl?.dataset.yr || new Date().getFullYear());
  const nextYr = Math.max(2000, Math.min(2100, curYr + (+yb.dataset.q12yr || 0)));
  const activeBtn = fm.querySelector('.q12-qp-q.on');
  if (activeBtn) {
   const bnd = q12QuarterBounds(nextYr, +activeBtn.dataset.q12q);
   const nInp = fm.querySelector('input[name="name"]');
   const sInp = fm.querySelector('input[name="start"]');
   const eInp = fm.querySelector('input[name="end"]');
   if (nInp && (!nInp.value.trim() || /^Quý\s+[1-4]\s*\/\s*\d{4}$/i.test(nInp.value.trim()))) nInp.value = bnd.name;
   if (sInp) sInp.value = bnd.start;
   if (eInp) eInp.value = bnd.end;
  }
  q12SyncQuarterPickUI(fm, nextYr, activeBtn ? +activeBtn.dataset.q12q : 0);
 }
});

document.addEventListener('input', e => {
 if (e.target.id === 'q12-search') {
  Q12ST.search = e.target.value;
  render();
 }
});

document.addEventListener('change', e => {
 if (e.target.closest('#q12-cform') && (e.target.name === 'start' || e.target.name === 'end')) {
  const fm = e.target.closest('#q12-cform');
  const sInp = fm.querySelector('input[name="start"]');
  const eInp = fm.querySelector('input[name="end"]');
  const nInp = fm.querySelector('input[name="name"]');
  const sVal = sInp?.value || '';
  const cq = q12CalQuarter(sVal);
  if (e.target.name === 'start' && sVal && sVal === cq.start) {
   if (eInp) eInp.value = cq.end;
   if (nInp && (!nInp.value.trim() || /^Quý\s+[1-4]\s*\/\s*\d{4}$/i.test(nInp.value.trim()))) nInp.value = cq.name;
   q12SyncQuarterPickUI(fm, cq.y, cq.q);
  } else {
   const matched = sVal === cq.start && (eInp?.value || '') === cq.end;
   q12SyncQuarterPickUI(fm, cq.y, matched ? cq.q : 0);
  }
 } else if (e.target.closest('#q12-rform') && e.target.name === 'nextStart') {
  const fm = e.target.closest('#q12-rform');
  const sVal = e.target.value || '';
  const cq = q12CalQuarter(sVal);
  if (sVal && sVal === cq.start) {
   const eInp = fm.querySelector('input[name="nextEnd"]');
   const nInp = fm.querySelector('input[name="nextName"]');
   if (eInp) eInp.value = cq.end;
   if (nInp && (!nInp.value.trim() || /^Quý\s+[1-4]\s*\/\s*\d{4}$/i.test(nInp.value.trim()))) nInp.value = cq.name;
  }
 }
});

document.addEventListener('keydown', e => {
 if (e.key === 'Enter' && !e.isComposing && e.target.id === 'q12-add-inp') {
  e.preventDefault();
  q12AddActionFromBar();
 }
});

document.addEventListener('submit', e => {
 if (e.target.id === 'q12-gform') {
  e.preventDefault();
  const fd = new FormData(e.target);
  const title = String(fd.get('title') || '').trim();
  if (!title) return;
  const target = String(fd.get('target') || '').trim();
  const icon = String(fd.get('icon') || '').trim();
  const status = String(fd.get('status') || 'doing');
  const c = String(fd.get('c') || '#4466f2');
  const start = String(fd.get('start') || '').trim();
  const end = String(fd.get('end') || '').trim();
  if (start && end && end < start) return toast('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu', 'warn');
  const cycle = q12Cur();
  const gid = e.target.dataset.gid;
  const cycEnd = q12CycleEnd(cycle);
  const gStart = start && start !== cycle.start ? start : '';
  const gEnd = end && end !== cycEnd ? end : '';
  if (gid) {
   const g = cycle.goals.find(x => x.id === gid);
   if (g) { g.title = title; g.target = target; g.icon = icon; g.status = status; g.c = c; g.start = gStart; g.end = gEnd; }
   toast('Đã cập nhật mục tiêu', 'ok');
  } else {
   const ngid = uid();
   cycle.goals.push({ id: ngid, title, target, icon, status, c, start: gStart, end: gEnd });
   if (!Q12ST.addGoalId) Q12ST.addGoalId = ngid;
   toast('Đã tạo mục tiêu quý', 'ok');
  }
  $('#dl').close(); save(); render();
 } else if (e.target.id === 'q12-cform') {
  e.preventDefault();
  const fd = new FormData(e.target);
  const isNew = e.target.dataset.mode === 'new';
  const cur = q12Cur();
  const defStart = isNew ? q12NextCycleSuggestion(cur).start : cur.start;
  const start = String(fd.get('start') || '').trim() || defStart;
  const rawEnd = String(fd.get('end') || '').trim();
  if (rawEnd && rawEnd < start) return toast('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu', 'warn');
  const end = rawEnd || (start === q12CalQuarter(start).start ? q12CalQuarter(start).end : '');
  const name = String(fd.get('name') || '').trim() || q12AutoName(start);
  if (isNew) {
   const cid = uid();
   S.q12.cycles.push({
    id: cid, name, start, end,
    status: 'active', closedAt: '',
    sort: 'auto',
    review: { win: '', lesson: '', nextFocus: '' },
    goals: [], actions: []
   });
   S.q12.cur = cid;
   Q12ST.tab = 'exec';
   Q12ST.wkFilter = null;
   Q12ST.goalFilter = '';
   Q12ST.listFilter = '';
   Q12ST.addWeek = 0;
   Q12ST.addGoalId = '';
   Q12ST.addListId = '';
   toast(`Đã tạo “${name}”`, 'ok');
  } else {
   cur.name = name;
   cur.start = start;
   cur.end = end;
   toast('Đã cập nhật chu kỳ', 'ok');
  }
  $('#dl').close(); save(); render();
 } else if (e.target.id === 'q12-rform') {
  e.preventDefault();
  const fd = new FormData(e.target);
  const cycle = S.q12.cycles.find(c => c.id === e.target.dataset.cid) || q12Cur();
  const archiveNow = fd.get('archiveNow') === 'on';
  const sugg = q12NextCycleSuggestion(cycle);
  const nextStart = String(fd.get('nextStart') || '').trim() || sugg.start;
  const rawNextEnd = String(fd.get('nextEnd') || '').trim();
  if (archiveNow && cycle.status !== 'archived' && rawNextEnd && rawNextEnd < nextStart) {
   return toast('Ngày kết thúc quý mới phải sau hoặc bằng ngày bắt đầu', 'warn');
  }
  cycle.review = {
   win: String(fd.get('win') || '').trim(),
   lesson: String(fd.get('lesson') || '').trim(),
   nextFocus: String(fd.get('nextFocus') || '').trim()
  };
  if (archiveNow && cycle.status !== 'archived') {
   cycle.status = 'archived';
   cycle.closedAt = dstr();
   const nextEnd = rawNextEnd || (nextStart === q12CalQuarter(nextStart).start ? q12CalQuarter(nextStart).end : '');
   const nextName = String(fd.get('nextName') || '').trim() || q12AutoName(nextStart);
   const carryOver = fd.get('carryOver') === 'on';
   const newGoals = [];
   const gidMap = new Map();
   if (carryOver) {
    cycle.goals.filter(g => g.status !== 'done').forEach(g => {
     const nid = uid();
     gidMap.set(g.id, nid);
     newGoals.push({ id: nid, title: g.title, target: g.target || '', icon: g.icon || '', status: g.status, c: g.c, start: '', end: '' });
    });
   }
   const newActions = carryOver
    ? cycle.actions.filter(a => !a.done).map(a => ({ id: uid(), t: a.t, l: a.l || 'inbox', gid: gidMap.get(a.gid) || '', wk: 1, done: false, tid: '', ...(a.est >= 15 ? { est: Math.min(480, Math.round(+a.est)) } : {}) }))
    : [];
   const ncid = uid();
   S.q12.cycles.push({
    id: ncid, name: nextName, start: nextStart, end: nextEnd,
    status: 'active', closedAt: '',
    sort: 'auto',
    review: { win: '', lesson: '', nextFocus: '' },
    goals: newGoals, actions: newActions
   });
   S.q12.cur = ncid;
   Q12ST.tab = 'exec';
   Q12ST.wkFilter = null;
   Q12ST.goalFilter = '';
   Q12ST.listFilter = '';
   Q12ST.addWeek = 0;
   Q12ST.addGoalId = '';
   Q12ST.addListId = '';
   toast(`Đã lưu trữ “${cycle.name}” & mở “${nextName}”`, 'ok');
  } else {
   toast('Đã lưu tổng kết quý', 'ok');
  }
  $('#dl').close(); save(); render();
 } else if (e.target.id === 'q12-aform') {
  e.preventDefault();
  const fd = new FormData(e.target);
  const cycle = q12Cur();
  const a = cycle.actions.find(x => x.id === e.target.dataset.aid);
  if (!a) return;
  const t = String(fd.get('t') || '').trim();
  if (!t) return;
  const lid = String(fd.get('l') || '').trim() || 'inbox';
  const nextGid = String(fd.get('gid') || '');
  const nextWk = Math.max(1, Math.min(q12WeekCount(cycle), +fd.get('wk') || a.wk));
  const rawEst = Math.round(+fd.get('est') || 0);
  const nextEst = rawEst > 0 ? Math.max(15, Math.min(480, rawEst)) : 0;
  if (listOf(a).id !== lid || (a.gid || '') !== nextGid || a.wk !== nextWk) {
   q12ClearManualOrder(cycle);
  }
  a.t = t;
  a.l = lid;
  a.gid = nextGid;
  a.wk = nextWk;
  if (nextEst > 0) a.est = nextEst;
  else delete a.est;
  if (a.tid) {
   const tk = task(a.tid);
   if (tk) {
    tk.t = t;
    tk.l = lid;
    tk.est = nextEst;
   }
  }
  $('#dl').close(); save(); render(); toast('Đã cập nhật hành động', 'ok');
 }
});
