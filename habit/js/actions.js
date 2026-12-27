import {
  RANKS, DAYS, MAX_FREEZES_PER_WEEK, ALL_DAYS, RANK_XP, FLAME_AT, FLAME_NAMES, WEEK_FLAME_AT, WEEK_FLAME_NAMES,
  FLAME_BONUS, NOTIF_KEY, $, key, add, escapeHtml, isValidTimeStr, formatTimerMs, saveTimers,
  today, tk, yesterday, yk, mondayOf,
  bonusTxt, flameTier, weeklyFlameTier, slotOfTime, slotOf, normalizeCareerResetHistory, store
} from "./core.js";
import { sh } from "./svg.js";
import {
  habitStartKey, isScheduled, isWeekly, usesWeeklyFlame, normalizeLevel3, getSimpleHabitScore,
  isSkipped, isDone, isSelfFrozen, isFrozen, weekStats, isDue, getAutoTickRank, formatCountdownVi, getStreakRescueState,
  shouldScheduledAutoTick, getFreezeCountThisWeek, canFreeze, canGlobalRest, calc, calcCareer, bestRank
} from "./logic.js";
import {
  toast, burst, uiConfirm, updateModalScrollLock, renderRankGallery,
  holdThenSettle, showPromotion, closePromotion
} from "./ui.js";
import { scheduleCloudSave, save } from "./sync.js";
import { render, renderStats, refreshTimerBars } from "./views.js";

function clearHabitTimer(id) {
  if (store.timers?.[id]) {
    delete store.timers[id];
    saveTimers();
  }
}

// ---- Logic Ghi Log & Hiệu Ứng ----
export function setLog(h, k, rank) {
  const l = h.logs[k];
  if (l && !l.frozen && !l.skipped && (h.type === "simple" || l.rank === rank)) {
    delete h.logs[k];
    window.FocusSound?.play?.("uncheck");
    scheduleCloudSave();
    return false;
  }
  h.logs[k] = { rank: h.type === "ranked" ? rank : null, frozen: false, skipped: false };
  if (k === tk) {
    clearHabitTimer(h.id);
    holdThenSettle(h.id);
  }
  scheduleCloudSave();
  return true;
}

export function celebrate(h, k, rect, pb, pc, prevInfo) {
  const l = h.logs[k];
  const s = calc(h);
  const eq = s.cur, pe = pc;
  const rk = h.type === "ranked";
  const career = calcCareer();
  const curInfo = career.info;
  burst(rect, rk ? `var(--r${l.rank})` : "#12A37F");
  const dueNow = store.habits.filter(x => isDue(x, today) || isDone(x, tk));
  const promoted = !!(prevInfo && curInfo.lv > prevInfo.lv);
  const allDoneToday = k === tk && dueNow.length && dueNow.some(x => isDone(x, tk)) && dueNow.every(x => isDone(x, tk) || isFrozen(x, tk) || isSkipped(x, tk));
  if (!promoted) {
    window.FocusSound?.play?.(allDoneToday ? "habitAllDone" : "habitCheck");
  }
  const weekly = usesWeeklyFlame(h);
  const unit = weekly ? "tuần" : "ngày";
  const nextTier = weekly ? weeklyFlameTier(eq) : flameTier(eq);
  const prevTier = weekly ? weeklyFlameTier(pe) : flameTier(pe);
  const thresholds = weekly ? WEEK_FLAME_AT : FLAME_AT;
  const tierNames = weekly ? WEEK_FLAME_NAMES : FLAME_NAMES;
  const nextIdx = thresholds.findIndex(v => v > eq);
  const nextRem = nextIdx >= 0 ? thresholds[nextIdx] - eq : 99;
  const hrNow = new Date().getHours();
  const dayIdxNow = (today.getDay() + 6) % 7;
  const rescuedStreak = k === tk && eq > pe && eq >= 3 && (hrNow >= 18 || (weekly && dayIdxNow >= 5));
  const brokeRecord = eq > pe && eq >= 5 && s.best === eq;

  if (promoted) {
    const isNewTitle = curInfo.title !== prevInfo.title;
    showPromotion(curInfo, isNewTitle, career.xp);
  } else if (nextTier > prevTier && nextTier >= 2) {
    const fname = tierNames[nextTier];
    toast(`${eq} ${unit} liên tiếp! ${fname} · thưởng ${bonusTxt(nextTier)} Quân công 🔥`, undefined, undefined, 4500);
  } else if (allDoneToday) {
    toast(eq >= 3 ? `🎉 Hoàn thành hết hôm nay & giữ trọn chuỗi ${eq} ${unit}!` : "Hoàn thành tất cả quân vụ hôm nay 🎉", undefined, undefined, 4200);
  } else if (rescuedStreak) {
    toast(`🛡️ Cứu thành công chuỗi ${eq} ${unit} “${h.name}”${brokeRecord ? " · Kỷ lục mới!" : "!"}`, undefined, undefined, 4200);
  } else if (brokeRecord) {
    toast(`🏆 Kỷ lục mới: ${eq} ${unit} liên tiếp “${h.name}”!`, undefined, undefined, 4000);
  } else if (eq > pe && eq >= 3 && nextIdx >= 0 && nextRem <= (weekly ? 1 : 2)) {
    toast(`🔥 ${eq} ${unit} “${h.name}” — chỉ còn ${nextRem} ${unit} nữa lên ${tierNames[nextIdx]}!`, undefined, undefined, 3800);
  } else if (rk && l.rank > pb && pb > 0) {
    toast(`Quân công hôm nay: ${RANKS[l.rank - 1]}!`);
  }
}

// ---- Bảng chọn Quân công (bottom sheet) ----
export function openRankSheet(h, k, rect) {
  store.sheetCtx = { id: h.id, k, rect };
  const crit = Array.isArray(h.criteria) ? h.criteria : [];
  const done = isDone(h, k);
  const cur = done ? (h.logs[k].rank || 0) : 0;
  $("rsDate").textContent = k === tk ? "Hôm nay" : k === yk ? "Hôm qua" : `Ngày ${k.slice(8, 10)}/${k.slice(5, 7)}/${k.slice(0, 4)}`;
  $("rsTitle").textContent = `${h.icon || "✨"} ${h.name}`;
  $("rsList").innerHTML = RANKS.map((r, i) => {
    const c = String(crit[i] || "").trim();
    return `<button class="rs-row${cur === i + 1 ? " on" : ""}" type="button" data-rsr="${i + 1}">
      ${sh(i + 1)}
      <span class="rs-txt"><b>${r}</b><small class="${c ? "" : "empty"}">${c ? escapeHtml(c) : "Chưa đặt nhiệm vụ cho mức này"}</small></span>
      <em>+${RANK_XP[i]}</em>
    </button>`;
  }).join("");
  $("rsClear").hidden = !done;
  $("rsNote").hidden = crit.some(c => String(c || "").trim());
  $("rankSheet").hidden = false;
  updateModalScrollLock();
}

export function closeRankSheet() {
  $("rankSheet").hidden = true;
  store.sheetCtx = null;
  updateModalScrollLock();
}

// ---- Kéo thả thói quen (Drag & Drop) ----
function updatePlaceholder() {
  if (!store.dragState || !store.dragState.isDragging) return;
  const ph = document.getElementById("drag-placeholder");
  if (!ph) return;

  const cardCenterY = store.dragState.rect.top + store.dragState.deltaY + store.dragState.rect.height / 2;
  const cards = Array.from($("list").querySelectorAll(".habit-card:not(.is-dragging):not(.off-today)"));
  let target = null;
  let after = false;

  for (const c of cards) {
    const cRect = c.getBoundingClientRect();
    const cCenter = cRect.top + cRect.height / 2;
    if (cardCenterY > cCenter) {
      target = c;
      after = true;
    } else {
      if (!target) {
        target = c;
        after = false;
      }
      break;
    }
  }

  if (!target && cards.length) {
    target = cards[cards.length - 1];
    after = true;
  }

  if (target) {
    if (after) target.after(ph);
    else target.before(ph);
  }
}

function startDrag() {
  const { card, rect } = store.dragState;
  const ph = document.createElement("div");
  ph.id = "drag-placeholder";
  ph.style.height = `${rect.height}px`;
  ph.style.marginBottom = getComputedStyle(card).marginBottom;
  ph.style.borderRadius = getComputedStyle(card).borderRadius;
  ph.style.background = "var(--bg)";
  ph.style.border = "1.5px dashed var(--line)";
  card.before(ph);

  card.style.position = "fixed";
  card.style.top = `${rect.top}px`;
  card.style.left = `${rect.left}px`;
  card.style.width = `${rect.width}px`;
  card.style.zIndex = "1000";
  card.style.pointerEvents = "none";
  card.style.opacity = "0.95";
  card.style.boxShadow = "0 10px 30px rgba(0,0,0,0.25)";
  card.style.transform = "scale(1.02)";
  card.style.transition = "none";
  card.classList.add("is-dragging");

  document.body.classList.add("hb-dragging");
  if (navigator.vibrate) navigator.vibrate(18);

  store.dragState.scrollTimer = setInterval(() => {
    if (!store.dragState || !store.dragState.isDragging) return;
    const y = store.dragState.lastY, edge = 90, vh = window.innerHeight;
    let dy = 0;
    if (y < edge) dy = -Math.ceil((edge - y) / 6);
    else if (y > vh - edge) dy = Math.ceil((y - (vh - edge)) / 6);
    if (dy) {
      const scroller = document.querySelector("#app main");
      if (scroller && scroller.scrollHeight > scroller.clientHeight + 2) scroller.scrollBy(0, dy);
      else window.scrollBy(0, dy);
      updatePlaceholder();
    }
  }, 16);
}

