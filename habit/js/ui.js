import {
  RANKS, MAX_FREEZES_PER_WEEK, FLAME_AT, FLAME_NAMES, WEEK_FLAME_AT, WEEK_FLAME_NAMES, FLAME_BONUS,
  DIFF_NAMES, DIFF_XP, IMP_NAMES, IMP_XP, RANK_XP, MILITARY_TITLES, LEVELS, TIER_STYLES,
  EMBLEM_NAMES, TK, $, bonusTxt, titleIndexOf, getLevelAt, reduceMotion,
  store, requestRender
} from "./core.js";
import { FROST, sh, flameSvg, weeklyFlameSvg, tierCrestSvg, galleryPreview } from "./svg.js";
import { calcCareer } from "./logic.js";

let tt;

export function toast(m, actionLabel, onAction, duration = 2500) {
  const t = $("toast");
  t.replaceChildren(document.createTextNode(m));
  t.classList.remove("has-action");
  if (actionLabel && onAction) {
    const action = document.createElement("button");
    action.className = "toast-action";
    action.textContent = actionLabel;
    action.onclick = () => {
      clearTimeout(tt);
      t.classList.remove("on", "has-action");
      onAction();
    };
    t.append(action);
    t.classList.add("has-action");
  }
  t.classList.add("on");
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove("on", "has-action"), duration);
}