function finishDrag() {
  const { card } = store.dragState;
  clearInterval(store.dragState.scrollTimer);
  const ph = document.getElementById("drag-placeholder");

  if (ph) {
    ph.before(card);
    ph.remove();
  }

  card.style.position = "";
  card.style.top = "";
  card.style.left = "";
  card.style.width = "";
  card.style.zIndex = "";
  card.style.pointerEvents = "";
  card.style.opacity = "";
  card.style.boxShadow = "";
  card.style.transform = "";
  card.style.transition = "";
  card.classList.remove("is-dragging");

  document.body.classList.remove("hb-dragging");

  const habits = store.habits;
  const ids = Array.from($("list").querySelectorAll(".habit-card:not(.off-today)")).map(c => c.dataset.habitId);
  const dragId = card.dataset.habitId;
  const at = ids.indexOf(dragId);
  const from = habits.findIndex(h => h.id === dragId);
  if (from >= 0 && at >= 0) {
    const [moved] = habits.splice(from, 1);
    let to = ids[at + 1] ? habits.findIndex(h => h.id === ids[at + 1]) : -1;
    if (to < 0 && ids[at - 1]) {
      const p = habits.findIndex(h => h.id === ids[at - 1]);
      to = p < 0 ? -1 : p + 1;
    }
    habits.splice(to < 0 ? habits.length : to, 0, moved);
  }

  render();
  scheduleCloudSave();
  toast("Đã di chuyển thói quen");
}

// ---- Modals (Reset / Help / Gallery / Add / Edit) ----
function renderDiff(id, val) {
  $(id).querySelectorAll(".opt").forEach(b => {
    const on = Number(b.dataset.d) === val;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
  });
}

function renderImp(id, val) {
  const el = $(id);
  if (!el) return;
  el.querySelectorAll(".opt").forEach(b => {
    const on = Number(b.dataset.imp) === val;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
  });
}

function renderScorePreview(p) {
  const el = $(p + "ScorePreview");
  if (!el) return;
  const diff = p === "add" ? store.newDiff : store.editDiff;
  const imp = p === "add" ? store.newImp : store.editImp;
  const sc = getSimpleHabitScore(diff, imp);
  const stampHtml = sc.stamp
    ? `<span class="diff-stamp mini rs-${sc.rank}" title="Con dấu ${escapeHtml(sc.rankName)}"><span class="stamp-ico" aria-hidden="true">${sh(sc.rank)}</span><span class="stamp-txt">${escapeHtml(sc.rankName.toUpperCase())}</span></span>`
    : `<span class="hb-sp-none">Chưa đóng dấu (&lt;20)</span>`;
  el.innerHTML = `<span class="hb-sp-left"><span class="hb-sp-ico" aria-hidden="true">${sh(sc.rank)}</span><span class="hb-sp-val"><b>${sc.xp} Quân công</b><small>${sc.diffXp} + ${sc.impXp} · ${escapeHtml(sc.rankName)}</small></span></span>${stampHtml}`;
}

function buildCritInputs(container, values = []) {
  container.innerHTML = RANKS.map((r, i) => `
    <div class="crit-item">
      <span>${r}</span>
      <input type="text" data-ci="${i}" value="${values[i] || ""}" placeholder="vd: ${(i + 1) * 10}p">
    </div>`).join("");
}

function renderResetHistory() {
  const history = $("resetHistory");
  history.replaceChildren();
  if (!store.careerResetHistory.length) {
    const empty = document.createElement("p");
    empty.className = "reset-empty";
    empty.textContent = "Chưa có lần reset nào.";
    history.append(empty);
    return;
  }

  [...store.careerResetHistory].reverse().forEach(entry => {
    const row = document.createElement("div");
    row.className = `reset-entry${entry.undoneAt ? " is-undone" : ""}`;

    const copy = document.createElement("div");
    copy.className = "reset-entry-copy";
    const title = document.createElement("strong");
    title.textContent = `Cấp ${entry.fromLevel} · ${entry.fromTitle}`;
    const date = document.createElement("span");
    date.textContent = `${new Date(entry.at).toLocaleString("vi-VN")} · Bắt đầu lại ${new Date(`${entry.startKey}T00:00:00`).toLocaleDateString("vi-VN")}`;
    copy.append(title, date);

    const undo = document.createElement("button");
    undo.className = "tbtn reset-undo";
    undo.type = "button";
    undo.textContent = entry.undoneAt ? "Đã hoàn tác" : "Hoàn tác";
    undo.disabled = !!entry.undoneAt;
    undo.setAttribute("aria-label", `Hoàn tác lần reset cấp ${entry.fromLevel}`);
    undo.onclick = () => undoCareerReset(entry.id);

    row.append(copy, undo);
    history.append(row);
  });
}

function openResetModal() {
  renderResetHistory();
  $("resetModal").hidden = false;
  updateModalScrollLock();
  requestAnimationFrame(() => $("closeReset").focus());
}

function closeResetModal() {
  $("resetModal").hidden = true;
  updateModalScrollLock();
  $("settingsBtn").focus();
}

async function resetCareerProgress() {
  const career = calcCareer();
  const firstConfirm = await uiConfirm(
    `Bạn có chắc muốn reset từ Cấp ${career.info.lv} · ${career.info.full} về cấp thấp nhất không?\n\nThói quen và toàn bộ nhật ký sẽ được giữ nguyên.`,
    { title: "Reset quân hàm", icon: "↻", okText: "Tiếp tục", danger: true }
  );
  if (!firstConfirm) return;

  const secondConfirm = await uiConfirm(
    "Quân công và Điểm kỷ luật sẽ bắt đầu tính lại từ hôm nay, các thói quen bạn tích từ bây giờ sẽ được tính. Bạn có chắc chắn muốn tiếp tục?",
    { title: "Xác nhận lần cuối", icon: "⚠️", okText: "Reset ngay", danger: true }
  );
  if (!secondConfirm) return;

  const at = Date.now();
  const startKey = tk;
  store.careerResetHistory = normalizeCareerResetHistory([...store.careerResetHistory, {
    id: `${at}-${Math.random().toString(36).slice(2, 8)}`,
    at,
    startKey,
    previousStartKey: store.careerStartKey,
    fromLevel: career.info.lv,
    fromTitle: career.info.full,
    fromXp: career.xp,
    fromMerit: career.merit,
    undoneAt: null
  }]);
  store.careerStartKey = startKey;
  save();
  render();
  renderResetHistory();
  toast("Đã reset quân hàm về cấp thấp nhất");
}

async function undoCareerReset(id) {
  const index = store.careerResetHistory.findIndex(entry => entry.id === id);
  if (index < 0 || store.careerResetHistory[index].undoneAt) return;

  const laterActiveResets = store.careerResetHistory.slice(index + 1).filter(entry => !entry.undoneAt).length;
  const message = laterActiveResets
    ? `Hoàn tác lần reset này cũng vô hiệu hóa ${laterActiveResets} lần reset mới hơn. Thói quen và nhật ký vẫn được giữ nguyên. Tiếp tục?`
    : "Hoàn tác lần reset này và khôi phục mốc quân hàm trước đó? Thói quen và nhật ký vẫn được giữ nguyên.";
  if (!(await uiConfirm(message, { title: "Hoàn tác reset", icon: "↩️", okText: "Hoàn tác" }))) return;

  const undoneAt = Date.now();
  store.careerStartKey = store.careerResetHistory[index].previousStartKey;
  store.careerResetHistory = store.careerResetHistory.map((entry, entryIndex) =>
    entryIndex >= index && !entry.undoneAt ? { ...entry, undoneAt } : entry
  );
  save();
  render();
  renderResetHistory();
  toast(laterActiveResets ? "Đã hoàn tác lần reset và các lần sau đó" : "Đã hoàn tác lần reset");
}

let helpReturnFocus = null;
function openHelpModal() {
  const { merit } = calcCareer();
  const curTier = merit >= 85 ? "flow" : merit >= 60 ? "steady" : merit >= 35 ? "rusted" : "accused";
  $("helpTiers").querySelectorAll(".help-row").forEach(row => {
    row.classList.toggle("active", row.dataset.tier === curTier);
  });
  helpReturnFocus = $("settingsMenu").contains(document.activeElement)
    ? $("settingsBtn")
    : document.activeElement;
  $("helpModal").hidden = false;
  updateModalScrollLock();
  requestAnimationFrame(() => $("closeHelp").focus());
}

function closeHelpModal() {
  $("helpModal").hidden = true;
  updateModalScrollLock();
  const target = helpReturnFocus;
  helpReturnFocus = null;
  if (target instanceof HTMLElement && target.isConnected) target.focus();
  else $("helpBtn").focus();
}

let rankGalleryReturnFocus = null;
function openRankGalleryModal() {
  renderRankGallery();
  rankGalleryReturnFocus = document.activeElement;
  $("rankGalleryModal").hidden = false;
  updateModalScrollLock();
  requestAnimationFrame(() => $("closeRankGallery").focus());
}

function closeRankGalleryModal() {
  $("rankGalleryModal").hidden = true;
  updateModalScrollLock();
  const target = rankGalleryReturnFocus;
  rankGalleryReturnFocus = null;
  if (target instanceof HTMLElement && target.isConnected) target.focus();
}

function renderDaySelector(containerId, selectedDays) {
  $(containerId).innerHTML = DAYS.map((label, day) => `
    <button type="button" class="day-btn${selectedDays.includes(day) ? " on" : ""}" data-day="${day}" aria-pressed="${selectedDays.includes(day)}">
      ${label}
    </button>
  `).join("");
}

function renderFlameMode(p, mode, flameMode = "day") {
  const wrap = $(p + "FlameWrap");
  const fm = flameMode === "week" ? "week" : "day";
  if (wrap) wrap.hidden = mode === "weekly";
  const seg = $(p + "FlameMode");
  if (seg) seg.querySelectorAll("[data-fm]").forEach(b => {
    const on = b.dataset.fm === fm;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
  });
  const hint = $(p + "FlameHint");
  if (hint) {
    hint.textContent = fm === "week"
      ? "Hợp thói quen cố định ít buổi/tuần (vd: chỉ CN). Hoàn thành đủ lịch tuần là +1 lửa tuần."
      : "Mỗi buổi có lịch tính 1 lửa. Đạt mốc 7 / 14 / 30… ngày để thưởng Quân công.";
  }
}

function renderSched(p, mode, n, flameMode = (p === "add" ? store.newStreakMode : store.editStreakMode)) {
  $(p + "Sched").querySelectorAll("[data-sm]").forEach(b => {
    const on = b.dataset.sm === mode;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
  });
  $(p + "DaysWrap").hidden = mode === "weekly";
  $(p + "WeeklyWrap").hidden = mode !== "weekly";
  $(p + "WeeklyN").querySelectorAll("[data-wn]").forEach(b => {
    const on = Number(b.dataset.wn) === n;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
  });
  renderFlameMode(p, mode, flameMode);
}

function renderSlot(p, v) {
  $(p + "Slot").querySelectorAll("[data-sl]").forEach(b => b.classList.toggle("on", b.dataset.sl === v));
}

function renderAutoTickRankChips(container, selectedRank) {
  if (!container) return;
  const active = Number.isInteger(selectedRank) ? Math.max(1, Math.min(6, selectedRank)) : 1;
  container.innerHTML = RANKS.map((r, i) =>
    `<button class="opt${active === i + 1 ? " on" : ""}" type="button" data-atrank="${i + 1}">${r}</button>`
  ).join("");
}

function renderModalAutoTick(p) {
  const on = p === "add" ? store.newAutoTick : store.editAutoTick;
  const rank = p === "add" ? store.newAutoTickRank : store.editAutoTickRank;
  const type = p === "add" ? store.nt : store.editType;
  const timeVal = $(p + "Time")?.value || "";
  const btn = $(p + "AutoTickBtn");
  const stateEl = $(p + "AutoTickState");
  const hintEl = $(p + "AutoTickHint");
  const rankWrap = $(p + "AutoTickRankWrap");
  if (btn) {
    btn.classList.toggle("on", !!on);
    btn.setAttribute("aria-pressed", !!on);
  }
  if (stateEl) stateEl.textContent = on ? "Bật" : "Tắt";
  if (hintEl) {
    hintEl.textContent = on
      ? (isValidTimeStr(timeVal)
        ? `Tự đánh dấu hoàn thành lúc ${timeVal} vào các ngày có lịch`
        : "Chọn giờ cụ thể ở trên để hẹn tự động tick")
      : "Tự đánh dấu hoàn thành mỗi ngày khi đúng giờ đã đặt";
  }
  if (rankWrap) {
    rankWrap.hidden = !(on && type === "ranked");
    renderAutoTickRankChips($(p + "AutoTickRanks"), rank);
  }
}

function openAddModal() {
  store.newMode = "days"; store.newWeekly = 3; store.newStreakMode = "day"; store.newSlot = "";
  store.newAutoTick = false; store.newAutoTickRank = 1;
  $("addTime").value = "";
  renderSched("add", store.newMode, store.newWeekly, store.newStreakMode);
  renderSlot("add", store.newSlot);
  $("nm").value = "";
  $("startDate").max = tk;
  $("startDate").value = tk;
  $("addIconInput").value = "";
  store.nt = "simple";
  store.newDays = [...ALL_DAYS];
  renderDaySelector("addDaysSelector", store.newDays);
  $("types").querySelectorAll(".opt").forEach(b => b.classList.toggle("on", b.dataset.t === store.nt));
  $("addCritWrap").hidden = true;
  store.newDiff = 1;
  store.newImp = 2;
  renderDiff("addDiff", store.newDiff);
  renderImp("addImp", store.newImp);
  renderScorePreview("add");
  if ($("addNote")) $("addNote").value = "";
  $("addDiffWrap").hidden = false;
  renderModalAutoTick("add");
  buildCritInputs($("addCritGrid"));
  $("addModal").hidden = false;
  updateModalScrollLock();
  requestAnimationFrame(() => $("nm").focus());
}

function closeAddModal() {
  $("addModal").hidden = true;
  updateModalScrollLock();
  $("addbtn").focus();
}

function addHabit() {
  const v = $("nm").value.trim();
  if (!v) return $("nm").focus();
  const startDate = $("startDate").value || tk;
  if (startDate > tk) {
    toast("Ngày bắt đầu không thể ở tương lai");
    return $("startDate").focus();
  }
  const timeVal = $("addTime").value || "";
  if (store.newAutoTick && !isValidTimeStr(timeVal)) {
    toast("Vui lòng chọn giờ cụ thể để bật tự động tick");
    return $("addTime").focus();
  }
  const criteria = Array.from($("addCritGrid").querySelectorAll("input")).map(inp => inp.value.trim());
  const h = {
    id: "h" + Date.now(),
    createdAt: tk,
    startDate,
    icon: $("addIconInput").value.trim() || "✨",
    days: store.newMode === "weekly" || store.newDays.length === ALL_DAYS.length ? [] : [...store.newDays],
    weekly: store.newMode === "weekly" ? store.newWeekly : 0,
    streakMode: store.newMode === "weekly" ? "week" : (store.newStreakMode === "week" ? "week" : "day"),
    slot: store.newSlot,
    time: timeVal,
    autoTick: !!store.newAutoTick,
    autoTickRank: store.nt === "ranked" ? store.newAutoTickRank : null,
    autoTickArmedAt: store.newAutoTick ? Date.now() : null,
    autoTickDoneKey: "",
    name: v,
    type: store.nt,
    criteria,
    difficulty: store.nt === "simple" ? store.newDiff : 1,
    importance: store.nt === "simple" ? store.newImp : 2,
    note: ($("addNote")?.value || "").trim(),
    logs: {}
  };
  store.habits.push(h);
  closeAddModal();
  render();
  scheduleReminders();
  checkAutoTicks();
  scheduleCloudSave();
  toast("Đã thêm thói quen mới");
}

function openEditModal(h) {
  store.editingId = h.id;
  $("editIconInput").value = h.icon || "✨";
  store.editDays = Array.isArray(h.days)
    ? [...new Set(h.days.filter(day => Number.isInteger(day) && day >= 0 && day < DAYS.length))]
    : [];
  if (!store.editDays.length) store.editDays = [...ALL_DAYS];
  store.editDays.sort((a, b) => a - b);
  renderDaySelector("editDaysSelector", store.editDays);
  store.editMode = isWeekly(h) ? "weekly" : "days";
  store.editWeekly = isWeekly(h) ? h.weekly : 3;
  store.editStreakMode = h.streakMode === "week" ? "week" : "day";
  renderSched("edit", store.editMode, store.editWeekly, store.editStreakMode);
  store.editSlot = slotOf(h);
  renderSlot("edit", store.editSlot);
  $("editTime").value = h.time || "";
  store.editType = h.type || "simple";
  store.editAutoTick = !!h.autoTick && isValidTimeStr(h.time);
  store.editAutoTickRank = getAutoTickRank(h) || 1;
  $("editNm").value = h.name;
  $("editStartDate").max = tk;
  $("editStartDate").value = habitStartKey(h);
  $("editTypes").querySelectorAll(".opt").forEach(b => b.classList.toggle("on", b.dataset.t === store.editType));
  $("editCritWrap").hidden = store.editType !== "ranked";
  store.editDiff = normalizeLevel3(h.difficulty, 1);
  store.editImp = normalizeLevel3(h.importance, 2);
  renderDiff("editDiff", store.editDiff);
  renderImp("editImp", store.editImp);
  renderScorePreview("edit");
  if ($("editNote")) $("editNote").value = typeof h.note === "string" ? h.note : "";
  $("editDiffWrap").hidden = store.editType === "ranked";
  renderModalAutoTick("edit");
  buildCritInputs($("editCritGrid"), h.criteria || []);
  $("editModal").hidden = false;
  updateModalScrollLock();
  $("editNm").focus();
}

function refreshAutoTickModalLive(nowMs = Date.now()) {
  const modal = $("autoTickModal");
  if (!modal || modal.hidden) return;
  const h = store.habits.find(x => x.id === store.autoTickHabitId);
  if (!h) return;
  const t = store.timers?.[h.id];
  const liveBox = $("atLiveBox");
  if (!liveBox) return;
  if (!t) {
    liveBox.hidden = true;
    return;
  }
  const remMs = t.paused ? t.leftMs : Math.max(0, t.endAt - nowMs);
  liveBox.hidden = false;
  $("atLiveTime").textContent = formatTimerMs(remMs);
  $("atLivePause").textContent = t.paused ? "Tiếp tục" : "Tạm dừng";
}

function renderAutoTickModalControls(h) {
  const rk = h.type === "ranked";
  $("atCountdownRankWrap").hidden = !rk;
  if (rk) renderAutoTickRankChips($("atCountdownRanks"), store.autoTickCountdownRank);

  const on = !!store.autoTickDailyOn;
  const dailyBtn = $("atDailyToggle");
  dailyBtn.classList.toggle("on", on);
  dailyBtn.setAttribute("aria-pressed", on);
  $("atDailyState").textContent = on ? "Bật" : "Tắt";
  const tVal = $("atDailyTime").value;
  $("atDailyHint").textContent = on
    ? (isValidTimeStr(tVal) ? `Tự động tick hằng ngày lúc ${tVal}` : "Chọn giờ cụ thể bên dưới")
    : "Tự đánh dấu vào các ngày có lịch";
  $("atDailyRankWrap").hidden = !(on && rk);
  if (on && rk) renderAutoTickRankChips($("atDailyRanks"), store.autoTickDailyRank);
}