export function burst(r, col) {
  if (reduceMotion() || !r) return;
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  for (let i = 0; i < 12; i++) {
    const p = document.createElement("i");
    const a = (i / 12) * Math.PI * 2;
    const d = 36 + Math.random() * 30;
    p.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;width:6.5px;height:6.5px;border-radius:50%;background:${i % 3 ? col : "#FFD23F"};pointer-events:none;z-index:40`;
    document.body.appendChild(p);
    p.animate([
      { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
      { transform: `translate(${Math.cos(a) * d - 3}px,${Math.sin(a) * d - 3}px) scale(0)`, opacity: 0 }
    ], { duration: 600, easing: "ease-out" }).onfinish = () => p.remove();
  }
}

export function uiConfirm(message, opts = {}) {
  return new Promise(resolve => {
    const bg = $("dlgModal");
    const ok = $("dlgOk");
    const cancel = $("dlgCancel");
    $("dlgIcon").textContent = opts.icon || "❔";
    $("dlgTitle").textContent = opts.title || "Xác nhận";
    $("dlgMsg").textContent = message;
    ok.textContent = opts.okText || "Đồng ý";
    cancel.textContent = opts.cancelText || "Hủy";
    ok.classList.toggle("danger", !!opts.danger);
    bg.hidden = false;
    const prevFocus = document.activeElement;
    function done(value) {
      bg.hidden = true;
      ok.onclick = cancel.onclick = bg.onclick = null;
      document.removeEventListener("keydown", onKey, true);
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      resolve(value);
    }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(false); }
    }
    document.addEventListener("keydown", onKey, true);
    ok.onclick = () => done(true);
    cancel.onclick = () => done(false);
    bg.onclick = e => { if (e.target === bg) done(false); };
    requestAnimationFrame(() => cancel.focus());
  });
}

let curTheme = typeof localStorage !== "undefined" ? (localStorage.getItem(TK) || "auto") : "auto";

const hbRoots = () => [$("hbApp"), $("hbModals")].filter(Boolean);

export function applyTheme(t) {
  const roots = hbRoots();
  if (t === "light" || t === "dark") {
    roots.forEach(r => r.setAttribute("data-hb-theme", t));
    $("themeIcon").textContent = t === "dark" ? "☀️" : "🌙";
  } else {
    roots.forEach(r => r.removeAttribute("data-hb-theme"));
    $("themeIcon").textContent = "🌓";
  }
}

export function initTheme() {
  applyTheme(curTheme);
  $("themeBtn").onclick = () => {
    curTheme = curTheme === "auto" ? "dark" : curTheme === "dark" ? "light" : "auto";
    localStorage.setItem(TK, curTheme);
    applyTheme(curTheme);
    toast(curTheme === "dark" ? "Giao diện Tối" : curTheme === "light" ? "Giao diện Sáng" : "Theo giao diện hệ thống");
  };
}

export function updateModalScrollLock() {
  const anyOpen = !$("editModal").hidden || !$("addModal").hidden || !$("promoModal").hidden ||
    !$("helpModal").hidden || !$("rankGalleryModal").hidden || !$("resetModal").hidden || !$("rankSheet").hidden ||
    !$("autoTickModal")?.hidden;
  document.body.classList.toggle("hb-modal-open", anyOpen);
}

export function applyTitleTheme(info, rusted) {
  const idx = String(titleIndexOf(info));
  const form = String(info.tier);
  const sub = String(info.sub || 1);
  hbRoots().forEach(root => {
    if (root.dataset.title !== idx) root.dataset.title = idx;
    if (root.dataset.form !== form) root.dataset.form = form;
    if (root.dataset.sub !== sub) root.dataset.sub = sub;
    if (rusted) root.dataset.rusted = "1";
    else delete root.dataset.rusted;
  });
}

export function renderRankGallery() {
  const container = $("rankGalleryList");
  if (!container) return;

  container.innerHTML = MILITARY_TITLES.map((titleData, titleIdx) => {
    const tier = titleIdx < 3 ? 0 : titleIdx < 5 ? 1 : titleIdx < 8 ? 2 :
      titleIdx < 12 ? 3 : titleIdx < 14 ? 4 : titleIdx < 16 ? 5 : 6;
    const tierStyle = TIER_STYLES[tier];
    const itemsHtml = titleData.xps.map((xp, subIdx) => `
      <div class="gallery-item">
        <div class="gallery-crest">${tierCrestSvg(tier, titleIdx, subIdx + 1)}</div>
        <div class="gallery-title">Bậc ${subIdx + 1}/3</div>
        <div class="gallery-xp">${xp.toLocaleString("vi-VN")} XP</div>
      </div>
    `).join("");

    return `
      <div class="gallery-group" data-title="${titleIdx}" data-form="${tier}">
        <h3>${titleData.name} <span class="gal-chip">${tierStyle.group}</span></h3>
        ${galleryPreview(tier)}
        <div class="gallery-row">${itemsHtml}</div>
      </div>
    `;
  }).join("");
}

export function renderHelpPoints() {
  const chip = (n, v, icon = "") => `<span class="pt">${icon}<em>${n}</em><b>+${v}</b></span>`;
  const rk = RANKS.map((r, i) => chip(r, RANK_XP[i], sh(i + 1))).join("");
  const df = DIFF_NAMES.map((n, i) => chip(`Độ khó: ${n}`, DIFF_XP[i], `<span class="pt-dots">${"●".repeat(i + 1)}</span>`)).join("");
  const im = IMP_NAMES.map((n, i) => chip(`Quan trọng: ${n}`, IMP_XP[i], `<span class="pt-dots">${"◆".repeat(i + 1)}</span>`)).join("");
  const fl = FLAME_AT.map((n, i) => `
    <div class="help-flame ft${i + 1}">
      <span class="fl lit hot ft${i + 1}"><span>${flameSvg(i + 1)}</span></span>
      <span class="hf-name">${FLAME_NAMES[i + 1]}<small>từ ${n} ngày</small></span>
      <b class="hf-bonus${FLAME_BONUS[i + 1] ? "" : " none"}">${bonusTxt(i + 1)}</b>
    </div>`).join("");
  const wfl = WEEK_FLAME_AT.map((n, i) => `
    <div class="help-flame is-wk ft${i + 1}">
      <span class="fl fl-wk lit hot ft${i + 1}"><span>${weeklyFlameSvg(i + 1)}</span></span>
      <span class="hf-name">${WEEK_FLAME_NAMES[i + 1]}<small>từ ${n} tuần</small></span>
      <b class="hf-bonus${FLAME_BONUS[i + 1] ? "" : " none"}">${bonusTxt(i + 1)}</b>
    </div>`).join("");
  $("helpPoints").innerHTML = `
    <div class="help-box" style="margin-bottom:10px">
      <b>🎯 Điểm Quân công mỗi lần tích</b>
      <div class="pt-group"><h4>Thói quen phân cấp</h4><div class="pts">${rk}</div></div>
      <div class="pt-group"><h4>Thói quen thường = Độ khó + Mức độ quan trọng</h4><div class="pts">${df}</div><div class="pts" style="margin-top:4px">${im}</div></div>
      <p>Tổng 2 mức tự quy ra điểm và đóng <b>con dấu kèm huy hiệu</b> theo mốc rank: <b>Vàng ≥20</b>, <b>Kim Cương ≥30</b>, <b>Cao Thủ ≥45</b>, <b>Thách Đấu ≥60</b> (dưới 20 điểm không đóng dấu). Xong 100% thói quen trong ngày: <b>+15</b>. Điểm còn nhân hệ số theo Điểm kỷ luật.</p>
    </div>
    <div class="help-box" style="margin-bottom:10px">
      <b>🔥 Lửa ngày &amp; 💠 Lửa tuần (thưởng Quân công)</b>
      <p>Thói quen <b>theo ngày</b> tính chuỗi theo số ngày liên tiếp; thói quen <b>theo tuần</b> có ngọn lửa riêng màu ngọc–vương miện tính theo <b>số tuần</b> liên tiếp đạt chỉ tiêu.</p>
      <div class="pt-group"><h4>Lửa ngày (theo thứ / hằng ngày)</h4><div class="help-flames">${fl}</div></div>
      <div class="pt-group"><h4>Lửa tuần (số lần mỗi tuần)</h4><div class="help-flames">${wfl}</div></div>
    </div>
    <div class="help-box" style="margin-bottom:10px">
      <b>🔎 Ký hiệu thường gặp</b>
      <div class="lib-row" style="margin-top:10px">
        <div class="lib-item"><span class="fl lit ft2"><span>${flameSvg(2)}</span>5</span><small>Lửa ngày<br>(đang chờ)</small></div>
        <div class="lib-item"><span class="fl fl-wk lit hot ft2"><span>${weeklyFlameSvg(2)}</span>2<span class="fl-u">tuần</span></span><small>Lửa tuần<br>(đạt chỉ tiêu)</small></div>
        <div class="lib-item"><span class="fl frz"><span>${FROST}</span>0</span><small>Đang nghỉ</small></div>
      </div>
      <div class="lib-row" style="margin-top:12px">
        <div class="lib-item"><span class="lib-cell on">✓</span><small>Đã tích</small></div>
        <div class="lib-item"><span class="lib-cell frz">${FROST}</span><small>Ngày nghỉ<br>(đóng băng)</small></div>
        <div class="lib-item"><span class="lib-cell skip">↷</span><small>Bỏ qua<br>(linh hoạt)</small></div>
        <div class="lib-item"><span class="lib-cell"></span><small>Chưa tích</small></div>
      </div>
    </div>
    <div class="help-box" style="margin-bottom:10px">
      <b>★ Sao bậc &amp; ❄️ Nghỉ / Bỏ qua</b>
      <p>Số sao ở giữa thẻ quân hàm là <b>Bậc</b> trong danh hiệu hiện tại. Ô có bông tuyết là ngày nghỉ (tối đa ${MAX_FREEZES_PER_WEEK} ngày/tuần, không nghỉ 2 buổi liên tiếp). Với thói quen tuần: chọn <b>❄️ Nghỉ</b> giảm 1 buổi tuần đó (nếu mục tiêu ≥2) hoặc bảo lưu chuỗi tuần (nếu 1 lần/tuần); chọn <b>Bỏ qua</b> để tạm gác hôm nay.</p>
    </div>`;
}

export function setupPreview() {
  const bar = $("previewBar");
  const chips = $("pvChips");
  if (!bar || !chips) return;

  chips.innerHTML = MILITARY_TITLES.map((t, i) =>
    `<button type="button" class="pv-chip" data-title="${i}" data-pvtitle="${i}" aria-label="${t.name}">${i + 1}</button>`).join("");

  const maxLv = LEVELS.length - 1;
  function sync() {
    const active = store.previewLv !== null;
    bar.hidden = !active;
    document.body.classList.toggle("hb-previewing", active);
    if (!active) return;
    const idx = Math.floor(store.previewLv / 3);
    const info = getLevelAt(store.previewLv);
    $("pvName").textContent = `${idx + 1}. ${MILITARY_TITLES[idx].name}`;
    $("pvInfo").textContent = `Cấp ${store.previewLv + 1} · ${info.group}${EMBLEM_NAMES[info.tier] ? " · " + EMBLEM_NAMES[info.tier] : ""}`;
    chips.querySelectorAll(".pv-chip").forEach(c => c.classList.toggle("on", Number(c.dataset.pvtitle) === idx));
    const cur = chips.querySelector(".pv-chip.on");
    if (cur) chips.scrollLeft = cur.offsetLeft - (chips.clientWidth - cur.offsetWidth) / 2;
    bar.querySelectorAll("[data-pvsub]").forEach(b => b.classList.toggle("on", Number(b.dataset.pvsub) === (store.previewLv % 3) + 1));
  }
  function setPreview(lv) {
    store.previewLv = Math.max(0, Math.min(maxLv, lv));
    sync();
    requestRender();
  }

  $("previewBtn").onclick = () => {
    $("settingsMenu").open = false;
    setPreview(calcCareer().info.lv - 1);
  };
  bar.addEventListener("click", e => {
    const chip = e.target.closest("[data-pvtitle]");
    if (chip) return setPreview(Number(chip.dataset.pvtitle) * 3 + (store.previewLv % 3));
    const sub = e.target.closest("[data-pvsub]");
    if (sub) return setPreview(Math.floor(store.previewLv / 3) * 3 + Number(sub.dataset.pvsub) - 1);
    const step = e.target.closest("[data-pvstep]");
    if (step) return setPreview(store.previewLv + Number(step.dataset.pvstep) * 3);
    if (e.target.closest("[data-pvexit]")) {
      store.previewLv = null;
      sync();
      requestRender();
    }
  });
}

export function renderFlip() {
  const first = new Map();
  document.querySelectorAll("#list .habit-card").forEach(c => first.set(c.dataset.habitId, c.getBoundingClientRect().top));
  requestRender();
  if (reduceMotion()) return;
  document.querySelectorAll("#list .habit-card").forEach(c => {
    const before = first.get(c.dataset.habitId);
    if (before == null) return;
    const dy = before - c.getBoundingClientRect().top;
    if (!dy) return;
    c.style.transition = "none";
    c.style.transform = `translateY(${dy}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      c.style.transition = "transform .5s cubic-bezier(.22,1,.36,1)";
      c.style.transform = "";
      setTimeout(() => { c.style.transition = ""; }, 560);
    }));
  });
}