function openAutoTickModal(h) {
  store.autoTickHabitId = h.id;
  $("atHabitName").textContent = `${h.icon || "✨"} ${h.name}`;
  $("atMinInput").value = "15";
  $("atSecInput").value = "0";
  $("atPresets").querySelectorAll("[data-atmin]").forEach(b => b.classList.toggle("on", b.dataset.atmin === "15"));
  store.autoTickCountdownRank = getAutoTickRank(h) || 1;
  store.autoTickDailyOn = !!h.autoTick && isValidTimeStr(h.time);
  store.autoTickDailyRank = getAutoTickRank(h) || 1;
  $("atDailyTime").value = h.time || "";
  renderAutoTickModalControls(h);
  refreshAutoTickModalLive();
  $("autoTickModal").hidden = false;
  updateModalScrollLock();
  requestAnimationFrame(() => $("atStartBtn").focus());
}

function closeAutoTickModal() {
  $("autoTickModal").hidden = true;
  store.autoTickHabitId = null;
  updateModalScrollLock();
}

export function checkAutoTicks(nowMs = Date.now()) {
  let changed = false;
  let dirtyTimers = false;
  const countdownDone = [];
  const scheduledDone = [];
  let celebratoryLast = null;

  for (const [id, t] of Object.entries(store.timers || {})) {
    if (!t) continue;
    if (t.dateKey && t.dateKey !== tk) {
      delete store.timers[id];
      dirtyTimers = true;
      continue;
    }
    const h = store.habits.find(x => x.id === id);
    if (!h) {
      delete store.timers[id];
      dirtyTimers = true;
      continue;
    }
    if (isDone(h, tk) || isFrozen(h, tk) || isSkipped(h, tk)) {
      delete store.timers[id];
      dirtyTimers = true;
      continue;
    }
    if (!t.paused && t.endAt <= nowMs) {
      delete store.timers[id];
      dirtyTimers = true;
      const pb = bestRank(h), pc = calc(h).cur, prevInfo = calcCareer().info;
      const rank = h.type === "ranked" ? (t.rank || 1) : 1;
      const rect = document.querySelector(`.habit-card[data-habit-id="${h.id}"] .big`)?.getBoundingClientRect() || null;
      const ok = setLog(h, tk, rank);
      if (ok) {
        store.last = h.id + tk;
        celebratoryLast = { h, rect, pb, pc, prevInfo };
        countdownDone.push(h.name);
        changed = true;
      }
    }
  }
  if (dirtyTimers) saveTimers();

  store.habits.forEach(h => {
    if (!shouldScheduledAutoTick(h, today, nowMs)) return;
    h.autoTickDoneKey = tk;
    const rank = h.type === "ranked" ? (getAutoTickRank(h) || 1) : 1;
    const ok = setLog(h, tk, rank);
    if (ok) {
      store.last = h.id + tk;
      scheduledDone.push(h.name);
      changed = true;
    }
  });

  if (changed) {
    render();
    refreshAutoTickModalLive(nowMs);
    if (celebratoryLast && countdownDone.length === 1 && !scheduledDone.length) {
      const { h, rect, pb, pc, prevInfo } = celebratoryLast;
      celebrate(h, tk, rect, pb, pc, prevInfo);
      toast(`⏱ Hết giờ! Đã tự động tick "${countdownDone[0]}"`, undefined, undefined, 4200);
    } else {
      const dueNow = store.habits.filter(x => isDue(x, today) || isDone(x, tk));
      const allDoneToday = dueNow.length && dueNow.some(x => isDone(x, tk)) && dueNow.every(x => isDone(x, tk) || isFrozen(x, tk) || isSkipped(x, tk));
      window.FocusSound?.play?.(allDoneToday ? "habitAllDone" : "habitCheck");
      const parts = [];
      if (countdownDone.length) parts.push(`⏱ Đếm ngược xong: ${countdownDone.join(", ")}`);
      if (scheduledDone.length) parts.push(`⏰ Tự động tick: ${scheduledDone.join(", ")}`);
      toast(parts.join(" · "), undefined, undefined, 4500);
    }
  } else if (dirtyTimers) {
    render();
    refreshAutoTickModalLive(nowMs);
  }
  return changed;
}

// ---- Nhắc giờ (Notifications & Reminders: Web/PWA, Desktop Electron, Android AlarmManager) ----
const isAndroidApp = () => !!window.FocusAndroid?.isAndroid;
const isDesktopApp = () => !!window.FocusDesktop?.isDesktop;
const notifSupported = () => isAndroidApp() || isDesktopApp() || ("Notification" in window);
const notifOn = () => {
  if (localStorage.getItem(NOTIF_KEY) !== "1") return false;
  if (isAndroidApp()) return !!window.FocusAndroid.hasNotificationPermission?.();
  if (isDesktopApp()) return true;
  return "Notification" in window && Notification.permission === "granted";
};
const canTrigger = () => !isAndroidApp() && !isDesktopApp() && "serviceWorker" in navigator && "showTrigger" in Notification.prototype && typeof TimestampTrigger !== "undefined";

function buildNotifOpts(p) {
  return {
    tag: p.tag || "hr:reminder",
    body: p.body || "",
    icon: "focus/focus-icon-192.png",
    badge: "focus/focus-icon-192.png",
    renotify: true,
    requireInteraction: !!p.urgent,
    vibrate: p.urgent ? [240, 110, 240, 110, 320] : [180, 100, 180],
    data: { url: "./?view=habit", view: "habit" }
  };
}

async function showHabitNotificationNow(p) {
  const title = p?.title || "Focus · Nhắc thói quen";
  const body = p?.body || "";
  const tag = p?.tag || "hr:now";
  const urgent = !!p?.urgent;
  if (isAndroidApp()) {
    return !!window.FocusAndroid.showHabitNotification?.(title, body, tag, urgent);
  }
  if (isDesktopApp()) {
    try {
      const ok = await window.FocusDesktop.showNotification?.({ title, body, tag, urgent, cmd: "openHabit" });
      if (ok) return true;
    } catch { /* fallback browser notification */ }
  }
  if (!("Notification" in window) || Notification.permission !== "granted") return false;
  const opts = buildNotifOpts({ title, body, tag, urgent });
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) {
      await reg.showNotification(title, opts);
      return true;
    }
  } catch { /* fallback to window Notification */ }
  try {
    const n = new Notification(title, { body, tag, icon: "focus/focus-icon-192.png" });
    n.onclick = () => {
      try { window.focus(); } catch { /* ignore */ }
      if (typeof window.A?.go === "function") window.A.go("habit");
    };
    return true;
  } catch {
    return false;
  }
}

function reminderPlan() {
  const out = [], now = Date.now();
  for (let i = 0; i < 3; i++) {
    const d = add(today, i), k = key(d);
    if (store.globalRest[k]) continue;
    store.habits.forEach(h => {
      if (!h.time || k < habitStartKey(h)) return;
      if (isWeekly(h)) {
        if (isSkipped(h, k)) return;
        const ws = weekStats(h, d);
        if (ws.target > 0 && ws.count >= ws.target) return;
      } else if (!isScheduled(h, d) || isFrozen(h, k) || isSkipped(h, k)) return;
      if (i === 0 && isDone(h, tk)) return;
      const [hh, mm] = h.time.split(":").map(Number);
      const ts = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, 0).getTime();
      if (ts <= now + 3000) return;
      out.push({
        tag: `hr:${h.id}:${k}`, ts, urgent: false,
        title: `${h.icon || "✨"} ${h.name}`,
        body: h.type === "ranked" ? "Đến giờ rồi, chọn mức Quân công hôm nay nhé." : "Đến giờ rồi, tick thôi!"
      });
    });
  }
  // Thông báo cứu chuỗi buổi tối (20:30) và chốt ngày (22:30) — áp dụng cả thói quen không có giờ riêng
  const rescue = getStreakRescueState(now, { forceAll: true });
  if (rescue.items.length > 0) {
    const top = rescue.top;
    const slots = [
      { hh: 20, mm: 30, urgent: false, tag: "hr:rescue:2030", title: rescue.items.length === 1 ? `🔥 Đừng để mất chuỗi ${top.streak} ${top.unit}!` : `🔥 Còn ${rescue.items.length} chuỗi chưa giữ lửa hôm nay`, body: top.minCue ? `${top.name} — chỉ cần tối thiểu: ${top.minCue}.` : `${top.name} đang chờ bạn tích trước 00:00.` },
      { hh: 22, mm: 30, urgent: true, tag: "hr:rescue:2230", title: `⏰ Còn 90 phút để cứu chuỗi ${top.streak} ${top.unit}!`, body: `Mở để tích nhanh ${top.name} hoặc bật ❄️ Đóng băng trước 00:00.` }
    ];
    slots.forEach(sl => {
      const ts = new Date(today.getFullYear(), today.getMonth(), today.getDate(), sl.hh, sl.mm, 0).getTime();
      if (ts > now + 3000) out.push({ tag: `${sl.tag}:${tk}`, ts, urgent: sl.urgent, title: sl.title, body: sl.body });
    });
  }
  return out;
}

async function clearReminders(reg) {
  store.inAppTimers.forEach(clearTimeout);
  store.inAppTimers = [];
  if (isAndroidApp()) {
    window.FocusAndroid.clearHabitReminders?.();
  }
  try {
    const targetReg = reg || ("serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null);
    if (!targetReg) return;
    const list = await targetReg.getNotifications({ includeTriggered: true });
    list.filter(n => (n.tag || "").startsWith("hr:")).forEach(n => n.close());
  } catch { /* trình duyệt không hỗ trợ includeTriggered */ }
}

async function syncReminders() {
  if (!notifOn()) {
    await clearReminders();
    return;
  }
  const plan = reminderPlan();
  if (isAndroidApp()) {
    window.FocusAndroid.scheduleHabitReminders?.(JSON.stringify(plan));
    return;
  }
  const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
  await clearReminders(reg);
  if (reg && canTrigger()) {
    for (const p of plan) {
      try { await reg.showNotification(p.title, { ...buildNotifOpts(p), showTrigger: new TimestampTrigger(p.ts) }); } catch { /* bỏ qua */ }
    }
    return;
  }
  const now = Date.now();
  plan.filter(p => p.ts - now < 24 * 3600e3).forEach(p => {
    store.inAppTimers.push(setTimeout(() => { showHabitNotificationNow(p).catch(() => {}); }, Math.max(1000, p.ts - now)));
  });
}

export function scheduleReminders() {
  clearTimeout(store.reminderT);
  store.reminderT = setTimeout(() => { syncReminders().catch(() => {}); }, 800);
}

function updateNotifBtn() {
  const on = notifOn();
  const b = $("notifBtn");
  if (!b) return;
  b.classList.toggle("on", on);
  b.title = on ? "Thông báo nhắc giữ chuỗi: đang bật (bấm để tắt)" : "Bật thông báo nhắc trên điện thoại / máy tính";
  b.setAttribute("aria-pressed", on);
}

async function sendTestHabitNotification() {
  const rescue = getStreakRescueState(Date.now(), { forceAll: true });
  const top = rescue.top;
  const sample = top
    ? {
        title: `🔔 Đã bật nhắc giữ chuỗi (${top.streak} ${top.unit})`,
        body: top.minCue
          ? `Ví dụ nhắc tối: ${top.name} — chỉ cần tối thiểu “${top.minCue}”.`
          : `Ví dụ nhắc tối: ${top.name} đang chờ bạn tích trước 00:00.`,
        tag: "hr:test",
        urgent: false
      }
    : {
        title: "🔔 Thông báo Focus đã sẵn sàng!",
        body: "App sẽ tự nhắc theo giờ bạn đặt và nhắc giữ chuỗi lúc 20:30 & 22:30.",
        tag: "hr:test",
        urgent: false
      };
  const ok = await showHabitNotificationNow(sample);
  if (ok) toast("Đã gửi thông báo thử lên máy ✅");
  else toast("Không gửi được thông báo — hãy kiểm tra quyền thông báo của trình duyệt/thiết bị.", undefined, undefined, 5000);
}

async function enableHabitNotifications() {
  if (!notifSupported()) {
    toast("Thiết bị này chưa hỗ trợ thông báo.");
    return false;
  }
  if (isAndroidApp()) {
    localStorage.setItem(NOTIF_KEY, "1");
    if (window.FocusAndroid.hasNotificationPermission?.()) {
      updateNotifBtn();
      render();
      await syncReminders();
      await sendTestHabitNotification();
      return true;
    }
    window.FocusAndroid.requestNotificationPermission?.();
    toast("Hãy bấm “Cho phép” trên hộp thoại quyền thông báo của điện thoại.", undefined, undefined, 5000);
    return false;
  }
  if (!isDesktopApp()) {
    let perm = Notification.permission;
    if (perm === "default") perm = await Notification.requestPermission();
    if (perm !== "granted") {
      toast("Chưa được cho phép thông báo. Hãy bật quyền trong cài đặt trình duyệt / điện thoại.", undefined, undefined, 6000);
      return false;
    }
  }
  localStorage.setItem(NOTIF_KEY, "1");
  updateNotifBtn();
  render();
  await syncReminders();
  await sendTestHabitNotification();
  return true;
}

// ---- Gắn toàn bộ Event Listeners ----
export function initActions() {
  // Drag & drop
  $("list").addEventListener("pointerdown", e => {
    if (store.onlyDone) return;
    const handle = e.target.closest("[data-drag-handle]");
    const cardEl = handle?.closest(".habit-card");
    if (!cardEl || cardEl.classList.contains("off-today") || e.target.closest("button") || e.target.closest("details")) return;
    if (!e.isPrimary || e.button !== 0) return;

    const rect = cardEl.getBoundingClientRect();
    const state = {
      card: cardEl,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      rect,
      isDragging: false,
      offsetY: e.clientY - rect.top,
      deltaY: 0,
      timer: null,
      lastY: e.clientY
    };

    state.timer = setTimeout(() => {
      if (store.dragState !== state) return;
      state.isDragging = true;
      startDrag();
    }, e.pointerType === "touch" ? 280 : 200);

    store.dragState = state;
  });

  document.addEventListener("pointermove", e => {
    if (!store.dragState || e.pointerId !== store.dragState.pointerId) return;
    if (!store.dragState.isDragging) {
      if (Math.hypot(e.clientX - store.dragState.startX, e.clientY - store.dragState.startY) > 8) {
        clearTimeout(store.dragState.timer);
        store.dragState = null;
      }
      return;
    }
    e.preventDefault();
    store.dragState.deltaY = e.clientY - store.dragState.startY;
    store.dragState.card.style.transform = `scale(1.02) translateY(${store.dragState.deltaY}px)`;
    store.dragState.lastY = e.clientY;
    updatePlaceholder();
  });

  document.addEventListener("touchmove", e => {
    if (store.dragState && store.dragState.isDragging && e.cancelable) e.preventDefault();
  }, { passive: false });

  $("list").addEventListener("contextmenu", e => {
    if (e.target.closest("[data-drag-handle]")) e.preventDefault();
  });

  document.addEventListener("pointerup", e => {
    if (!store.dragState || e.pointerId !== store.dragState.pointerId) return;
    if (store.dragState.isDragging) finishDrag();
    else clearTimeout(store.dragState.timer);
    store.dragState = null;
  });

  document.addEventListener("pointercancel", e => {
    if (!store.dragState || e.pointerId !== store.dragState.pointerId) return;
    if (store.dragState.isDragging) finishDrag();
    else clearTimeout(store.dragState.timer);
    store.dragState = null;
  });

  document.addEventListener("click", e => {
    if (e.target.closest(".habit-menu") || e.target.closest(".rank-menu") || e.target.closest(".settings-menu")) return;
    document.querySelectorAll(".habit-menu[open], .rank-menu[open], .settings-menu[open]").forEach(menu => menu.removeAttribute("open"));
    if (!e.target.closest(".week-rank-popup") && !e.target.closest("[data-k]")) {
      let changed = false;
      Object.keys(store.wkSel).forEach(id => {
        if (store.wkSel[id]) {
          store.wkSel[id] = null;
          store.wkPos[id] = null;
          changed = true;
        }
      });
      if (changed) render();
    }
  });

  // Rank Sheet
  $("rsClose").onclick = closeRankSheet;
  $("rankSheet").addEventListener("click", e => {
    if (e.target === $("rankSheet")) return closeRankSheet();
    const b = e.target.closest("button");
    if (!b || !store.sheetCtx) return;
    const h = store.habits.find(x => x.id === store.sheetCtx.id);
    if (!h) return closeRankSheet();
    const { k, rect } = store.sheetCtx;
    if (b.id === "rsClear") {
      delete h.logs[k];
      window.FocusSound?.play?.("uncheck");
      scheduleCloudSave();
      closeRankSheet();
      render();
      return;
    }
    if (!b.dataset.rsr) return;
    const pb = bestRank(h), pc = calc(h).cur, prevInfo = calcCareer().info;
    const ok = setLog(h, k, +b.dataset.rsr);
    closeRankSheet();
    if (ok !== null) store.last = h.id + k;
    if (ok) celebrate(h, k, rect, pb, pc, prevInfo);
    render();
  });

  // Card list clicks (shared for Hôm nay & Hôm qua)
  function bindHabitListActions(container, getTargetDate) {
    container.addEventListener("click", e => {
      const targetDate = typeof getTargetDate === "function" ? getTargetDate() : getTargetDate;
      const targetKey = key(targetDate);
      const isTodayList = targetKey === tk;
      const dayWord = isTodayList ? "hôm nay" : "hôm qua";
      const t = e.target.closest("button");
      if (!t || t.disabled) return;
      if (t.dataset.offtoggle) { store.showOff = !store.showOff; render(); return; }
      if (t.dataset.yestofftoggle) { store.showOffYest = !store.showOffYest; render(); return; }
      if (t.dataset.rescueToggle) { store.rescueExpanded = !store.rescueExpanded; render(); return; }
      if (t.dataset.rescueNotif) { enableHabitNotifications().catch(() => {}); return; }
      if (t.dataset.rescueNotifTest) { sendTestHabitNotification().catch(() => {}); return; }
      if (t.dataset.yestglobal) {
        if (store.globalRest[yk]) {
          delete store.globalRest[yk];
          toast("Đã hủy nghỉ cả ngày hôm qua");
        } else {
          const chk = canGlobalRest(yesterday);
          if (!chk.ok) {
            toast(chk.msg, undefined, undefined, 4200);
            return;
          }
          store.globalRest[yk] = true;
          const skipNames = chk.skippedHabits?.length ? chk.skippedHabits.map(x => x.name).join(", ") : "";
          toast(
            skipNames
              ? `❄️ Đã nghỉ ${chk.eligibleCount} thói quen hôm qua (${skipNames} hết lượt/vừa nghỉ nên giữ nguyên)`
              : "❄️ Đã bật nghỉ cả ngày hôm qua — hôm nay nhớ hoàn thành để không nghỉ 2 ngày liên tiếp!",
            undefined, undefined, 4800
          );
        }
        render();
        scheduleCloudSave();
        return;
      }

      const habits = store.habits;
      const idx = habits.findIndex(x => x.id === t.dataset.h);
      if (idx === -1) return;
      const h = habits[idx];
      const rk = h.type === "ranked";
      const rect = t.getBoundingClientRect();

      if (t.dataset.rankopen) { openRankSheet(h, targetKey, rect); return; }

      if (t.dataset.move) {
        const cards = Array.from(container.querySelectorAll(".habit-card:not(.off-today)"));
        const currentCard = t.closest(".habit-card");
        const currentIndex = cards.indexOf(currentCard);
        const direction = t.dataset.move === "up" ? -1 : 1;
        const neighbor = cards[currentIndex + direction];
        const neighborId = neighbor?.dataset.habitId;
        const neighborHabit = habits.find(item => item.id === neighborId);
        if (!neighborHabit || isDone(h, targetKey) !== isDone(neighborHabit, targetKey)) return;

        const neighborIndex = habits.findIndex(item => item.id === neighborId);
        [habits[idx], habits[neighborIndex]] = [habits[neighborIndex], habits[idx]];
        render();
        scheduleCloudSave();
        toast(`Đã di chuyển thói quen ${direction < 0 ? "lên" : "xuống"}`);
        return;
      }

      if (t.dataset.timeropen) {
        t.closest(".habit-menu")?.removeAttribute("open");
        openAutoTickModal(h);
        return;
      }

      if (t.dataset.timerpause) {
        const cur = store.timers?.[h.id];
        if (!cur) return;
        const nowMs = Date.now();
        store.timers[h.id] = cur.paused
          ? { ...cur, paused: false, endAt: nowMs + cur.leftMs }
          : { ...cur, paused: true, leftMs: Math.max(1000, cur.endAt - nowMs), endAt: 0 };
        saveTimers();
        render();
        refreshAutoTickModalLive(nowMs);
        return;
      }

      if (t.dataset.timercancel) {
        clearHabitTimer(h.id);
        render();
        refreshAutoTickModalLive();
        toast("Đã hủy hẹn giờ đếm ngược");
        return;
      }

      if (t.dataset.del) {
        t.closest(".habit-menu")?.removeAttribute("open");
        toast(`Xóa thói quen "${h.name}"?`, "🗑️ Xóa", () => {
          const curIdx = habits.findIndex(x => x.id === h.id);
          if (curIdx === -1) return;
          const removed = habits.splice(curIdx, 1)[0];
          clearHabitTimer(removed.id);
          render();
          scheduleCloudSave();
          toast(`Đã xóa "${removed.name}"`, "Hoàn tác", () => {
            habits.splice(Math.min(curIdx, habits.length), 0, removed);
            render();
            scheduleCloudSave();
            toast(`Đã khôi phục "${removed.name}"`);
          }, 5000);
        }, 8000);
        return;
      }

      if (t.dataset.edit) {
        t.closest(".habit-menu")?.removeAttribute("open");
        toast(`Đang mở chỉnh sửa "${h.name}"`);
        openEditModal(h);
        return;
      }

      if (t.dataset.skip) {
        t.closest(".habit-menu")?.removeAttribute("open");
        if (isSkipped(h, targetKey)) {
          delete h.logs[targetKey];
          toast(`Đã hủy bỏ qua ${dayWord}`);
        } else {
          h.logs[targetKey] = { rank: null, frozen: false, skipped: true };
          const ws = weekStats(h, targetDate);
          const mon = mondayOf(targetDate);
          let availAfter = 0;
          const targetOffset = (targetDate.getDay() + 6) % 7;
          for (let i = targetOffset + 1; i < 7; i++) {
            const dk = key(add(mon, i));
            if (!store.globalRest[dk] && !isSkipped(h, dk)) availAfter++;
          }
          const needed = Math.max(0, ws.target - ws.count);
          if (needed > availAfter) {
            toast(`Đã bỏ qua ${dayWord} — Lưu ý: tuần này chỉ còn ${availAfter} ngày khả dụng cho ${needed} lần còn lại!`, undefined, undefined, 4500);
          } else {
            toast(`Đã bỏ qua ${dayWord} (tuần này ${ws.count}/${ws.target} lần)`);
          }
        }
        scheduleCloudSave();
        render();
        return;
      }

      if (t.dataset.rescueDone) {
        const pb = bestRank(h), pc = calc(h).cur, prevInfo = calcCareer().info;
        const ok = setLog(h, tk, 1);
        if (ok) {
          store.last = h.id + tk;
          celebrate(h, tk, rect, pb, pc, prevInfo);
        }
        render();
        return;
      }
      if (t.dataset.rescueRank) {
        openRankSheet(h, tk, rect);
        return;
      }
      if (t.dataset.rescueFrz) {
        const check = canFreeze(h, tk);
        if (!check.ok) {
          toast(check.msg, undefined, undefined, 4000);
          return;
        }
        h.logs[tk] = { rank: null, frozen: true, skipped: false };
        toast(`❄️ Đã bảo vệ chuỗi “${h.name}” hôm nay!`, undefined, undefined, 4000);
        scheduleCloudSave();
        render();
        return;
      }

      if (t.dataset.frz) {
        t.closest(".habit-menu")?.removeAttribute("open");
        if (isSelfFrozen(h, targetKey)) {
          delete h.logs[targetKey];
          toast("Đã hủy nghỉ, chuỗi tiếp tục!");
        } else {
          const check = canFreeze(h, targetKey);
          if (!check.ok) {
            toast(check.msg, undefined, undefined, 4000);
            return;
          }
          h.logs[targetKey] = { rank: null, frozen: true, skipped: false };
          const left = Math.max(0, MAX_FREEZES_PER_WEEK - getFreezeCountThisWeek(h, targetDate));
          if (isWeekly(h)) {
            const ws = weekStats(h, targetDate);
            const msg = h.weekly >= 2
              ? `❄️ Đã nghỉ ${dayWord} — chỉ tiêu tuần giảm còn ${ws.target} buổi (còn ${left} lượt tuần này)`
              : `❄️ Đã nghỉ ${dayWord} — chuỗi tuần được bảo lưu nếu tuần này chưa đủ 1 buổi`;
            toast(msg, undefined, undefined, 4500);
          } else {
            toast(`❄️ Đã nghỉ ${dayWord} (còn ${left} lượt tuần này) — Lưu ý không nghỉ 2 buổi liên tiếp!`, undefined, undefined, 4200);
          }
        }
        scheduleCloudSave();
        render();
        return;
      }

      if (t.dataset.clear) {
        delete h.logs[targetKey];
        scheduleCloudSave();
        t.closest("details")?.removeAttribute("open");
        render();
        return;
      }

      const pb = bestRank(h);
      const pc = calc(h).cur;
      const prevInfo = calcCareer().info;
      let k = targetKey;
      let ok = null;

      if (t.dataset.r) {
        k = targetKey;
        ok = setLog(h, k, +t.dataset.r);
        t.closest("details")?.removeAttribute("open");
      } else if (t.dataset.wkrank) {
        const [wkK, rStr] = t.dataset.wkrank.split(":");
        k = wkK;
        ok = setLog(h, k, +rStr);
        store.wkSel[h.id] = null;
        store.wkPos[h.id] = null;
      } else if (t.dataset.wkclose) {
        store.wkSel[h.id] = null;
        store.wkPos[h.id] = null;
        render();
        return;
      } else if (t.dataset.wkclear) {
        const wkK = store.wkSel[h.id];
        if (wkK) {
          delete h.logs[wkK];
          window.FocusSound?.play?.("uncheck");
          scheduleCloudSave();
        }
        store.wkSel[h.id] = null;
        store.wkPos[h.id] = null;
        render();
        return;
      } else if (t.dataset.big) {
        k = targetKey;
        ok = setLog(h, k, 1);
      } else if (t.dataset.k) {
        k = t.dataset.k;
        if (!rk) {
          ok = setLog(h, k);
        } else {
          if (k < tk) {
            openRankSheet(h, k, rect);
            return;
          } else if (!isDone(h, k)) {
            ok = setLog(h, k, 1);
          } else {
            ok = setLog(h, k, h.logs[k].rank);
          }
        }
      }

      if (ok !== null) store.last = h.id + k;
      if (ok) celebrate(h, k, rect, pb, pc, prevInfo);
      render();
    });
  }

  bindHabitListActions($("list"), () => today);
  bindHabitListActions($("yesterdayList"), () => yesterday);

  // Stats tab clicks
  $("stats").addEventListener("click", e => {
    const t = e.target.closest("button");
    if (!t || t.disabled) return;
    if (t.dataset.statmo) {
      store.statMo = Math.min(0, store.statMo + Number(t.dataset.statmo));
      renderStats();
      return;
    }
    if (t.dataset.statopen) {
      store.statOpen = store.statOpen === t.dataset.h ? null : t.dataset.h;
      renderStats();
      return;
    }
    const h = store.habits.find(x => x.id === t.dataset.h);
    if (!h) return;

    if (t.dataset.hmk) {
      const k = t.dataset.hmk;
      store.hmSel[h.id] = store.hmSel[h.id] === k ? null : k;
      renderStats();
      return;
    }
    if (t.dataset.hmclose) {
      store.hmSel[h.id] = null;
      renderStats();
      return;
    }
    if (t.dataset.hmclear) {
      const k = t.dataset.hmclear;
      delete h.logs[k];
      store.hmSel[h.id] = null;
      scheduleCloudSave();
      render();
      return;
    }
    if (t.dataset.hmskip) {
      const k = t.dataset.hmskip;
      if (isSkipped(h, k)) {
        delete h.logs[k];
        toast("Đã hủy bỏ qua");
      } else {
        h.logs[k] = { rank: null, frozen: false, skipped: true };
        toast("Đã đánh dấu bỏ qua");
      }
      store.hmSel[h.id] = null;
      scheduleCloudSave();
      render();
      return;
    }
    if (t.dataset.hmtoggle) {
      const k = t.dataset.hmtoggle;
      const pb = bestRank(h), pc = calc(h).cur;
      const prevInfo = calcCareer().info;
      const ok = setLog(h, k, 1);
      store.hmSel[h.id] = null;
      if (ok) celebrate(h, k, t.getBoundingClientRect(), pb, pc, prevInfo);
      render();
      return;
    }
    if (t.dataset.hmfrz) {
      const k = t.dataset.hmfrz;
      if (isSelfFrozen(h, k)) {
        delete h.logs[k];
        toast("Đã hủy ngày nghỉ");
      } else {
        const check = canFreeze(h, k);
        if (!check.ok) {
          toast(check.msg, undefined, undefined, 4000);
          return;
        }
        h.logs[k] = { rank: null, frozen: true, skipped: false };
        if (isWeekly(h)) {
          const ws = weekStats(h, new Date(`${k}T00:00:00`));
          const msg = h.weekly >= 2
            ? `❄️ Đã đánh dấu ngày nghỉ — chỉ tiêu tuần đó giảm còn ${ws.target} buổi`
            : `❄️ Đã đánh dấu ngày nghỉ — chuỗi tuần được bảo lưu`;
          toast(msg, undefined, undefined, 4200);
        } else {
          toast("❄️ Đã đánh dấu ngày nghỉ — Lưu ý không nghỉ 2 buổi liên tiếp!", undefined, undefined, 3800);
        }
      }
      scheduleCloudSave();
      store.hmSel[h.id] = null;
      render();
      return;
    }
    if (t.dataset.hmrank) {
      const [k, rStr] = t.dataset.hmrank.split(":");
      const pb = bestRank(h), pc = calc(h).cur;
      const prevInfo = calcCareer().info;
      const ok = setLog(h, k, +rStr);
      store.hmSel[h.id] = null;
      if (ok) celebrate(h, k, t.getBoundingClientRect(), pb, pc, prevInfo);
      render();
    }
  });

  // Global freeze & Done filter
  $("globalFreezeBtn").onclick = () => {
    if (store.globalRest[tk]) {
      delete store.globalRest[tk];
      toast("Đã kết thúc ngày nghỉ");
    } else {
      const chk = canGlobalRest(today);
      if (!chk.ok) {
        toast(chk.msg, undefined, undefined, 4200);
        return;
      }
      store.globalRest[tk] = true;
      const skipNames = chk.skippedHabits?.length ? chk.skippedHabits.map(x => x.name).join(", ") : "";
      toast(
        skipNames
          ? `❄️ Đã nghỉ ${chk.eligibleCount} thói quen hôm nay (${skipNames} hết lượt/vừa nghỉ nên giữ nguyên)`
          : "❄️ Đã bật nghỉ cả ngày hôm nay — ngày mai nhớ quay lại để không nghỉ 2 ngày liên tiếp!",
        undefined, undefined, 4800
      );
    }
    render();
    scheduleCloudSave();
  };

  $("todoFilterBtn").onclick = () => {
    store.onlyDone = !store.onlyDone;
    render();
  };

  // Tooltip touches
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-tip]");
    if (t) toast(t.dataset.tip, undefined, undefined, 4200);
  });

  // Difficulty & Importance buttons
  $("addDiff").addEventListener("click", e => {
    const b = e.target.closest("[data-d]");
    if (!b) return;
    store.newDiff = Number(b.dataset.d);
    renderDiff("addDiff", store.newDiff);
    renderScorePreview("add");
  });
  $("editDiff").addEventListener("click", e => {
    const b = e.target.closest("[data-d]");
    if (!b) return;
    store.editDiff = Number(b.dataset.d);
    renderDiff("editDiff", store.editDiff);
    renderScorePreview("edit");
  });
  $("addImp")?.addEventListener("click", e => {
    const b = e.target.closest("[data-imp]");
    if (!b) return;
    store.newImp = Number(b.dataset.imp);
    renderImp("addImp", store.newImp);
    renderScorePreview("add");
  });
  $("editImp")?.addEventListener("click", e => {
    const b = e.target.closest("[data-imp]");
    if (!b) return;
    store.editImp = Number(b.dataset.imp);
    renderImp("editImp", store.editImp);
    renderScorePreview("edit");
  });

  // Reset / Help / Rank gallery / Hero / Settings
  $("resetBtn").onclick = openResetModal;
  $("closeReset").onclick = closeResetModal;
  $("resetModal").addEventListener("click", e => {
    if (e.target === $("resetModal")) closeResetModal();
  });
  $("doCareerReset").onclick = resetCareerProgress;

  $("helpBtn").onclick = openHelpModal;
  $("closeHelp").onclick = closeHelpModal;
  $("helpModal").addEventListener("click", e => {
    if (e.target === $("helpModal")) closeHelpModal();
  });

  $("closeRankGallery").onclick = closeRankGalleryModal;
  $("rankGalleryModal").addEventListener("click", e => {
    if (e.target === $("rankGalleryModal")) closeRankGalleryModal();
  });

  $("hero").addEventListener("click", e => {
    const medalBtn = e.target.closest("[data-medal]");
    if (medalBtn) { toast(medalBtn.dataset.medal, undefined, undefined, 4200); return; }
    if (e.target.closest("[data-open-help]")) openHelpModal();
    if (e.target.closest("[data-open-gallery]")) openRankGalleryModal();
  });
  $("settingsMenu").addEventListener("click", e => {
    if (!e.target.closest("button")) return;
    $("settingsMenu").open = false;
    $("settingsBtn").focus();
  });

  // Global Escape handler for modals & sheet
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if ($("settingsMenu").open) {
      $("settingsMenu").open = false;
      $("settingsBtn").focus();
    }
    if (!$("helpModal").hidden) closeHelpModal();
    if (!$("rankGalleryModal").hidden) closeRankGalleryModal();
    if (!$("promoModal").hidden) closePromotion();
    if (!$("resetModal").hidden) closeResetModal();
    if (!$("rankSheet").hidden) closeRankSheet();
    if (!$("autoTickModal").hidden) closeAutoTickModal();
  });

  // Day selector
  document.body.addEventListener("click", e => {
    if (!(e.target instanceof Element)) return;
    const button = e.target.closest(".day-btn");
    if (!button) return;
    const day = Number(button.dataset.day);
    if (!Number.isInteger(day) || day < 0 || day >= DAYS.length) return;

    const isEdit = !!button.closest("#editModal");
    const selectedDays = isEdit ? store.editDays : store.newDays;
    if (selectedDays.includes(day) && selectedDays.length === 1) {
      toast("Phải chọn ít nhất 1 ngày hoạt động");
      return;
    }

    const updatedDays = selectedDays.includes(day)
      ? selectedDays.filter(value => value !== day)
      : [...selectedDays, day].sort((a, b) => a - b);
    if (isEdit) {
      store.editDays = updatedDays;
      renderDaySelector("editDaysSelector", store.editDays);
    } else {
      store.newDays = updatedDays;
      renderDaySelector("addDaysSelector", store.newDays);
    }
  });

  // Schedule & Time slots for add/edit
  ["add", "edit"].forEach(p => {
    $(p + "Time").addEventListener("change", () => {
      const v = $(p + "Time").value;
      if (v) {
        const sl = slotOfTime(v);
        if (p === "add") store.newSlot = sl; else store.editSlot = sl;
        renderSlot(p, sl);
      }
      renderModalAutoTick(p);
    });
    $(p + "AutoTickBtn").addEventListener("click", () => {
      const next = !(p === "add" ? store.newAutoTick : store.editAutoTick);
      if (p === "add") store.newAutoTick = next; else store.editAutoTick = next;
      if (next && !$(p + "Time").value) {
        $(p + "Time").value = "21:00";
        const sl = slotOfTime("21:00");
        if (p === "add") store.newSlot = sl; else store.editSlot = sl;
        renderSlot(p, sl);
      }
      renderModalAutoTick(p);
    });
    $(p + "AutoTickRanks").addEventListener("click", e => {
      const b = e.target.closest("[data-atrank]");
      if (!b) return;
      const r = Number(b.dataset.atrank);
      if (p === "add") store.newAutoTickRank = r; else store.editAutoTickRank = r;
      renderModalAutoTick(p);
    });
    $(p + "Modal").addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.timeclear !== undefined) {
        $(p + "Time").value = "";
        renderModalAutoTick(p);
      } else if (b.dataset.sl !== undefined) {
        if (p === "add") store.newSlot = b.dataset.sl; else store.editSlot = b.dataset.sl;
        renderSlot(p, b.dataset.sl);
      } else if (b.dataset.sm) {
        if (p === "add") store.newMode = b.dataset.sm; else store.editMode = b.dataset.sm;
        renderSched(p, p === "add" ? store.newMode : store.editMode, p === "add" ? store.newWeekly : store.editWeekly, p === "add" ? store.newStreakMode : store.editStreakMode);
      } else if (b.dataset.fm) {
        if (p === "add") store.newStreakMode = b.dataset.fm === "week" ? "week" : "day";
        else store.editStreakMode = b.dataset.fm === "week" ? "week" : "day";
        renderFlameMode(p, p === "add" ? store.newMode : store.editMode, p === "add" ? store.newStreakMode : store.editStreakMode);
      } else if (b.dataset.wn) {
        if (p === "add") store.newWeekly = Number(b.dataset.wn); else store.editWeekly = Number(b.dataset.wn);
        renderSched(p, p === "add" ? store.newMode : store.editMode, p === "add" ? store.newWeekly : store.editWeekly, p === "add" ? store.newStreakMode : store.editStreakMode);
      }
    });
  });

  // Auto-Tick Timer Modal
  $("closeAutoTick").onclick = closeAutoTickModal;
  $("autoTickModal").addEventListener("click", e => {
    if (e.target === $("autoTickModal")) { closeAutoTickModal(); return; }
    const b = e.target.closest("button");
    if (!b) return;
    const h = store.habits.find(x => x.id === store.autoTickHabitId);
    if (!h) return;

    if (b.dataset.atmin) {
      $("atMinInput").value = b.dataset.atmin;
      $("atSecInput").value = "0";
      $("atPresets").querySelectorAll("[data-atmin]").forEach(c => c.classList.toggle("on", c === b));
    } else if (b.closest("#atCountdownRanks") && b.dataset.atrank) {
      store.autoTickCountdownRank = Number(b.dataset.atrank);
      renderAutoTickModalControls(h);
    } else if (b.closest("#atDailyRanks") && b.dataset.atrank) {
      store.autoTickDailyRank = Number(b.dataset.atrank);
      renderAutoTickModalControls(h);
    } else if (b.id === "atDailyToggle") {
      store.autoTickDailyOn = !store.autoTickDailyOn;
      if (store.autoTickDailyOn && !$("atDailyTime").value) {
        $("atDailyTime").value = "21:00";
        $("atDailyTime").focus();
      }
      renderAutoTickModalControls(h);
    } else if (b.id === "atDailyClearTime") {
      $("atDailyTime").value = "";
      store.autoTickDailyOn = false;
      renderAutoTickModalControls(h);
    } else if (b.id === "atLivePause") {
      const cur = store.timers?.[h.id];
      if (!cur) return;
      const nowMs = Date.now();
      store.timers[h.id] = cur.paused
        ? { ...cur, paused: false, endAt: nowMs + cur.leftMs }
        : { ...cur, paused: true, leftMs: Math.max(1000, cur.endAt - nowMs), endAt: 0 };
      saveTimers();
      render();
      refreshAutoTickModalLive(nowMs);
    } else if (b.id === "atLiveCancel") {
      clearHabitTimer(h.id);
      render();
      refreshAutoTickModalLive();
      toast("Đã hủy hẹn giờ đếm ngược");
    } else if (b.id === "atStartBtn") {
      const mins = Math.max(0, Math.min(240, parseInt($("atMinInput").value || "0", 10) || 0));
      const secs = Math.max(0, Math.min(59, parseInt($("atSecInput").value || "0", 10) || 0));
      const totalMs = (mins * 60 + secs) * 1000;
      if (totalMs <= 0) return toast("Vui lòng đặt thời gian lớn hơn 0 giây");
      if (isDone(h, tk)) return toast("Thói quen hôm nay đã hoàn thành rồi");
      const nowMs = Date.now();
      store.timers[h.id] = {
        totalMs,
        endAt: nowMs + totalMs,
        leftMs: totalMs,
        paused: false,
        rank: h.type === "ranked" ? store.autoTickCountdownRank : 1,
        dateKey: tk
      };
      saveTimers();
      closeAutoTickModal();
      render();
      toast(`⏱ Bắt đầu đếm ngược ${formatTimerMs(totalMs)} · tự động tick "${h.name}"`, undefined, undefined, 4000);
    } else if (b.id === "atSaveDailyBtn") {
      const timeVal = $("atDailyTime").value || "";
      if (store.autoTickDailyOn && !isValidTimeStr(timeVal)) {
        toast("Vui lòng chọn giờ cụ thể để bật tự động tick");
        return $("atDailyTime").focus();
      }
      const prevTime = h.time || "";
      const prevAuto = !!h.autoTick;
      h.time = timeVal;
      if (timeVal && !h.slot) h.slot = slotOfTime(timeVal);
      h.autoTick = !!store.autoTickDailyOn;
      h.autoTickRank = h.type === "ranked" ? store.autoTickDailyRank : null;
      if (h.autoTick && (!prevAuto || prevTime !== timeVal)) {
        h.autoTickArmedAt = Date.now();
        h.autoTickDoneKey = "";
      } else if (!h.autoTick) {
        h.autoTickArmedAt = null;
      }
      save();
      render();
      scheduleReminders();
      checkAutoTicks();
      closeAutoTickModal();
      toast(h.autoTick ? `⏰ Đã hẹn tự động tick "${h.name}" lúc ${h.time}` : `Đã tắt tự động tick theo giờ cho "${h.name}"`);
    }
  });
  $("atDailyTime").addEventListener("change", () => {
    const h = store.habits.find(x => x.id === store.autoTickHabitId);
    if (h) renderAutoTickModalControls(h);
  });
  ["atMinInput", "atSecInput"].forEach(id => {
    $(id).addEventListener("input", () => {
      const m = $("atMinInput").value;
      const s = Number($("atSecInput").value || 0);
      $("atPresets").querySelectorAll("[data-atmin]").forEach(c => c.classList.toggle("on", s === 0 && c.dataset.atmin === String(m)));
    });
  });

  // Add modal
  $("addbtn").onclick = openAddModal;
  $("closeAdd").onclick = closeAddModal;
  $("addModal").addEventListener("click", e => {
    if (e.target === $("addModal")) { closeAddModal(); return; }
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.t) {
      store.nt = b.dataset.t;
      $("types").querySelectorAll(".opt").forEach(c => c.classList.toggle("on", c === b));
      $("addCritWrap").hidden = store.nt !== "ranked";
      $("addDiffWrap").hidden = store.nt === "ranked";
      renderModalAutoTick("add");
    } else if (b.id === "save") {
      addHabit();
    }
  });
  $("nm").addEventListener("keydown", e => { if (e.key === "Enter") addHabit(); });

  // Edit modal
  $("closeEdit").onclick = () => { $("editModal").hidden = true; updateModalScrollLock(); };
  $("editModal").addEventListener("click", e => {
    if (e.target === $("editModal")) { $("editModal").hidden = true; updateModalScrollLock(); }
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.t) {
      store.editType = b.dataset.t;
      $("editTypes").querySelectorAll(".opt").forEach(c => c.classList.toggle("on", c === b));
      $("editCritWrap").hidden = store.editType !== "ranked";
      $("editDiffWrap").hidden = store.editType === "ranked";
      renderModalAutoTick("edit");
    }
  });
  $("saveEdit").onclick = () => {
    const h = store.habits.find(x => x.id === store.editingId);
    if (!h) return;
    const v = $("editNm").value.trim();
    if (!v) return $("editNm").focus();
    const startDate = $("editStartDate").value;
    if (!startDate) {
      toast("Vui lòng chọn ngày bắt đầu");
      return $("editStartDate").focus();
    }
    if (startDate > tk) {
      toast("Ngày bắt đầu không thể ở tương lai");
      return $("editStartDate").focus();
    }
    const timeVal = $("editTime").value || "";
    if (store.editAutoTick && !isValidTimeStr(timeVal)) {
      toast("Vui lòng chọn giờ cụ thể để bật tự động tick");
      return $("editTime").focus();
    }
    const prevTime = h.time || "";
    const prevAuto = !!h.autoTick;
    h.name = v;
    h.icon = $("editIconInput").value.trim() || "✨";
    h.days = store.editMode === "weekly" || store.editDays.length === ALL_DAYS.length ? [] : [...store.editDays];
    h.weekly = store.editMode === "weekly" ? store.editWeekly : 0;
    h.streakMode = store.editMode === "weekly" ? "week" : (store.editStreakMode === "week" ? "week" : "day");
    h.slot = store.editSlot;
    h.time = timeVal;
    h.autoTick = !!store.editAutoTick;
    h.autoTickRank = store.editType === "ranked" ? store.editAutoTickRank : null;
    if (h.autoTick && (!prevAuto || prevTime !== timeVal)) {
      h.autoTickArmedAt = Date.now();
      h.autoTickDoneKey = "";
    } else if (!h.autoTick) {
      h.autoTickArmedAt = null;
    }
    h.type = store.editType;
    h.difficulty = store.editType === "simple" ? store.editDiff : 1;
    h.importance = store.editType === "simple" ? store.editImp : 2;
    h.note = ($("editNote")?.value || "").trim();
    h.startDate = startDate;
    h.criteria = Array.from($("editCritGrid").querySelectorAll("input")).map(inp => inp.value.trim());
    if (store.editType === "ranked") {
      Object.values(h.logs).forEach(l => { if (!l.frozen && !l.skipped && !l.rank) l.rank = 1; });
    }
    $("editModal").hidden = true;
    updateModalScrollLock();
    render();
    scheduleReminders();
    checkAutoTicks();
    scheduleCloudSave();
    toast("Đã lưu thay đổi");
  };

  // Notifications (Web/PWA, Desktop Electron, Android AlarmManager)
  window.__focusAndroidNotifPerm = granted => {
    if (granted && localStorage.getItem(NOTIF_KEY) === "1") {
      updateNotifBtn();
      render();
      syncReminders().catch(() => {});
      sendTestHabitNotification().catch(() => {});
    } else if (!granted) {
      updateNotifBtn();
      render();
      toast("Chưa được cấp quyền thông báo trên điện thoại.", undefined, undefined, 5000);
    }
  };
  $("notifBtn").onclick = async () => {
    $("settingsMenu").open = false;
    if (!notifSupported()) return toast("Thiết bị này chưa hỗ trợ thông báo.");
    if (notifOn()) {
      localStorage.setItem(NOTIF_KEY, "0");
      await clearReminders();
      updateNotifBtn();
      render();
      return toast("Đã tắt thông báo nhắc thói quen");
    }
    await enableHabitNotifications();
  };
  updateNotifBtn();
  if (notifOn()) scheduleReminders();

  // PWA Install
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); store.deferredInstall = e; });
  window.addEventListener("appinstalled", () => { store.deferredInstall = null; toast("Đã cài đặt ứng dụng 🎉"); });
  $("installBtn").onclick = async () => {
    $("settingsMenu").open = false;
    if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) return toast("Ứng dụng đã được cài đặt rồi");
    if (store.deferredInstall) {
      store.deferredInstall.prompt();
      await store.deferredInstall.userChoice.catch(() => {});
      store.deferredInstall = null;
      return;
    }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    toast(ios ? "Safari: bấm nút Chia sẻ rồi chọn “Thêm vào Màn hình chính”" : "Chrome: bấm ⋮ rồi chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”", undefined, undefined, 7000);
  };

  if (!store.timerLoopId) {
    store.timerLoopId = setInterval(() => {
      const nowMs = Date.now();
      const hasRunning = Object.values(store.timers || {}).some(t => t && !t.paused);
      const modalOpen = !$("autoTickModal")?.hidden;
      if (hasRunning || modalOpen) {
        refreshTimerBars(nowMs);
        refreshAutoTickModalLive(nowMs);
      }
      if (nowMs % 15000 < 1000) {
        document.querySelectorAll("[data-rescue-clock]").forEach(el => {
          const tgt = Number(el.dataset.targetMs || 0);
          if (tgt > 0) el.textContent = `Còn ${formatCountdownVi(Math.max(0, tgt - nowMs))}`;
        });
      }
      checkAutoTicks(nowMs);
    }, 1000);
  }
}