export function holdThenSettle(id) {
  store.holdIds.add(id);
  clearTimeout(store.holdTimer);
  store.holdTimer = setTimeout(() => { store.holdIds.clear(); renderFlip(); }, 1000);
}

export function showPromotion(info, promoted, xp) {
  $("promoTag").textContent = promoted ? "PHONG CHỨC" : "THĂNG CẤP";
  applyTitleTheme(info, false);
  $("promoModal").style.setProperty("--tier-c", "var(--tc)");
  $("promoEmblem").innerHTML = tierCrestSvg(info.tier, Math.min(16, Math.floor((info.lv - 1) / 3)), info.sub);
  $("promoTitle").textContent = info.full;
  $("promoSub").textContent = `Cấp ${info.lv} · ${xp.toLocaleString("vi-VN")} / ${info.nextXp.toLocaleString("vi-VN")} Quân công`;
  $("promoModal").hidden = false;
  updateModalScrollLock();
  window.FocusSound?.play?.("habitRankUp");
  if (navigator.vibrate) navigator.vibrate([120, 50, 180]);
  requestAnimationFrame(() => $("closePromo").focus());
}

export function closePromotion() {
  $("promoModal").hidden = true;
  updateModalScrollLock();
}

export function initUi() {
  initTheme();
  renderHelpPoints();
  setupPreview();
  $("closePromo").onclick = closePromotion;
  $("promoModal").addEventListener("click", e => {
    if (e.target === $("promoModal")) closePromotion();
  });
}
