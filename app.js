    const RANKS = ["Đồng", "Bạc", "Vàng", "Kim Cương", "Cao Thủ", "Thách Đấu"];
    const DAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
    const MAX_FREEZES_PER_WEEK = 2;
    const ALL_DAYS = DAYS.map((_, i) => i);
    const $ = id => document.getElementById(id);
    const pad = n => String(n).padStart(2, "0");
    const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
    const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    })[char]);

    function isScheduled(h, dateObj) {
      if (!Array.isArray(h.days) || h.days.length === 0) return true;
      const days = h.days.filter(day => Number.isInteger(day) && day >= 0 && day < DAYS.length);
      if (!days.length) return true;
      return days.includes((dateObj.getDay() + 6) % 7);
    }

    // ---- Thói quen theo số lần mỗi tuần (không cố định thứ) ----
    const isWeekly = h => Number.isInteger(h.weekly) && h.weekly >= 1 && h.weekly <= 6;
    const mondayOf = d => add(d, -((d.getDay() + 6) % 7));
    function weekStats(h, d) {
      const mon = mondayOf(d);
      const startKey = habitStartKey(h);
      let count = 0, avail = 0;
      for (let i = 0; i < 7; i++) {
        const k = key(add(mon, i));
        if (isDone(h, k)) count++;
        if (k >= startKey && !globalRest[k]) avail++;
      }
      const target = Math.min(h.weekly || 0, avail);
      return { count, target, met: target > 0 && count >= target };
    }
    // Hôm nay còn "đến hạn" không? (thói quen tuần hết hạn khi đã đủ số lần)
    function isDue(h, d) {
      if (!isWeekly(h)) return isScheduled(h, d);
      if (key(d) < habitStartKey(h)) return false;
      if (isDone(h, key(d))) return true;
      const w = weekStats(h, d);
      return w.target > 0 && w.count < w.target;
    }

    const nowTime = new Date();
    const today = new Date(nowTime);
    today.setHours(0, 0, 0, 0);
    const tk = key(today);
    const yk = key(add(today, -1));
    const week = Array.from({ length: 7 }, (_, i) => add(today, i - (today.getDay() + 6) % 7));

    // ---- Huy hiệu 6 mức Quân công: Đồng → Bạc → Vàng → Kim Cương → Cao Thủ → Thách Đấu ----
    const RC = [
      ["#F5C48E", "#C87A32", "#5E2B08", "#FFE8CC", "#3B1803"], // 1. Đồng
      ["#FFFFFF", "#BCCAD8", "#52657A", "#FFFFFF", "#2B3847"], // 2. Bạc (không cánh)
      ["#FFF7B2", "#F7B801", "#8F5B00", "#FFFBE0", "#593700"], // 3. Vàng - 1 cặp cánh + Kiếm
      ["#E6FCFF", "#18D2F8", "#005E8A", "#FFFFFF", "#003554"], // 4. Kim Cương - Sư Tử Băng
      ["#FFD6DA", "#E6192E", "#6B000D", "#FFF0F2", "#3D0007"], // 5. Cao Thủ - Rồng Đỏ
      ["#FFF3B0", "#FF7B00", "#C9182B", "#FFFFFF", "#6A040F"]  // 6. Thần Thoại - Phượng Hoàng
    ];
    const SH = "M22 5L35.5 10V23.5C35.5 33 29.8 40 22 44.5C14.2 40 8.5 33 8.5 23.5V10Z";
    const SH_IN = "M22 8.2L32.4 12.2V23.5C32.4 31 27.8 36.8 22 40.5C16.2 36.8 11.6 31 11.6 23.5V12.2Z";
    const SH_R = "M22 5L35.5 10V23.5C35.5 33 29.8 40 22 44.5Z";

    function armorWings(i, dark) {
      // Đồng & Bạc: Không có cánh hai bên
      if (i <= 2) {
        return `<path d="M14 7L22 3L30 7L28 9.5H16Z" fill="url(#g${i})" stroke="${dark}" stroke-width="1.1"/>` +
               `<path d="M18.5 41.5L22 46.8L25.5 41.5Z" fill="url(#g${i})" stroke="${dark}" stroke-width="1.1"/>`;
      }
      // Vàng: 1 cặp cánh
      if (i === 3) {
        return `<path d="M8.5 13L1.5 9L4.5 20.5L8.5 22.5ZM35.5 13L42.5 9L39.5 20.5L35.5 22.5Z" fill="url(#g3)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
               `<path d="M13 7L16 1.5L22 4.5L28 1.5L31 7Z" fill="url(#g3)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
               `<path d="M17.5 41L22 47.5L26.5 41Z" fill="url(#g3)" stroke="${dark}" stroke-width="1.1"/>`;
      }
      // Kim Cương: 2 cặp cánh
      if (i === 4) {
        return `<path d="M8.5 11L1 6.5L3.2 16.5L8.5 18.5ZM8.5 19.5L2 18.5L5.2 27L8.5 27ZM35.5 11L43 6.5L40.8 16.5L35.5 18.5ZM35.5 19.5L42 18.5L38.8 27L35.5 27Z" fill="url(#g4)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
               `<path d="M12 7.5L15 1.5L19 4.8L22 0.8L25 4.8L29 1.5L32 7.5Z" fill="url(#g4)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
               `<path d="M17.5 41L22 47.8L26.5 41Z" fill="url(#g4)" stroke="${dark}" stroke-width="1.1"/>`;
      }
      // Cao Thủ: 3 cặp cánh
      return `<path d="M9 9.5L0.5 2.5L2.5 14L8.5 16ZM8.5 16L0.5 15L3.5 23L8.5 24ZM8.5 24L2 25L5.5 33L9.5 32ZM35 9.5L43.5 2.5L41.5 14L35.5 16ZM35.5 16L43.5 15L40.5 23L35.5 24ZM35.5 24L42 25L38.5 33L34.5 32Z" fill="url(#g5)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
             `<path d="M11 8L13.5 1L18 5.2L22 0.5L26 5.2L30.5 1L33 8Z" fill="url(#g5)" stroke="#FF8A96" stroke-width="1" stroke-linejoin="round"/>` +
             `<path d="M17 40.5L22 48L27 40.5L22 43Z" fill="url(#g5)" stroke="#FF8A96" stroke-width="1" stroke-linejoin="round"/>`;
    }

    function emblem(i, dark, mid) {
      // Đồng & Bạc: Vạch giáp
      if (i <= 2) {
        let s = "";
        for (let k = 0; k < i; k++) {
          const y = 24.5 + i * 3.2 - k * 6.5;
          const p = `M15 ${y}L22 ${y - 6.5}L29 ${y}`;
          s += `<path d="${p}" transform="translate(0 1.2)" fill="none" stroke="${dark}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>`;
          s += `<path d="${p}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
        }
        return s;
      }
      // Vàng: Thanh Kiếm
      if (i === 3) {
        const blade = "M22 11.2L24.6 15.2V27.2H19.4V15.2Z";
        const guard = "M14.2 26L19.4 27.2H24.6L29.8 26L28.2 29.2H15.8Z";
        const hilt = "M20.6 29.2H23.4V33L22 35.6L20.6 33Z";
        return `<path d="${blade} ${guard} ${hilt}" transform="translate(0 1.3)" fill="${dark}" opacity=".55"/>` +
               `<path d="${blade}" fill="#fff"/>` +
               `<path d="M22 11.2L24.6 15.2V27.2H22Z" fill="rgba(0,0,0,.16)"/>` +
               `<path d="${guard}" fill="#fff"/>` +
               `<path d="${hilt}" fill="#fff"/>` +
               `<line x1="22" y1="14" x2="22" y2="26.5" stroke="${mid}" stroke-width=".9"/>`;
      }
      // Kim Cương: Đầu Sư Tử Băng hình học
      if (i === 4) {
        const lion = "M15 15.5L17.5 12.5L22 14.5L26.5 12.5L29 15.5L30.5 21.5L27 28.5L22 33L17 28.5L13.5 21.5Z";
        return `<path d="${lion}" transform="translate(0 1.3)" fill="${dark}" opacity=".55"/>` +
               `<path d="${lion}" fill="#fff"/>` +
               `<path d="M17 20L20.5 21.5L17.8 22.6ZM27 20L23.5 21.5L26.2 22.6Z" fill="${dark}"/>` +
               `<path d="M20.2 25.2L22 23.8L23.8 25.2L22 27.6Z" fill="${mid}"/>`;
      }
      // Cao Thủ: Đầu Rồng Thần mắt vàng rực
      const dragon = "M14.5 11.5L18.5 16.5L22 14.5L25.5 16.5L29.5 11.5L28 18.5L30.8 21.5L27.5 25.8L25.5 33L22 30.2L18.5 33L16.5 25.8L13.2 21.5L16 18.5Z";
      return `<path d="${dragon}" transform="translate(0 1.3)" fill="${dark}" opacity=".65"/>` +
             `<path d="${dragon}" fill="#fff"/>` +
             `<polygon points="17.2,20.2 20.8,22.2 17.8,23.2" fill="#FF8A96"/>` +
             `<polygon points="26.8,20.2 23.2,22.2 26.2,23.2" fill="#FF8A96"/>` +
             `<path d="M19.5 26.5L22 24.5L24.5 26.5L22 28.2Z" fill="${mid}"/>`;
    }

    function phoenixSymbol(a, b, c, d, e) {
      // Rank 6: Chỉ có Phượng Hoàng Lửa sải cánh, không khung khiên
      const wings = "M22 13.5L18.5 17L10 9.5L1.5 6.5L5.5 15L1.5 16.5L7.5 22.5L4 25L12.5 28L17.5 25.5L18.5 33.5L13 40L18.5 38.5L22 46.5L25.5 38.5L31 40L25.5 33.5L26.5 25.5L31.5 28L40 25L36.5 22.5L42.5 16.5L38.5 15L42.5 6.5L34 9.5L25.5 17Z";
      const crest = "M22 2.5L24.5 8.5L23.2 13.5H20.8L19.5 8.5Z";
      const inner = "M22 16L16.5 19.5L9.5 14.5L13.5 21.5L18.5 22.5L22 37L25.5 22.5L30.5 21.5L34.5 14.5L27.5 19.5Z";
      return `<symbol id="s6" viewBox="0 0 44 48">` +
               `<path d="${crest}" fill="url(#g6)" stroke="${e}" stroke-width="1.1" stroke-linejoin="round"/>` +
               `<path d="${wings}" fill="url(#g6)" stroke="${e}" stroke-width="1.2" stroke-linejoin="round"/>` +
               `<path d="${inner}" fill="${d}" opacity=".92"/>` +
               `<polygon points="22,19 24.4,22.5 22,27.5 19.6,22.5" fill="${c}"/>` +
               `<polygon points="22,9.5 23.3,12.5 22,14.5 20.7,12.5" fill="#fff"/>` +
             `</symbol>`;
    }

    document.body.insertAdjacentHTML("afterbegin", `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${RC.map(([a, b, c, d, e], j) => {
      const i = j + 1;
      const grad = `<linearGradient id="g${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>` +
        `<radialGradient id="ig${i}" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>`;
      if (i === 6) return grad + phoenixSymbol(a, b, c, d, e);
      return grad + `<symbol id="s${i}" viewBox="0 0 44 48">` +
          `${armorWings(i, e)}` +
          `<path d="${SH}" fill="url(#g${i})"/>` +
          `<path d="${SH_R}" fill="rgba(0,0,0,.18)"/>` +
          `<path d="${SH}" fill="none" stroke="${i === 5 ? "#FF8A96" : e}" stroke-width="1.3"/>` +
          `<path d="${SH_IN}" fill="url(#ig${i})"/>` +
          `<path d="${SH_IN}" fill="none" stroke="${d}" stroke-width=".9" stroke-opacity=".85"/>` +
          `${emblem(i, e, b)}` +
        `</symbol>`;
    }).join("")}</defs></svg>`);

    const FROST = `<svg class="frost" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M12 2l-2.4 2.4M12 2l2.4 2.4M12 22l-2.4-2.4M12 22l2.4-2.4M3.3 7l.9 3.3M3.3 7l3.3-.9M20.7 17l-.9-3.3M20.7 17l-3.3.9M3.3 17l3.3.9M3.3 17l.9-3.3M20.7 7l-3.3-.9M20.7 7l-.9 3.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
    // Mốc lửa: 1 → 7 → 30 → 90 → 180 → 360 → 720 ngày (càng về sau càng gấp đôi)
    const FLAME_AT = [1, 7, 30, 90, 180, 360, 720];
    const flameTier = n => { let t = 0; FLAME_AT.forEach((v, i) => { if (n >= v) t = i + 1; }); return t; };
    const FLAME_NAMES = ["", "Đốm lửa", "Ngọn lửa", "Lửa hai cánh", "Lửa xanh", "Lửa tím", "Lửa băng", "Lửa vàng kim"];
    // Thưởng Quân công khi tick, theo mốc lửa của chính thói quen đó
    const FLAME_BONUS = [0, 0, 0.10, 0.20, 0.30, 0.40, 0.50, 0.60];
    const bonusTxt = t => FLAME_BONUS[t] ? `+${Math.round(FLAME_BONUS[t] * 100)}%` : "—";
    const FL_MAIN_O = "M12 1.5C13 5 17.8 7.3 17.8 13.6 17.8 18.6 15.2 22 12 22 8.8 22 6.2 18.6 6.2 13.6 6.2 10.9 7.5 9 8.6 7.6 9 9.6 9.9 10.6 10.9 11 10.5 7.4 11 4.2 12 1.5Z";
    const FL_MAIN_M = "M12 8.2C12.7 10.6 15.2 12 15.2 15.6 15.2 18.6 13.8 20.6 12 20.6 10.2 20.6 8.8 18.6 8.8 15.6 8.8 14.1 9.5 13 10.1 12.2 10.4 13.2 10.9 13.7 11.5 13.9 11.3 11.6 11.5 9.8 12 8.2Z";
    const FL_MAIN_I = "M12 13.2C12.5 14.6 13.8 15.4 13.8 17.2 13.8 18.7 13 19.8 12 19.8 11 19.8 10.2 18.7 10.2 17.2 10.2 16.3 10.7 15.6 11.2 15.1 11.4 15.7 11.7 16 12 16.1 11.9 14.9 11.9 14.1 12 13.2Z";
    // Ngọn lửa nhỏ ở hai bên: (tâm x, tỉ lệ, góc nghiêng)
    function sideFlame(cx, s, rot) {
      const tx = cx - 12 * s, ty = 21.4 - 22 * s;
      return `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(${rot} ${(12 * s).toFixed(2)} ${(22 * s).toFixed(2)}) scale(${s})"><path class="fo sd" d="${FL_MAIN_O}"/><path class="fm sd" d="${FL_MAIN_M}"/></g>`;
    }
    function flameSvg(tier = 2) {
      const t = Math.max(1, Math.min(7, tier || 1));
      if (t === 1) {
        return `<svg class="flame w1" viewBox="6 0 24 24" aria-hidden="true"><g transform="translate(8.4 3.4) scale(.82)"><path class="fo" d="${FL_MAIN_O}"/><path class="fi" d="${FL_MAIN_I}"/></g></svg>`;
      }
      const main = `<g transform="translate(6 0)"><path class="fo" d="${FL_MAIN_O}"/><path class="fm" d="${FL_MAIN_M}"/><path class="fi" d="${FL_MAIN_I}"/></g>`;
      if (t === 2) return `<svg class="flame w1" viewBox="6 0 24 24" aria-hidden="true">${main}</svg>`;
      let extra = "";
      const side = t === 3 ? 0.42 : t === 4 ? 0.52 : 0.58;
      extra += sideFlame(7, side, -16) + sideFlame(29, side, 16);
      if (t >= 5) extra += sideFlame(1.8, 0.3, -24) + sideFlame(34.2, 0.3, 24);
      if (t >= 6) extra += `<circle class="fx sd" cx="11.5" cy="3.2" r="1.1"/><circle class="fx sd" cx="24.5" cy="3.2" r="1.1"/>`;
      if (t >= 7) extra += `<circle class="fx sd" cx="18" cy="0.9" r="0.9"/>`;
      return `<svg class="flame w2" viewBox="0 0 36 24" aria-hidden="true">${extra}${main}</svg>`;
    }

    // Chuỗi của thói quen tại từng ngày đã tick (để tính thưởng lửa)
    function streakByDay(h) {
      const map = {};
      let cur = 0;
      const first = Object.keys(h.logs || {}).sort()[0];
      let startKey = habitStartKey(h);
      if (first && first < startKey) startKey = first;
      if (isWeekly(h)) {
        // Mỗi lần tích cộng 1 vào chuỗi; tuần thiếu chỉ tiêu thì về 0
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
          else if (isFrozen(h, k)) { /* giữ nguyên chuỗi */ }
          else if (k < tk) cur = 0;
        }
        d = add(d, 1);
      }
      return map;
    }

    const sh = r => `<svg class="sh${r >= 3 ? " g" + r : ""}" viewBox="0 0 44 48" aria-hidden="true"><use href="#s${r}"/></svg>`;
    const EMPTY = `<svg class="sh" viewBox="0 0 44 48" aria-hidden="true"><path d="${SH}" fill="none" stroke="var(--mut)" stroke-opacity=".55" stroke-width="2" stroke-dasharray="4 3"/></svg>`;

    // ---- Quản lý Dữ liệu & Trạng thái ----
    const SK = "atomic-rank-v5";
    const LEGACY_SK = "atomic-rank-v4";
    const TK = "atomic-rank-theme";
    let firebaseConfig = null;

    const seed = (o, r) => Object.fromEntries(o.map((x, i) => [key(add(today, x)), { rank: r ? r[i] : null }]));

    function defaultData() {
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

    let localDataExists = false;

    function isDateKey(value) {
      return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
    }

    function normalizeCareerResetHistory(history) {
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

    function loadState() {
      try {
        const currentRaw = localStorage.getItem(SK);
        const legacyRaw = currentRaw ? null : localStorage.getItem(LEGACY_SK);
        const raw = currentRaw || legacyRaw;
        if (!raw) return defaultData();
        const parsed = JSON.parse(raw);
        localDataExists = true;
        const loaded = Array.isArray(parsed) ? { habits: parsed, globalRest: {} } : {
          habits: Array.isArray(parsed.habits) ? parsed.habits : [],
          globalRest: parsed.globalRest || {}
        };
        loaded.careerStartKey = isDateKey(parsed?.careerStartKey) ? parsed.careerStartKey : null;
        loaded.careerResetHistory = normalizeCareerResetHistory(parsed?.careerResetHistory);
        if (legacyRaw) {
          migrateSixRankData(loaded.habits);
          needsStateMigration = true;
        }
        return loaded;
      } catch (e) {
        return defaultData();
      }
    }

    let needsStateMigration = false;

    function migrateSixRankData(habits) {
      habits.forEach(h => {
        if (Array.isArray(h.criteria) && h.criteria.length < 6) {
          h.criteria = [...h.criteria, ...Array(6 - h.criteria.length).fill("")];
        }
      });
    }

    let state = loadState();
    let H = state.habits;
    let globalRest = state.globalRest;
    let careerStartKey = state.careerStartKey;
    let careerResetHistory = state.careerResetHistory;
    let firebaseAuthSdk = null;
    let firebaseFirestoreSdk = null;
    let firebaseAuth = null;
    let firestoreDb = null;
    let googleProvider = null;
    let firebaseUser = null;
    let authOriginAllowed = false;
    let cloudSyncReady = false;
    let applyingCloudState = false;
    let resolvingConflict = false;
    let stopCloudSnapshot = null;
    let cloudSaveTimer = null;
    let cloudWriteChain = Promise.resolve();
    let lastSyncedState = null;
    const syncClientId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const SYNC_META_KEY = "atomic-rank-sync-meta-v1";

    function loadSyncMeta() {
      try {
        const raw = localStorage.getItem(SYNC_META_KEY);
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
    let syncMeta = loadSyncMeta();
    function saveSyncMeta() {
      try {
        localStorage.setItem(SYNC_META_KEY, JSON.stringify(syncMeta));
      } catch { /* ignore storage errors; saveLocalState reports quota issues */ }
    }
    function markLocalDirty() {
      if (applyingCloudState) return;
      if (!syncMeta.dirty) {
        syncMeta.dirty = true;
        saveSyncMeta();
      }
    }

    function stableSerialize(value) {
      if (Array.isArray(value)) return `[${value.map(stableSerialize).join(",")}]`;
      if (value && typeof value === "object") {
        return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stableSerialize(value[k])}`).join(",")}}`;
      }
      return JSON.stringify(value);
    }

    function syncState() {
      return { habits: H, globalRest, careerStartKey, careerResetHistory };
    }
    const SYNC_SPINNER_HTML = '<svg class="sync-spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke-opacity="0.25"/><path d="M12 3a9 9 0 0 1 9 9" stroke-linecap="round"/></svg>';
    const CLOUD_ICON_HTML = '<svg class="sync-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z"/></svg>';
    function syncIdleHtml(user) {
      const signedIn = !!user;
      return CLOUD_ICON_HTML +
        `<i class="sync-badge ${signedIn ? "in" : "out"}" aria-hidden="true"></i>` +
        `<span class="sync-label">${signedIn ? "Đã đăng nhập" : "Chưa đăng nhập"}</span>`;
    }

    function setSyncStatus(message, isError = false) {
      const button = $("syncBtn");
      const syncing = !!message && !isError;
      button.classList.toggle("syncing", syncing);
      button.setAttribute("aria-busy", String(syncing));

      if (syncing) {
        if (!button.dataset.idleTitle) {
          button.dataset.idleTitle = firebaseUser
            ? "Đang đăng nhập — bấm để đăng xuất"
            : "Đăng nhập Google để đồng bộ";
        }
        button.innerHTML = SYNC_SPINNER_HTML;
        button.title = "Đang đồng bộ dữ liệu";
        button.setAttribute("aria-label", "Đang đồng bộ dữ liệu");
      } else {
        button.innerHTML = syncIdleHtml(firebaseUser);
        button.classList.toggle("is-in", !!firebaseUser);
        button.classList.toggle("is-out", !firebaseUser);
        const title = button.dataset.idleTitle || "";
        if (title) {
          button.title = title;
          button.setAttribute("aria-label", title);
        }
      }

      if (isError && message) toast(message);
    }

    function firebaseErrorMessage(error) {
      if (error?.code === "auth/unauthorized-domain") return `Thêm domain "${location.hostname}" vào Authentication > Settings > Authorized domains (${firebaseConfig?.projectId || "Firebase"}).`;
      if (error?.code === "auth/operation-not-allowed" || error?.code === "auth/configuration-not-found") return "Bật Google trong Firebase Console > Authentication > Sign-in method.";
      if (error?.code === "permission-denied" || error?.code === "firestore/permission-denied") return "Firestore từ chối quyền. Kiểm tra Security Rules.";
      return error?.message || "Lỗi Firebase không xác định.";
    }

    function showSyncError(context, error) {
      console.error(context, error);
      setSyncStatus(`${context}: ${firebaseErrorMessage(error)}`, true);
    }

    function updateSyncButton(user) {
      const button = $("syncBtn");
      button.dataset.idleTitle = user
        ? `Đã đồng bộ: ${user.email || user.displayName || "Google"} (Bấm để đăng xuất)`
        : "Đăng nhập Google để đồng bộ";
      button.classList.toggle("is-in", !!user);
      button.classList.toggle("is-out", !user);
      if (button.classList.contains("syncing")) return;
      button.innerHTML = syncIdleHtml(user);
      button.title = button.dataset.idleTitle;
      button.setAttribute("aria-label", button.title);
    }

    function parseRemoteState(data) {
      if (!Array.isArray(data?.habits)) throw new Error("Dữ liệu users/{uid} không chứa danh sách habits hợp lệ.");
      return {
        habits: data.habits,
        globalRest: data.globalRest && typeof data.globalRest === "object" && !Array.isArray(data.globalRest) ? data.globalRest : {},
        careerStartKey: isDateKey(data.careerStartKey) ? data.careerStartKey : null,
        careerResetHistory: normalizeCareerResetHistory(data.careerResetHistory)
      };
    }

    function applyRemoteState(remoteState, remoteSignature, remoteRev, uid, toastMessage) {
      applyingCloudState = true;
      try {
        H = remoteState.habits;
        globalRest = remoteState.globalRest;
        careerStartKey = remoteState.careerStartKey;
        careerResetHistory = remoteState.careerResetHistory;
        lastSyncedState = remoteSignature;
        syncMeta = { uid, rev: remoteRev, dirty: false };
        saveSyncMeta();
        saveLocalState();
        render();
      } finally {
        applyingCloudState = false;
      }
      if (toastMessage) toast(toastMessage);
    }

    async function resolveSyncConflict(remoteState, remoteSignature, remoteRev, user) {
      if (resolvingConflict || firebaseUser?.uid !== user.uid) return;
      resolvingConflict = true;
      try {
        const useCloud = await uiConfirm(
          "Trên thiết bị này có dữ liệu thay đổi khi chưa đồng bộ, khác với dữ liệu đang lưu trên đám mây.\n\nBạn nên tải dữ liệu từ đám mây về để tránh ghi đè nhầm dữ liệu máy khác.",
          { title: "Xung đột đồng bộ", icon: "⚠️", okText: "Tải từ đám mây", cancelText: "Giữ bản máy này" }
        );
        if (firebaseUser?.uid !== user.uid) return;
        if (useCloud) {
          cloudSyncReady = true;
          applyRemoteState(remoteState, remoteSignature, remoteRev, user.uid, "Đã tải dữ liệu từ Firebase");
          setSyncStatus("");
          return;
        }
        const confirmOverwrite = await uiConfirm(
          "Dữ liệu trên đám mây (và các thiết bị khác) sẽ bị thay thế bằng dữ liệu hiện tại của thiết bị này. Bạn chắc chắn chứ?",
          { title: "Xác nhận ghi đè đám mây", icon: "⚠️", okText: "Ghi đè đám mây", cancelText: "Tải từ đám mây", danger: true }
        );
        if (firebaseUser?.uid !== user.uid) return;
        if (confirmOverwrite) {
          syncMeta = { uid: user.uid, rev: remoteRev, dirty: true };
          saveSyncMeta();
          cloudSyncReady = true;
          lastSyncedState = null;
          await flushCloudSave(user.uid);
        } else {
          cloudSyncReady = true;
          applyRemoteState(remoteState, remoteSignature, remoteRev, user.uid, "Đã tải dữ liệu từ Firebase");
          setSyncStatus("");
        }
      } finally {
        resolvingConflict = false;
      }
    }

    async function flushCloudSave(uid = firebaseUser?.uid) {
      if (cloudSaveTimer) {
        clearTimeout(cloudSaveTimer);
        cloudSaveTimer = null;
      }
      if (!uid || !firebaseUser || firebaseUser.uid !== uid || !cloudSyncReady || resolvingConflict || !firebaseFirestoreSdk) return false;

      const stateToSave = syncState();
      const signature = stableSerialize(stateToSave);
      if (!syncMeta.dirty && signature === lastSyncedState) return true;

      const ref = firebaseFirestoreSdk.doc(firestoreDb, "users", uid);
      const write = cloudWriteChain.catch(() => {}).then(async () => {
        if (typeof firebaseFirestoreSdk.runTransaction === "function") {
          return firebaseFirestoreSdk.runTransaction(firestoreDb, async tx => {
            const snap = await tx.get(ref);
            let remoteRev = 0;
            if (snap.exists()) {
              const remoteData = snap.data();
              remoteRev = Number.isFinite(Number(remoteData?.syncRev)) ? Number(remoteData.syncRev) : 0;
              if (syncMeta.uid !== uid || syncMeta.rev !== remoteRev) {
                return { conflict: true, remoteData, remoteRev };
              }
            }
            const nextRev = remoteRev + 1;
            tx.set(ref, {
              ...stateToSave,
              syncRev: nextRev,
              writerId: syncClientId,
              updatedAt: firebaseFirestoreSdk.serverTimestamp()
            });
            return { conflict: false, rev: nextRev };
          });
        }
        const nextRev = (syncMeta.uid === uid ? syncMeta.rev : 0) + 1;
        await firebaseFirestoreSdk.setDoc(ref, {
          ...stateToSave,
          syncRev: nextRev,
          writerId: syncClientId,
          updatedAt: firebaseFirestoreSdk.serverTimestamp()
        });
        return { conflict: false, rev: nextRev };
      });
      cloudWriteChain = write;

      try {
        const result = await write;
        if (firebaseUser?.uid !== uid) return false;
        if (result?.conflict) {
          const remoteState = parseRemoteState(result.remoteData);
          const remoteSignature = stableSerialize(remoteState);
          if (remoteSignature === signature) {
            lastSyncedState = remoteSignature;
            syncMeta = { uid, rev: result.remoteRev, dirty: false };
            saveSyncMeta();
            setSyncStatus("");
            return true;
          }
          await resolveSyncConflict(remoteState, remoteSignature, result.remoteRev, firebaseUser);
          return false;
        }
        lastSyncedState = signature;
        syncMeta = { uid, rev: result?.rev ?? syncMeta.rev + 1, dirty: false };
        saveSyncMeta();
        if (firebaseUser?.uid === uid) setSyncStatus("");
        return true;
      } catch (error) {
        showSyncError("Không thể lưu lên Firestore", error);
        return false;
      }
    }

    function scheduleCloudSave() {
      if (applyingCloudState) return;
      markLocalDirty();
      saveLocalState();
      if (!firebaseUser || !cloudSyncReady || resolvingConflict || !firebaseFirestoreSdk) return;
      if (!syncMeta.dirty && stableSerialize(syncState()) === lastSyncedState) return;
      if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
      setSyncStatus("Đang đồng bộ…");
      const uid = firebaseUser.uid;
      cloudSaveTimer = setTimeout(() => { void flushCloudSave(uid); }, 600);
    }

    function saveLocalState() {
      try {
        localStorage.setItem(SK, JSON.stringify(syncState()));
        localDataExists = true;
      } catch (error) {
        showSyncError("Không thể lưu dữ liệu trên thiết bị", error);
      }
    }

    function save() {
      markLocalDirty();
      saveLocalState();
      scheduleCloudSave();
    }

    async function receiveCloudSnapshot(snapshot, user) {
      if (firebaseUser?.uid !== user.uid || resolvingConflict) return;
      try {
        if (!snapshot.exists()) {
          if (snapshot.metadata?.fromCache) {
            setSyncStatus("Đang kiểm tra dữ liệu máy chủ…");
            return;
          }
          cloudSyncReady = true;
          lastSyncedState = null;
          syncMeta = { uid: user.uid, rev: 0, dirty: true };
          saveSyncMeta();
          setSyncStatus("Đang tải dữ liệu lên Firebase…");
          scheduleCloudSave();
          return;
        }

        if (snapshot.metadata?.hasPendingWrites) return;

        const data = snapshot.data();
        const remoteState = parseRemoteState(data);
        const remoteRev = Number.isFinite(Number(data.syncRev)) ? Number(data.syncRev) : 0;
        const remoteSignature = stableSerialize(remoteState);
        const localSignature = stableSerialize(syncState());
        const firstSnapshot = !cloudSyncReady;

        if (firstSnapshot) {
          if (remoteSignature === localSignature) {
            cloudSyncReady = true;
            lastSyncedState = remoteSignature;
            syncMeta = { uid: user.uid, rev: remoteRev, dirty: false };
            saveSyncMeta();
            setSyncStatus("");
            return;
          }
          if (syncMeta.dirty && syncMeta.uid === user.uid && syncMeta.rev === remoteRev) {
            cloudSyncReady = true;
            lastSyncedState = remoteSignature;
            scheduleCloudSave();
            return;
          }
          if (syncMeta.dirty) {
            await resolveSyncConflict(remoteState, remoteSignature, remoteRev, user);
            return;
          }
          cloudSyncReady = true;
          applyRemoteState(remoteState, remoteSignature, remoteRev, user.uid, "Đã tải dữ liệu từ Firebase");
          setSyncStatus("");
          return;
        }

        if (data.writerId === syncClientId && remoteRev <= syncMeta.rev) {
          syncMeta = { uid: user.uid, rev: Math.max(syncMeta.rev, remoteRev), dirty: false };
          saveSyncMeta();
          lastSyncedState = remoteSignature;
          setSyncStatus("");
          return;
        }

        if (remoteSignature !== localSignature) {
          if (!syncMeta.dirty) {
            applyRemoteState(remoteState, remoteSignature, remoteRev, user.uid, "Đã cập nhật từ thiết bị khác");
          } else if (remoteRev > syncMeta.rev) {
            await resolveSyncConflict(remoteState, remoteSignature, remoteRev, user);
            return;
          }
        } else {
          lastSyncedState = remoteSignature;
          syncMeta = { uid: user.uid, rev: remoteRev, dirty: false };
          saveSyncMeta();
        }
        setSyncStatus("");
      } catch (error) {
        cloudSyncReady = false;
        showSyncError("Không thể đọc dữ liệu Firestore", error);
      }
    }

    async function refreshCloudSnapshot() {
      if (!firebaseUser || !firebaseFirestoreSdk || resolvingConflict) return;
      try {
        const user = firebaseUser;
        const ref = firebaseFirestoreSdk.doc(firestoreDb, "users", user.uid);
        const snap = typeof firebaseFirestoreSdk.getDocFromServer === "function"
          ? await firebaseFirestoreSdk.getDocFromServer(ref)
          : await firebaseFirestoreSdk.getDoc(ref);
        if (firebaseUser?.uid !== user.uid) return;
        await receiveCloudSnapshot(snap, user);
      } catch { /* offline or server unreachable; listener remains active */ }
    }

    function handleAuthStateChange(user) {
      if (stopCloudSnapshot) {
        stopCloudSnapshot();
        stopCloudSnapshot = null;
      }
      if (cloudSaveTimer) {
        clearTimeout(cloudSaveTimer);
        cloudSaveTimer = null;
      }
      firebaseUser = user;
      cloudSyncReady = false;
      lastSyncedState = null;
      if (!authOriginAllowed) {
        updateSyncButton(null);
        setSyncStatus("");
        return;
      }
      updateSyncButton(user);

      if (!user) {
        setSyncStatus("");
        return;
      }

      setSyncStatus("Đang kết nối Firestore…");
      const ref = firebaseFirestoreSdk.doc(firestoreDb, "users", user.uid);
      stopCloudSnapshot = firebaseFirestoreSdk.onSnapshot(
        ref,
        snapshot => { void receiveCloudSnapshot(snapshot, user); },
        error => {
          cloudSyncReady = false;
          showSyncError("Lỗi kết nối Firestore", error);
        }
      );
    }

    async function initializeFirebase() {
      const button = $("syncBtn");
      try {
        let loadedConfig = null;
        try {
          const cfgRes = await fetch("/api/firebase-config", { cache: "no-store" });
          const cfgPayload = cfgRes.ok ? await cfgRes.json() : null;
          if (cfgPayload?.configured && cfgPayload.config?.apiKey) loadedConfig = cfgPayload.config;
        } catch {}
        if (!loadedConfig) {
          try {
            const fileRes = await fetch("./firebase-applet-config.json", { cache: "no-store" });
            const filePayload = fileRes.ok ? await fileRes.json() : null;
            if (filePayload?.apiKey) loadedConfig = filePayload;
          } catch {}
        }
        if (!loadedConfig?.apiKey) {
          button.disabled = true;
          updateSyncButton(null);
          setSyncStatus("");
          return;
        }
        firebaseConfig = loadedConfig;
        const version = "13.4.0";
        const [appSdk, authSdk, firestoreSdk] = await Promise.all([
          import(`https://www.gstatic.com/firebasejs/${version}/firebase-app.js`),
          import(`https://www.gstatic.com/firebasejs/${version}/firebase-auth.js`),
          import(`https://www.gstatic.com/firebasejs/${version}/firebase-firestore.js`)
        ]);
        firebaseAuthSdk = authSdk;
        firebaseFirestoreSdk = firestoreSdk;
        const app = appSdk.initializeApp(firebaseConfig);
        firebaseAuth = authSdk.getAuth(app);
        firestoreDb = firebaseConfig.firestoreDatabaseId
          ? firestoreSdk.getFirestore(app, firebaseConfig.firestoreDatabaseId)
          : firestoreSdk.getFirestore(app);
        if (typeof firestoreSdk.getDocFromServer === "function") {
          void firestoreSdk.getDocFromServer(firestoreSdk.doc(firestoreDb, "test", "connection")).catch(err => {
            if (err instanceof Error && err.message.includes("the client is offline")) {
              console.error("Please check your Firebase configuration.");
            }
          });
        }
        googleProvider = new authSdk.GoogleAuthProvider();
        googleProvider.setCustomParameters({ prompt: "select_account" });
        authOriginAllowed = location.protocol === "https:" || (location.protocol === "http:" && ["localhost", "127.0.0.1"].includes(location.hostname));
        button.disabled = !authOriginAllowed;
        authSdk.onAuthStateChanged(firebaseAuth, handleAuthStateChange, error => {
          showSyncError("Lỗi xác thực Firebase", error);
        });
      } catch (error) {
        button.disabled = true;
        updateSyncButton(null);
        setSyncStatus("");
      }
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (cloudSaveTimer && firebaseUser && cloudSyncReady && syncMeta.dirty) void flushCloudSave(firebaseUser.uid);
      } else if (firebaseUser) {
        void refreshCloudSnapshot().then(() => {
          if (syncMeta.dirty && cloudSyncReady) void flushCloudSave(firebaseUser.uid);
        });
      }
    });
    window.addEventListener("pagehide", () => {
      if (cloudSaveTimer && firebaseUser && cloudSyncReady && syncMeta.dirty) void flushCloudSave(firebaseUser.uid);
    });
    window.addEventListener("online", () => {
      if (firebaseUser) {
        void refreshCloudSnapshot().then(() => {
          if (syncMeta.dirty && cloudSyncReady) void flushCloudSave(firebaseUser.uid);
        });
      }
    });
    if (needsStateMigration) save();

    // ---- Theme Sáng / Tối ----
    function applyTheme(t) {
      if (t === "light" || t === "dark") {
        document.documentElement.setAttribute("data-theme", t);
        $("themeIcon").textContent = t === "dark" ? "☀️" : "🌙";
      } else {
        document.documentElement.removeAttribute("data-theme");
        $("themeIcon").textContent = "🌓";
      }
    }

    let curTheme = localStorage.getItem(TK) || "auto";
    applyTheme(curTheme);

    $("themeBtn").onclick = () => {
      curTheme = curTheme === "auto" ? "dark" : curTheme === "dark" ? "light" : "auto";
      localStorage.setItem(TK, curTheme);
      applyTheme(curTheme);
      toast(curTheme === "dark" ? "Giao diện Tối" : curTheme === "light" ? "Giao diện Sáng" : "Theo giao diện hệ thống");
    };

    // ---- Hộp thoại xác nhận (thay cho confirm mặc định của trình duyệt) ----
    function uiConfirm(message, opts = {}) {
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

    $("syncBtn").onclick = async () => {
      const button = $("syncBtn");
      if (!firebaseAuthSdk || !firebaseAuth) return;
      if (firebaseUser && !(await uiConfirm("Dữ liệu của bạn vẫn được lưu trên đám mây. Bạn có chắc muốn đăng xuất không?", { title: "Đăng xuất", icon: "🚪", okText: "Đăng xuất", danger: true }))) return;
      button.disabled = true;
      try {
        if (firebaseUser) {
          if (cloudSyncReady && !await flushCloudSave(firebaseUser.uid)) return;
          await firebaseAuthSdk.signOut(firebaseAuth);
        } else {
          await firebaseAuthSdk.signInWithPopup(firebaseAuth, googleProvider);
        }
      } catch (error) {
        showSyncError(firebaseUser ? "Không thể đăng xuất" : "Đăng nhập Google thất bại", error);
      } finally {
        button.disabled = false;
      }
    };

    // ---- Tính Streak hỗ trợ Freeze / Rest Mode ----
    function isFrozen(h, k) {
      return !!(h.logs[k]?.frozen || globalRest[k]);
    }

    function getFreezeCountThisWeek(h, date = today) {
      const monday = add(date, -((date.getDay() + 6) % 7));
      let count = 0;
      for (let i = 0; i < 7; i++) {
        const d = add(monday, i);
        if (isFrozen(h, key(d)) && isScheduled(h, d)) count++;
      }
      return count;
    }

    function canFreeze(h, dateStr) {
      if (isWeekly(h)) return { ok: false, msg: "Thói quen theo tuần không cần nghỉ: chỉ cần đủ số lần trong tuần." };
      const d = new Date(`${dateStr}T00:00:00`);
      if (!Number.isFinite(d.getTime())) return { ok: false, msg: "Ngày không hợp lệ." };
      if (!isScheduled(h, d)) return { ok: false, msg: "Ngày này không nằm trong lịch hoạt động." };
      if (getFreezeCountThisWeek(h, d) >= MAX_FREEZES_PER_WEEK) {
        return { ok: false, msg: `Đã hết vé nghỉ tuần này (tối đa ${MAX_FREEZES_PER_WEEK} ngày).` };
      }

      const prevD = add(d, -1);
      if (isScheduled(h, prevD) && isFrozen(h, key(prevD))) {
        return { ok: false, msg: "Không thể nghỉ 2 ngày liên tiếp! Hãy hoàn thành hôm nay để giữ chuỗi." };
      }
      const nextD = add(d, 1);
      if (isScheduled(h, nextD) && isFrozen(h, key(nextD))) {
        return { ok: false, msg: "Không thể nghỉ 2 ngày liên tiếp: ngày hôm sau đã được đánh dấu nghỉ." };
      }

      return { ok: true };
    }

    // Nghỉ toàn cục: tối đa 1 ngày, không được nghỉ 2 ngày liên tiếp
    function canGlobalRest(date = today) {
      if (globalRest[key(add(date, -1))]) return { ok: false, msg: "Hôm qua bạn đã nghỉ rồi. Không thể nghỉ 2 ngày liên tiếp, hãy quay lại hôm nay nhé!" };
      if (globalRest[key(add(date, 1))]) return { ok: false, msg: "Ngày hôm sau đã là ngày nghỉ. Không thể nghỉ 2 ngày liên tiếp." };
      return { ok: true };
    }

    function isDone(h, k) {
      return !!(h.logs[k] && !h.logs[k].frozen);
    }

    // Thói quen theo tuần: mỗi lần tích = 1 lửa. Tuần thiếu chỉ tiêu thì chuỗi về 0.
    function calcWeekly(h) {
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
      return { cur: chain, best, missed: false, weekly: true };
    }

    function calc(h) {
      if (isWeekly(h)) return calcWeekly(h);
      let cur = 0;
      let c = new Date(today);

      while (!isScheduled(h, c)) c = add(c, -1);
      if (!isDone(h, tk) && !isFrozen(h, tk)) {
        c = add(c, -1);
        while (!isScheduled(h, c)) c = add(c, -1);
      }

      let guard = 0;
      while (guard++ < 3650) {
        const k = key(c);
        if (isDone(h, k)) {
          cur++;
          c = add(c, -1);
          while (!isScheduled(h, c)) c = add(c, -1);
        } else if (isFrozen(h, k)) {
          c = add(c, -1);
          while (!isScheduled(h, c)) c = add(c, -1);
        } else {
          break;
        }
      }

      const allKeys = Array.from(new Set([...Object.keys(h.logs), ...Object.keys(globalRest)])).sort();
      let best = 0;
      if (allKeys.length) {
        let d = new Date(allKeys[0] + "T00:00:00");
        let run = 0;
        let previousDate = null;
        if (d <= today) {
          for (const k of allKeys) {
            d = new Date(`${k}T00:00:00`);
            if (d > today) break;
            if (!Number.isFinite(d.getTime())) continue;

            if (previousDate) {
              let gapDate = add(previousDate, 1);
              for (let i = 0; i < 7 && gapDate < d; i++, gapDate = add(gapDate, 1)) {
                if (isScheduled(h, gapDate)) {
                  run = 0;
                  break;
                }
              }
            }

            if (isScheduled(h, d)) {
              if (isDone(h, k)) {
                run++;
                if (run > best) best = run;
              } else if (!isFrozen(h, k)) {
                run = 0;
              }
            }
            previousDate = d;
          }
        }
      }

      const yesterday = add(today, -1);
      const hasHistory = Object.keys(h.logs).some(k =>
        k < yk && isDone(h, k) && isScheduled(h, new Date(`${k}T00:00:00`))
      );
      const missed = isScheduled(h, yesterday) && isScheduled(h, today) &&
        !isDone(h, yk) && !isFrozen(h, yk) &&
        !isDone(h, tk) && !isFrozen(h, tk) && hasHistory;
      return { cur, best, missed };
    }

    let last = null;
    let listHintWanted = true;
    let reminderT = 0, inAppTimers = [];
    let showOff = false;     // mở danh sách thói quen không có lịch hôm nay
    const slotOfTime = t => { const hh = parseInt(String(t).slice(0, 2), 10); return hh < 12 ? "morning" : hh < 18 ? "afternoon" : "evening"; };
    const slotOf = h => h.slot || (h.time ? slotOfTime(h.time) : "");
    const SLOTS = [
      { id: "morning", ic: "🌅", nm: "Sáng" },
      { id: "", ic: "⏳", nm: "Bất kỳ lúc nào" },
      { id: "afternoon", ic: "☀️", nm: "Chiều" },
      { id: "evening", ic: "🌙", nm: "Tối" }
    ];
    let statsStale = true;
    let prewarmT = 0;
    let tab = "today";
    let onlyDone = false;
    const hmSel = Object.create(null);
    const wkSel = Object.create(null);
    const wkPos = Object.create(null);
    let nt = "simple";
    let newDiff = 1;
    let editDiff = 1;
    let newDays = [...ALL_DAYS];
    let newMode = "days", newWeekly = 3, editMode = "days", editWeekly = 3, newSlot = "", editSlot = "";
    let editingId = null;
    let editDays = [...ALL_DAYS];
    let editType = "simple";
    const holdIds = new Set();
    let holdTimer = null;
    const hmPage = Object.create(null);
    let previewLv = null; // chỉ số cấp đang xem thử (null = dùng cấp thật)

    // ---- Hệ thống 17 Danh Hiệu × 3 Bậc (51 Cấp) & Binh Lực ----
    const TIER_STYLES = [
      { color: "#C77B32", dark: "#6E3514", mark: "chevron", group: "BINH SĨ" },
      { color: "#BCCAD8", dark: "#52657A", mark: "double", group: "HẠ SĨ QUAN" },
      { color: "#F7B801", dark: "#8F5B00", mark: "star", group: "SĨ QUAN" },
      { color: "#00B4D8", dark: "#004E7C", mark: "sword", group: "TƯỚNG LĨNH" },
      { color: "#E6192E", dark: "#6B000D", mark: "tiger", group: "THỐNG LĨNH" },
      { color: "#8B5CF6", dark: "#4C1D95", mark: "wings", group: "VƯƠNG TỘC" },
      { color: "#FFD700", dark: "#8A5A00", mark: "crown", group: "CHÍ TÔN" }
    ];

    let crestSequence = 0;
    const CREST_PALETTES = [{"color":"#C77B32","light":"#F5C896","dark":"#5E2B08"},{"color":"#BCCAD8","light":"#FFFFFF","dark":"#4A5D73"},{"color":"#F7B801","light":"#FFF3A8","dark":"#855200"},{"color":"#00B4D8","light":"#CCF7FF","dark":"#004973"},{"color":"#E6192E","light":"#FFC2C8","dark":"#63000B"},{"color":"#8B5CF6","light":"#E5D9FF","dark":"#3E1480"},{"color":"#FFD700","light":"#FFFBE0","dark":"#8C3B00"}];

    function tierCrestSvg(groupHint, titleIdx = null, sub = 1) {
          const fallbackIdx = [0, 3, 5, 8, 12, 14, 16][Math.max(0, Math.min(6, Number(groupHint) || 0))] || 0;
          const idx = titleIdx === null ? fallbackIdx : Math.max(0, Math.min(16, Number(titleIdx) || 0));
          const rankSub = Math.max(1, Math.min(3, Number(sub) || 1));
          const tier = idx < 3 ? 0 : idx < 5 ? 1 : idx < 8 ? 2 :
            idx < 12 ? 3 : idx < 14 ? 4 : idx < 16 ? 5 : 6;
          const st = CREST_PALETTES[tier];
          const uid = `crest_${idx}_${rankSub}_${++crestSequence}`;

          // Từ cấp Kim Cương (tier >= 3) trở lên dùng ngôi sao 5 cánh; các cấp dưới dùng dấu chấm tròn
          function renderRankPips() {
            const positions = rankSub === 1 ? [24] : rankSub === 2 ? [19.8, 28.2] : [16.8, 24, 31.2];

            if (tier < 3) {
              return positions.map((cx, k) => {
                const isCenter = rankSub === 3 && k === 1;
                const cy = isCenter ? 43.2 : 42.2;
                const r = isCenter ? 1.85 : 1.5;
                return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFFFFF" stroke="${st.dark}" stroke-width="0.65"/>`;
              }).join("");
            }

            const starFill = tier === 3 ? "#E0FCFF" : tier === 4 ? "#FFD166" : tier === 5 ? "#FDE047" : "#FFFBE0";
            return positions.map((cx, k) => {
              const isCenter = rankSub === 3 && k === 1;
              const cy = tier === 6 ? (isCenter ? 46.8 : 45.6) : (isCenter ? 43.4 : 42.4);
              const R = isCenter ? 2.45 : 1.95;
              const r = isCenter ? 1.05 : 0.85;
              const pts = [];
              for (let j = 0; j < 10; j++) {
                const ang = -Math.PI / 2 + (j * Math.PI) / 5;
                const rad = j % 2 === 0 ? R : r;
                pts.push(`${(cx + Math.cos(ang) * rad).toFixed(2)},${(cy + Math.sin(ang) * rad).toFixed(2)}`);
              }
              return `<polygon points="${pts.join(" ")}" fill="${starFill}" stroke="${st.dark}" stroke-width="0.55" stroke-linejoin="round"/>`;
            }).join("");
          }

          const pipsSvg = renderRankPips();

          // Khung khiên chuẩn 48x52 cho 16 cấp đầu; cấp 17 (Chí Tôn) phá khung thành Phượng Hoàng Thái Dương
          const SH = "M24 6L38.5 11.5V25C38.5 35 32.2 42.2 24 46.8C15.8 42.2 9.5 35 9.5 25V11.5Z";
          const SH_IN = "M24 9.2L35.4 13.6V25C35.4 33 30.2 39.2 24 43C17.8 39.2 12.6 33 12.6 25V13.6Z";
          const SH_HALF = "M24 6L38.5 11.5V25C38.5 35 32.2 42.2 24 46.8Z";

          let backDecor = "";
          let topCrest = "";
          let centerEmblem = "";

          switch (idx) {
            case 0: // 1. Tân Binh
              topCrest = `<path d="M18 7.5L24 4.5L30 7.5L28.5 9.5H19.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.9"/>`;
              centerEmblem = `
                <path d="M16.5 24.5L24 18L31.5 24.5" fill="none" stroke="${st.dark}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" transform="translate(0 1.2)"/>
                <path d="M16.5 24.5L24 18L31.5 24.5" fill="none" stroke="#FFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="24" cy="29.5" r="2" fill="${st.light}" stroke="${st.dark}" stroke-width="0.7"/>`;
              break;

            case 1: // 2. Binh Nhì
              backDecor = `<path d="M9.5 16L6.5 19V27L9.5 30M38.5 16L41.5 19V27L38.5 30" fill="#94A3B8" stroke="${st.dark}" stroke-width="0.9"/>`;
              topCrest = `<path d="M16 7.5L24 3.5L32 7.5L30 10H18Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.9"/>`;
              centerEmblem = `
                <path d="M16 22L24 15.5L32 22M16 28.5L24 22L32 28.5" fill="none" stroke="${st.dark}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" transform="translate(0 1.2)"/>
                <path d="M16 22L24 15.5L32 22M16 28.5L24 22L32 28.5" fill="none" stroke="#FFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
              break;

            case 2: // 3. Binh Nhất
              backDecor = `<path d="M9.5 14L5.5 12L7 22L9.5 24M38.5 14L42.5 12L41 22L38.5 24" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.9"/>`;
              topCrest = `<path d="M21 8L24 1.8L27 8L24 10.5Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.9"/>`;
              centerEmblem = `
                <path d="M16.5 19.5L24 13.8L31.5 19.5M16.5 25L24 19.3L31.5 25M16.5 30.5L24 24.8L31.5 30.5" fill="none" stroke="${st.dark}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" transform="translate(0 1.1)"/>
                <path d="M16.5 19.5L24 13.8L31.5 19.5M16.5 25L24 19.3L31.5 25M16.5 30.5L24 24.8L31.5 30.5" fill="none" stroke="#FFF" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`;
              break;

            case 3: // 4. Hạ Sĩ (Song kích bắt chéo + khiên bạc)
              backDecor = `
                <line x1="7" y1="6" x2="41" y2="43" stroke="#E2E8F0" stroke-width="2.2" stroke-linecap="round"/>
                <line x1="41" y1="6" x2="7" y2="43" stroke="#E2E8F0" stroke-width="2.2" stroke-linecap="round"/>
                <polygon points="5,4 10,6 7,10" fill="#FFF" stroke="${st.dark}" stroke-width="0.8"/>
                <polygon points="43,4 38,6 41,10" fill="#FFF" stroke="${st.dark}" stroke-width="0.8"/>`;
              topCrest = `<path d="M16 7.5L24 3.5L32 7.5L30 10H18Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.9"/>`;
              centerEmblem = `
                <path d="M15.5 23L24 15.5L32.5 23L29.5 26L24 21L18.5 26Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.7"/>
                <polygon points="24,25.5 27,29 24,33.5 21,29" fill="${st.light}" stroke="${st.dark}" stroke-width="0.7"/>`;
              break;

            case 4: // 5. Thượng Sĩ (Cánh bạc nhỏ + Nguyệt quế + Thanh giáp đôi)
              backDecor = `
                <path d="M9.5 14L3 10.5L5.5 20L9.5 22ZM38.5 14L45 10.5L42.5 20L38.5 22Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.9" stroke-linejoin="round"/>`;
              topCrest = `<path d="M15 8L19 3.5L24 6L29 3.5L33 8Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.9"/>`;
              centerEmblem = `
                <path d="M16.5 17C14 21.5 14.5 27.5 19.5 31.5M31.5 17C34 21.5 33.5 27.5 28.5 31.5" fill="none" stroke="#FFF" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="2.5 2"/>
                <path d="M18 21.5L24 16L30 21.5M18 27L24 21.5L30 27" fill="none" stroke="#FFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
              break;

            case 5: // 6. Thiếu Úy (Cánh vàng đơn + Kiếm Gladius + 1 Sao)
              backDecor = `
                <path d="M9.5 13.5L2 9.5L4.8 21L9.5 23.5ZM38.5 13.5L46 9.5L43.2 21L38.5 23.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
              topCrest = `<polygon points="24,1.8 25.4,5.2 29,5.5 26.2,7.8 27,11.2 24,9.3 21,11.2 21.8,7.8 19,5.5 22.6,5.2" fill="#FFF7B2" stroke="${st.dark}" stroke-width="0.7"/>`;
              centerEmblem = `
                <path d="M24 12.5L26.4 16.5V28H21.6V16.5Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.6"/>
                <path d="M16.5 27.2H31.5L30 29.8H18Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.6"/>
                <path d="M22.5 29.8H25.5V34L24 36.5L22.5 34Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.6"/>`;
              break;

            case 6: // 7. Trung Úy (Cánh xòe + Song kiếm giao nhau + 2 Sao)
              backDecor = `
                <path d="M9.5 12.5L1.2 7.5L3.8 18.5L9.5 20.5ZM9.5 21L3 20.5L6.2 28.5L9.5 28.5ZM38.5 12.5L46.8 7.5L44.2 18.5L38.5 20.5ZM38.5 21L45 20.5L41.8 28.5L38.5 28.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
              topCrest = `
                <polygon points="19.5,2.5 20.6,5 23.3,5.2 21.2,7 21.8,9.6 19.5,8.2 17.2,9.6 17.8,7 15.7,5.2 18.4,5" fill="#FFF7B2" stroke="${st.dark}" stroke-width="0.65"/>
                <polygon points="28.5,2.5 29.6,5 32.3,5.2 30.2,7 30.8,9.6 28.5,8.2 26.2,9.6 26.8,7 24.7,5.2 27.4,5" fill="#FFF7B2" stroke="${st.dark}" stroke-width="0.65"/>`;
              centerEmblem = `
                <path d="M17.5 15L30.5 32.5M30.5 15L17.5 32.5" stroke="#FFF" stroke-width="2.6" stroke-linecap="round"/>
                <path d="M16 29.5L20.5 33.5M32 29.5L27.5 33.5" stroke="#FFF" stroke-width="2.2" stroke-linecap="round"/>
                <circle cx="24" cy="23.8" r="2.6" fill="${st.color}" stroke="#FFF" stroke-width="1"/>`;
              break;

            case 7: // 8. Thượng Úy (Hào quang thái dương + Nguyệt quế + Tam tinh)
              backDecor = `
                <path d="M9.5 11.5L1 6L3.2 17L9.5 19ZM9.5 19.5L2 18.5L5 27.5L9.5 27.5ZM38.5 11.5L47 6L44.8 17L38.5 19ZM38.5 19.5L46 18.5L43 27.5L38.5 27.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
              topCrest = `
                <polygon points="24,1 25,3.4 27.6,3.6 25.6,5.3 26.2,7.8 24,6.4 21.8,7.8 22.4,5.3 20.4,3.6 23,3.4" fill="#FFF" stroke="${st.dark}" stroke-width="0.6"/>
                <polygon points="16.5,3.5 17.3,5.4 19.4,5.6 17.8,6.9 18.3,8.9 16.5,7.8 14.7,8.9 15.2,6.9 13.6,5.6 15.7,5.4" fill="#FFF7B2" stroke="${st.dark}" stroke-width="0.6"/>
                <polygon points="31.5,3.5 32.3,5.4 34.4,5.6 32.8,6.9 33.3,8.9 31.5,7.8 29.7,8.9 30.2,6.9 28.6,5.6 30.7,5.4" fill="#FFF7B2" stroke="${st.dark}" stroke-width="0.6"/>`;
              centerEmblem = `
                <circle cx="24" cy="23" r="6.8" fill="none" stroke="#FFF" stroke-width="1.5" stroke-dasharray="2 2"/>
                <path d="M24 12.5L26 17V29.5H22V17Z" fill="#FFF"/>
                <path d="M17.5 28.5H30.5L29.2 31H18.8Z" fill="#FFF"/>
                <circle cx="24" cy="22.5" r="2.5" fill="${st.color}" stroke="#FFF" stroke-width="1"/>`;
              break;

            case 8: // 9. Thiếu Tướng (Song dực băng tinh + Sư Tử Băng)
              backDecor = `
                <path d="M9.5 12L1.5 7L4 18L9.5 20ZM9.5 20.5L2.5 19.5L5.5 28L9.5 28ZM38.5 12L46.5 7L44 18L38.5 20ZM38.5 20.5L45.5 19.5L42.5 28L38.5 28Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
              topCrest = `<path d="M15 8.5L18.5 2.5L24 6L29.5 2.5L33 8.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.95"/>`;
              centerEmblem = `
                <path d="M16.5 17L19 14L24 16L29 14L31.5 17L33 23L29.5 30L24 34.5L18.5 30L15 23Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.75"/>
                <polygon points="18.2,21.5 22.2,23.2 19.2,24.5" fill="${st.dark}"/>
                <polygon points="29.8,21.5 25.8,23.2 28.8,24.5" fill="${st.dark}"/>
                <path d="M21.8 27L24 25.2L26.2 27L24 29.5Z" fill="${st.color}"/>`;
              break;

            case 9: // 10. Trung Tướng (Chiến Lang Băng Sương Chính Diện cân xứng + Tinh thể băng)
              backDecor = `
                <path d="M9.5 11L1 5.5L3.5 17L9.5 19ZM9.5 19.5L1.8 18.5L5 28.5L9.5 28.5ZM38.5 11L47 5.5L44.5 17L38.5 19ZM38.5 19.5L46.2 18.5L43 28.5L38.5 28.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
              topCrest = `<path d="M14 8.5L17 2.5L21 5.8L24 1.5L27 5.8L31 2.5L34 8.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.95"/>`;
              centerEmblem = `
                <path d="M17.5 12.5L20.5 17.5L24 16L27.5 17.5L30.5 12.5L30.5 19.5L33 22.8L29.5 27.5L26.8 33.8L24 35.8L21.2 33.8L18.5 27.5L15 22.8L17.5 19.5Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.75" stroke-linejoin="round"/>
                <path d="M24 16L27.5 17.5L30.5 12.5L30.5 19.5L33 22.8L29.5 27.5L26.8 33.8L24 35.8Z" fill="rgba(0,73,115,0.12)"/>
                <polygon points="18.2,21.2 22.4,22.8 19.2,24" fill="${st.dark}"/>
                <polygon points="29.8,21.2 25.6,22.8 28.8,24" fill="${st.dark}"/>
                <path d="M21 26.5L24 24.5L27 26.5L25.5 29.2H22.5Z" fill="${st.color}"/>
                <polygon points="24,29.5 25.6,31.5 24,33.5 22.4,31.5" fill="${st.dark}"/>
                <path d="M24 18.2V23.2" stroke="${st.color}" stroke-width="1.1" stroke-linecap="round"/>`;
              break;

            case 10: // 11. Thượng Tướng (Đại Bàng Bạch Kim Sải Cánh)
              backDecor = `
                <path d="M9.5 10.5L0.5 4L3 16L9.5 18ZM9.5 18.5L1 17.5L4.5 27L9.5 27ZM9.5 27.5L3 28.5L6.5 35.5L10.5 34.5ZM38.5 10.5L47.5 4L45 16L38.5 18ZM38.5 18.5L47 17.5L43.5 27L38.5 27ZM38.5 27.5L45 28.5L41.5 35.5L37.5 34.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
              topCrest = `<path d="M13.5 8.5L16.5 2L21 5.5L24 1L27 5.5L31.5 2L34.5 8.5Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.95"/>`;
              centerEmblem = `
                <path d="M24 13L26.5 17.5L33 15.5L29 22.5L31.5 26.5L26 27.5L24 34L22 27.5L16.5 26.5L19 22.5L15 15.5L21.5 17.5Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.75" stroke-linejoin="round"/>
                <polygon points="24,19 26.2,23 24,27 21.8,23" fill="${st.color}"/>`;
              break;

            case 11: // 12. Đại Tướng (Tam dực pha lê + Thanh Thánh Kiếm Đế Vương)
              backDecor = `
                <path d="M9.5 9.5L0.2 3L2.8 15L9.5 17ZM9.5 17.5L0.5 16L4 26L9.5 26.5ZM9.5 27L2.5 27.5L6 35.5L10.5 34.5ZM38.5 9.5L47.8 3L45.2 15L38.5 17ZM38.5 17.5L47.5 16L44 26L38.5 26.5ZM38.5 27L45.5 27.5L42 35.5L37.5 34.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
              topCrest = `<path d="M13 8.5L16.2 1.8L20.8 5.2L24 0.8L27.2 5.2L31.8 1.8L35 8.5Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.95"/>`;
              centerEmblem = `
                <polygon points="24,13.5 31.8,23.5 24,33.5 16.2,23.5" fill="none" stroke="${st.light}" stroke-width="1.15" stroke-dasharray="2.5 1.8" opacity="0.9"/>
                <polygon points="24,11.8 26.3,16.5 26.3,27.2 21.7,27.2 21.7,16.5" fill="#FFF" stroke="${st.dark}" stroke-width="0.7" stroke-linejoin="round"/>
                <polygon points="24,11.8 26.3,16.5 26.3,27.2 24,27.2" fill="rgba(0,73,115,0.16)"/>
                <line x1="24" y1="15.5" x2="24" y2="26.5" stroke="${st.color}" stroke-width="1.25" stroke-linecap="round"/>
                <path d="M15.2 25.5L19.5 27.2H28.5L32.8 25.5L30.8 29.4H17.2Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.7" stroke-linejoin="round"/>
                <polygon points="24,26.2 26,28.2 24,30.2 22,28.2" fill="${st.color}" stroke="${st.dark}" stroke-width="0.5"/>
                <rect x="22.6" y="29.4" width="2.8" height="4.2" fill="#FFF" stroke="${st.dark}" stroke-width="0.65"/>
                <polygon points="24,33.4 26.2,35.4 24,37.4 21.8,35.4" fill="#FFF" stroke="${st.dark}" stroke-width="0.65"/>`;
              break;

            case 12: // 13. Đô Đốc (Mỏ neo Đinh Ba + Song Cánh Hải Long Đỏ)
              backDecor = `
                <path d="M9.5 10.5L1 4.5L3.5 16.5L9.5 18.5ZM9.5 19L1.5 18L5 27.5L9.5 27.5ZM9.5 28L3 29L6.5 36L10.5 35ZM38.5 10.5L47 4.5L44.5 16.5L38.5 18.5ZM38.5 19L46.5 18L43 27.5L38.5 27.5ZM38.5 28L45 29L41.5 36L37.5 35Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
              topCrest = `<path d="M18.5 8.5V3.5L21 6L24 1.5L27 6L29.5 3.5V8.5Z" fill="#FFD166" stroke="${st.dark}" stroke-width="0.9"/>`;
              centerEmblem = `
                <circle cx="24" cy="15.5" r="2.3" fill="none" stroke="#FFF" stroke-width="1.8"/>
                <line x1="24" y1="17.8" x2="24" y2="33.5" stroke="#FFF" stroke-width="2.4" stroke-linecap="round"/>
                <line x1="18.5" y1="21.5" x2="29.5" y2="21.5" stroke="#FFF" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M16.5 27.5C17.5 32.5 21 34.2 24 34.2C27 34.2 30.5 32.5 31.5 27.5" fill="none" stroke="#FFF" stroke-width="2.3" stroke-linecap="round"/>
                <polygon points="15.2,28.5 17.2,25.5 18.8,28.8" fill="#FFF"/>
                <polygon points="32.8,28.5 30.8,25.5 29.2,28.8" fill="#FFF"/>`;
              break;

            case 13: // 14. Đại Nguyên Soái (Tam dực hỏa diệm + Huyết Long Thần Sừng Vàng)
              backDecor = `
                <path d="M9.5 9.5L0.2 2.5L2.8 14.5L9.5 16.8ZM9.5 17.2L0.2 15.8L3.8 25.5L9.5 26ZM9.5 26.5L2 27L5.8 35.5L10.5 34.5ZM38.5 9.5L47.8 2.5L45.2 14.5L38.5 16.8ZM38.5 17.2L47.8 15.8L44.2 25.5L38.5 26ZM38.5 26.5L46 27L42.2 35.5L37.5 34.5Z" fill="url(#g_${uid})" stroke="#FFD166" stroke-width="0.95" stroke-linejoin="round"/>`;
              topCrest = `<path d="M13 8.5L15.8 1.8L20.5 5.5L24 0.6L27.5 5.5L32.2 1.8L35 8.5Z" fill="#FFD166" stroke="${st.dark}" stroke-width="0.95"/>`;
              centerEmblem = `
                <path d="M16.5 13.5L20 18L24 16L28 18L31.5 13.5L31.5 21L33.5 24.5L29 29.5L24 35.5L19 29.5L14.5 24.5L16.5 21Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.8"/>
                <polygon points="18.2,22 22.4,23.5 19.2,25" fill="${st.color}"/>
                <polygon points="29.8,22 25.6,23.5 28.8,25" fill="${st.color}"/>
                <path d="M21 27.5L24 25.5L27 27.5L24 31.5Z" fill="#FFD166" stroke="${st.dark}" stroke-width="0.6"/>`;
              break;

            case 14: // 15. Quốc Công (Mũ miện Công Tước + Cánh Thiên Sứ 3 tầng + Hoa Bách Hợp Hoàng Gia)
              backDecor = `
                <circle cx="24" cy="25" r="18.5" fill="none" stroke="#FFD166" stroke-width="0.9" stroke-dasharray="2.5 2.5" opacity="0.65"/>
                <path d="M9.5 10.5C4.5 5.5 0.5 2.5 0.5 2.5L3 14.5L9.5 17ZM9.5 17.5L0.5 16L3.5 25.5L9.5 26ZM9.5 26.5L2 27L5.8 35.5L10.8 34.5ZM38.5 10.5C43.5 5.5 47.5 2.5 47.5 2.5L45 14.5L38.5 17ZM38.5 17.5L47.5 16L44.5 25.5L38.5 26ZM38.5 26.5L46 27L42.2 35.5L37.2 34.5Z" fill="url(#g_${uid})" stroke="#FFD166" stroke-width="0.95" stroke-linejoin="round"/>
                <path d="M9.5 12L3.5 7.5L5.2 14.5L9.5 16ZM38.5 12L44.5 7.5L42.8 14.5L38.5 16Z" fill="#FFF" opacity="0.32"/>`;
              topCrest = `
                <path d="M13 8.8L14.5 3.8L18.5 6.5L21.2 2.2L24 0.6L26.8 2.2L29.5 6.5L33.5 3.8L35 8.8Z" fill="#FFD166" stroke="${st.dark}" stroke-width="0.95" stroke-linejoin="round"/>
                <circle cx="24" cy="5.5" r="1.35" fill="#E6192E" stroke="${st.dark}" stroke-width="0.45"/>
                <circle cx="18.5" cy="7.2" r="0.95" fill="#FFF"/>
                <circle cx="29.5" cy="7.2" r="0.95" fill="#FFF"/>`;
              centerEmblem = `
                <path d="M24 12.2C26.4 16.2 26.4 20.5 24.9 24.5H23.1C21.6 20.5 21.6 16.2 24 12.2Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.65" stroke-linejoin="round"/>
                <path d="M21.8 24.5C18.2 19.5 13.8 20.5 14.6 25.2C15.1 27.6 18.2 28.4 21.2 26.8Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.65" stroke-linejoin="round"/>
                <path d="M26.2 24.5C29.8 19.5 34.2 20.5 33.4 25.2C32.9 27.6 29.8 28.4 26.8 26.8Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.65" stroke-linejoin="round"/>
                <rect x="17.8" y="25.2" width="12.4" height="2.4" rx="1.2" fill="#FFD166" stroke="${st.dark}" stroke-width="0.65"/>
                <path d="M22.2 27.6L24 35.2L25.8 27.6ZM19.2 27.6L18.2 32.2L21.5 29.2ZM28.8 27.6L29.8 32.2L26.5 29.2Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.6" stroke-linejoin="round"/>
                <polygon points="24,24.6 25.6,26.4 24,28.2 22.4,26.4" fill="${st.color}" stroke="${st.dark}" stroke-width="0.5"/>`;
              break;

            case 15: // 16. Thân Vương (Vương miện Hoàng Gia vòm cung + Song Dực Phượng Long 4 tầng + Quyền Trượng & Vương Kiếm)
              backDecor = `
                <circle cx="24" cy="24.5" r="20.5" fill="none" stroke="#FFD700" stroke-width="1.2" stroke-dasharray="4 2.2" opacity="0.88"/>
                <path d="M9.5 9.5L0.2 1.8L2.5 13.5L9.5 15.8ZM9.5 16.2L0.2 14.8L3.2 23.5L9.5 24.5ZM9.5 25L1.2 25.2L4.8 33L9.8 32.5ZM10.2 33L4.2 35.5L8.2 40.5L12.5 38.5ZM38.5 9.5L47.8 1.8L45.5 13.5L38.5 15.8ZM38.5 16.2L47.8 14.8L44.8 23.5L38.5 24.5ZM38.5 25L46.8 25.2L43.2 33L38.2 32.5ZM37.8 33L43.8 35.5L39.8 40.5L35.5 38.5Z" fill="url(#g_${uid})" stroke="#FFD700" stroke-width="1" stroke-linejoin="round"/>
                <path d="M9.5 11.2L3.2 6.2L4.8 13.2L9.5 14.8ZM9.5 18L3 17.5L5.2 22.5L9.5 23.2ZM38.5 11.2L44.8 6.2L43.2 13.2L38.5 14.8ZM38.5 18L45 17.5L42.8 22.5L38.5 23.2Z" fill="#FFFBE0" opacity="0.45"/>`;
              topCrest = `
                <path d="M13.5 9C14.5 3.2 19.2 1.4 24 1.4C28.8 1.4 33.5 3.2 34.5 9Z" fill="none" stroke="#FFD700" stroke-width="1.35"/>
                <path d="M12.5 9L14.2 4.2L18.2 6.8L21.5 2.5L24 1L26.5 2.5L29.8 6.8L33.8 4.2L35.5 9Z" fill="#FFD700" stroke="${st.dark}" stroke-width="0.95" stroke-linejoin="round"/>
                <polygon points="24,0.2 25.4,2.2 24,4.2 22.6,2.2" fill="#FFF" stroke="${st.dark}" stroke-width="0.45"/>
                <circle cx="24" cy="6.4" r="1.4" fill="#E6192E" stroke="${st.dark}" stroke-width="0.45"/>
                <circle cx="17.8" cy="7.2" r="1" fill="#38BDF8"/>
                <circle cx="30.2" cy="7.2" r="1" fill="#38BDF8"/>`;
              centerEmblem = `
                <line x1="16.2" y1="14.5" x2="31.8" y2="33.5" stroke="#FFD700" stroke-width="2.2" stroke-linecap="round"/>
                <line x1="31.8" y1="14.5" x2="16.2" y2="33.5" stroke="#FFF" stroke-width="2.3" stroke-linecap="round"/>
                <polygon points="15.8,14 18.6,15 16.8,17.8 14.5,16.2" fill="#FFD700" stroke="${st.dark}" stroke-width="0.55"/>
                <polygon points="32.2,14 29.4,15 31.2,17.8 33.5,16.2" fill="#FFF" stroke="${st.dark}" stroke-width="0.55"/>
                <path d="M14.8 30.8L18.8 34.5M33.2 30.8L29.2 34.5" stroke="#FFD700" stroke-width="2" stroke-linecap="round"/>
                <polygon points="24,16.8 29.6,20.4 29.6,27.6 24,31.2 18.4,27.6 18.4,20.4" fill="#FFF" stroke="${st.dark}" stroke-width="0.8" stroke-linejoin="round"/>
                <polygon points="24,18.8 27.8,21.3 27.8,26.7 24,29.2 20.2,26.7 20.2,21.3" fill="${st.color}" stroke="#FFD700" stroke-width="0.7"/>
                <polygon points="24,20.6 26.2,24 24,27.4 21.8,24" fill="#FFFBE0"/>`;
              break;

            case 16: { // 17. Chí Tôn (Phượng Hoàng Thái Dương — biến hóa trực tiếp trên Đế Miện & Ngọc Tâm theo Bậc 1/3 · 2/3 · 3/3)
              const halo = `<circle cx="24" cy="24" r="20.5" fill="none" stroke="#FFD700" stroke-width="${rankSub === 3 ? "1.6" : "1.2"}" stroke-dasharray="${rankSub === 1 ? "4 3.5" : rankSub === 2 ? "5 2" : "2.5 1.8"}" opacity="${rankSub === 1 ? "0.72" : "0.95"}"/>`;
              const innerRing = rankSub >= 2
                ? `<circle cx="24" cy="24" r="16.2" fill="none" stroke="#FFF3B0" stroke-width="0.85" stroke-opacity="${rankSub === 3 ? "0.8" : "0.45"}"/>`
                : "";

              // Đế miện trên đầu Phượng Hoàng tiến hóa từ 1 mũi nhọn (Bậc 1) -> 3 mũi (Bậc 2) -> Đế Miện 5 ngọn nạm ngọc (Bậc 3)
              const crest = rankSub === 1
                ? `<path d="M24 2.2L26.8 8.2L25.4 13.5H22.6L21.2 8.2Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1.1" stroke-linejoin="round"/>`
                : rankSub === 2
                  ? `<path d="M18.2 8.5L20 4L22.2 7.5L24 1.6L25.8 7.5L28 4L29.8 8.5L26 13.5H22Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1.1" stroke-linejoin="round"/>`
                  : `<path d="M15.5 9.2L17 4.8L19.6 7.8L21.5 3.2L24 0.8L26.5 3.2L28.4 7.8L31 4.8L32.5 9.2L26.5 13.5H21.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1.1" stroke-linejoin="round"/>
                     <circle cx="24" cy="6.2" r="1.15" fill="#E6192E" stroke="${st.dark}" stroke-width="0.45"/>`;

              const wings = `<path d="M24 14L20 18L11 9.5L1.5 6L6 15.5L1.5 17L8 23.5L4 26.5L13.5 29.8L19 27L20 35.5L14 42.5L20 40.8L24 49L28 40.8L34 42.5L28 35.5L29 27L34.5 29.8L44 26.5L40 23.5L46.5 17L42 15.5L46.5 6L37 9.5L28 18Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1.2" stroke-linejoin="round"/>`;
              const inner = `<path d="M24 16.8L18 20.8L10.2 15.2L14.8 22.8L20.2 24L24 39.2L27.8 24L33.2 22.8L37.8 15.2L30 20.8Z" fill="#FFFBE0" opacity="0.95"/>`;

              // Ngọc Tâm trên ngực Phượng Hoàng: 1 viên (Bậc 1) -> Khảm cánh ngọc (Bậc 2) -> Tam Ngọc Hoàng Gia rực sáng (Bậc 3)
              const coreGem = rankSub === 1
                ? `<polygon points="24,20.2 26.6,24.2 24,29.2 21.4,24.2" fill="#E6192E" stroke="${st.dark}" stroke-width="0.7"/>`
                : rankSub === 2
                  ? `<polygon points="24,19.8 26.8,24 24,29.4 21.2,24" fill="#E6192E" stroke="${st.dark}" stroke-width="0.7"/>
                     <polygon points="18.2,22.2 20.1,24 18.2,25.8 16.6,24" fill="#FF7B00" stroke="${st.dark}" stroke-width="0.55"/>
                     <polygon points="29.8,22.2 31.4,24 29.8,25.8 27.9,24" fill="#FF7B00" stroke="${st.dark}" stroke-width="0.55"/>`
                  : `<polygon points="24,19.2 27.2,24 24,30 20.8,24" fill="#E6192E" stroke="${st.dark}" stroke-width="0.75"/>
                     <polygon points="24,21.2 25.5,24 24,27.2 22.5,24" fill="#FFFBE0" opacity="0.85"/>
                     <polygon points="17.8,21.8 20,24 17.8,26.2 15.8,24" fill="#FF5500" stroke="${st.dark}" stroke-width="0.6"/>
                     <polygon points="30.2,21.8 32.2,24 30.2,26.2 28,24" fill="#FF5500" stroke="${st.dark}" stroke-width="0.6"/>
                     <path d="M24 32.5L25.4 35.5L24 38L22.6 35.5Z" fill="#E6192E"/>`;

              return `<svg viewBox="0 0 48 52" aria-hidden="true">
                <defs>
                  <linearGradient id="g_${uid}" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#FFFBE0"/>
                    <stop offset="45%" stop-color="#FFD700"/>
                    <stop offset="100%" stop-color="#FF5500"/>
                  </linearGradient>
                </defs>
                ${halo}
                ${innerRing}
                ${crest}
                ${wings}
                ${inner}
                ${coreGem}
                ${pipsSvg}
              </svg>`;
            }
          }

          return `<svg viewBox="0 0 48 52" aria-hidden="true">
            <defs>
              <linearGradient id="g_${uid}" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="${st.light}"/>
                <stop offset="50%" stop-color="${st.color}"/>
                <stop offset="100%" stop-color="${st.dark}"/>
              </linearGradient>
              <radialGradient id="ig_${uid}" cx="0.34" cy="0.26" r="0.82">
                <stop offset="0%" stop-color="#FFF" stop-opacity="0.44"/>
                <stop offset="52%" stop-color="#FFF" stop-opacity="0"/>
                <stop offset="100%" stop-color="#000" stop-opacity="0.36"/>
              </radialGradient>
            </defs>
            ${backDecor}
            ${topCrest}
            <path d="${SH}" fill="url(#g_${uid})"/>
            <path d="${SH_HALF}" fill="rgba(0,0,0,0.16)"/>
            <path d="${SH}" fill="none" stroke="${idx >= 13 ? "#FFD166" : st.dark}" stroke-width="1.35"/>
            <path d="${SH_IN}" fill="url(#ig_${uid})"/>
            <path d="${SH_IN}" fill="none" stroke="${st.light}" stroke-width="0.9" stroke-opacity="0.85"/>
            ${centerEmblem}
            ${pipsSvg}
          </svg>`;
        }

    const MILITARY_TITLES = [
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

    const LEVELS = MILITARY_TITLES.flatMap((t, titleIdx) => {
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

    function renderRankGallery() {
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
            ${galleryPreview(tier, titleIdx)}
            <div class="gallery-row">${itemsHtml}</div>
          </div>
        `;
      }).join("");
    }

    // Đồng = Thường (+10) để công bằng; mỗi mức sau tăng dần ~1,45 lần
    const RANK_XP = [10, 15, 20, 30, 45, 60];
    // Thói quen không phân cấp nhưng khó/quan trọng: chọn độ khó
    const DIFF_NAMES = ["Thường", "Khó", "Rất khó"];
    const DIFF_XP = [20, 30, 45];   // Thường = Vàng, Khó = Kim Cương, Rất khó = Cao Thủ

    function habitStartKey(h) {
      const validDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
      const firstLog = Object.keys(h.logs || {}).sort()[0];
      return (validDate(h.startDate) && h.startDate) ||
        (validDate(h.createdAt) && h.createdAt) ||
        firstLog ||
        tk;
    }

    function getLevelAt(lvIdx) {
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

    function maxLvIndexForXp(xp) {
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

    function calcCareer() {
      if (!H.length) {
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
      H.forEach(h => {
        const startKey = habitStartKey(h);
        habitStarts.set(h.id, startKey);
        if (startKey < minKey) minKey = startKey;
      });
      Object.keys(globalRest).forEach(k => { if (k < minKey) minKey = k; });
      if (careerStartKey && careerStartKey > minKey) minKey = careerStartKey;

      let xp = 0;
      let merit = 80;
      let unlockedIdx = 0;
      let prevMissedAll = false;
      const streakMaps = new Map(H.map(h => [h.id, streakByDay(h)]));

      let d = new Date(minKey + "T00:00:00");
      while (d <= today) {
        const k = key(d);
        if (globalRest[k]) {
          prevMissedAll = false;
          d = add(d, 1);
          continue;
        }
        const isPast = k < tk;
        let active = 0, doneCount = 0, baseGain = 0;

        H.forEach(h => {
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
          if (isFrozen(h, k) && !done) return;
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

    const bestRank = h => Math.max(0, ...Object.values(h.logs).map(l => (!l.frozen && l.rank) ? l.rank : 0));

    // ---- Toast & Hiệu ứng ----
    let tt;
    function toast(m, actionLabel, onAction, duration = 2500) {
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

    function burst(r, col) {
      if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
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

    // ---- Render Thẻ Thói Quen Hôm Nay (Compact) ----
    function card(h, canMoveUp, canMoveDown) {
      const s = calc(h);
      const rk = h.type === "ranked";
      const tdDone = isDone(h, tk);
      const tdFrz = isFrozen(h, tk);
      const isFrzToday = !!h.logs[tk]?.frozen;
      const frzCheck = canFreeze(h, tk);
      const canToggleFreeze = isFrzToday || frzCheck.ok;
      const frzTitle = isFrzToday ? "Bỏ tạm nghỉ" : (canToggleFreeze ? "Tạm nghỉ" : frzCheck.msg);
      const crit = Array.isArray(h.criteria) ? h.criteria : ["", "", "", "", "", ""];
      const safeIcon = escapeHtml(h.icon || "✨");
      const stamp = h.type !== "ranked" && h.difficulty === 3 ? '<span class="diff-stamp" title="Rất khó · tương ứng Cao Thủ">CAO THỦ</span>' : "";

      const cells = week.map((d, i) => {
        const k = key(d);
        const done = isDone(h, k);
        const frz = isFrozen(h, k) && !done;
        const sched = isScheduled(h, d);
        const ed = k <= tk && sched;
        const missedYest = k === yk && sched && s.missed;
        const cls = [
          "day",
          done && "on",
          frz && "frz",
          ed && "ed",
          !sched && "off-sched",
          k === tk && "now",
          missedYest && "missed-yest",
          last === h.id + k && "pop"
        ].filter(Boolean).join(" ");

        const dotInner = done ? (rk ? sh(h.logs[k].rank) : "✓") : (frz ? FROST : "");
        const dayTitle = !sched
          ? `${DAYS[i]} · Ngày nghỉ theo lịch`
          : missedYest
            ? "Hôm qua bỏ lỡ — làm lại hôm nay để giữ đà!"
            : `${DAYS[i]} (${d.getDate()}/${d.getMonth() + 1})`;
        return `<button class="${cls}" data-h="${h.id}" data-k="${k}" ${ed ? "" : "disabled"} aria-label="${DAYS[i]} ngày ${d.getDate()}${!sched ? " (ngày nghỉ theo lịch)" : missedYest ? " (hôm qua bỏ lỡ)" : ""}" title="${dayTitle}">
          <span class="dot${rk && done ? " s" : ""}">${dotInner}</span>
          <span class="dn">${DAYS[i]}</span>
        </button>`;
      }).join("");

      let weekEditor = "";
      const wkK = wkSel[h.id];
      if (rk && wkK) {
        const wkDone = isDone(h, wkK);
        const wkLabel = `${wkK.slice(8, 10)}/${wkK.slice(5, 7)}/${wkK.slice(0, 4)}`;
        const pos = wkPos[h.id];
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
      const activeRank = (todayLog && !todayLog.frozen) ? todayLog.rank : 0;
      const activeCrit = activeRank && crit[activeRank - 1] ? crit[activeRank - 1] : "";

      const act = rk
        ? `<button class="big sq rank-open${tdDone ? " on-rank" : ""}" type="button" data-h="${h.id}" data-rankopen="1" aria-haspopup="dialog" aria-label="Chọn Quân công hôm nay">${tdDone ? sh(h.logs[tk].rank) : EMPTY}</button>`
        : `<button class="big${tdDone ? " on" : ""}" data-h="${h.id}" data-big="1" aria-pressed="${tdDone}" aria-label="Hoàn thành hôm nay">✓</button>`;

      const eqDays = s.cur;
      const ft = flameTier(eqDays);
      const wk = isWeekly(h) ? weekStats(h, today) : null;
      const wkPill = wk ? `<span class="wk-prog${wk.met ? " met" : ""}" title="Tuần này: ${wk.count}/${wk.target} lần" data-tip="Thói quen theo tuần: đã tích ${wk.count}/${wk.target} lần tuần này, không cần cố định thứ.">${wk.count}/${wk.target}</span>` : "";
      const flCls = tdFrz && !tdDone ? "fl frz" : (s.cur ? `fl lit ft${ft}${tdDone ? " hot" : ""}` : "fl");
      const flIcon = tdFrz && !tdDone ? FROST : flameSvg(ft || 1);
      const flTitle = `Chuỗi hiện tại ${s.cur} ngày${FLAME_NAMES[ft] ? " · " + FLAME_NAMES[ft] : ""}${FLAME_BONUS[ft] ? " · Thưởng " + bonusTxt(ft) + " Quân công" : ""} · Kỷ lục ${s.best}`;

      return `<section class="card habit-card${tdDone ? " done" : (tdFrz ? " frozen" : "")}" data-habit-id="${h.id}">
        <div class="top">
          <div class="ico drag-handle" data-drag-handle="1" title="Nhấn giữ để đổi vị trí">${safeIcon}</div>
          <div class="meta drag-handle" data-drag-handle="1" title="Nhấn giữ để đổi vị trí">
            <div class="name-row">
              <div class="name">${h.name}</div>
              ${h.time ? `<span class="time-tag" title="Giờ thực hiện">${h.time}</span>` : ""}
              <span class="${flCls}" title="${flTitle}" data-tip="${flTitle}. Tích thói quen mỗi ngày để giữ chuỗi."><span>${flIcon}</span>${s.cur}</span>
              ${wkPill}
            </div>
          </div>
          ${stamp}
          <div class="card-controls">
            ${act}
            <details class="habit-menu">
              <summary aria-label="Thao tác thói quen" title="Thao tác">⋮</summary>
              <div class="habit-menu-items">
                <button class="action-icon-btn${isFrzToday ? " on" : ""}" data-h="${h.id}" data-frz="1" title="${frzTitle}" aria-label="${frzTitle}" ${canToggleFreeze ? "" : "disabled"}>❄️</button>
                <button class="action-icon-btn" data-h="${h.id}" data-edit="1" title="Chỉnh sửa thói quen" aria-label="Chỉnh sửa thói quen">✏️</button>
                <button class="action-icon-btn" data-h="${h.id}" data-del="1" title="Xóa thói quen" aria-label="Xóa thói quen">🗑️</button>
              </div>
            </details>
          </div>
        </div>
        <div class="week">${cells}</div>
        ${activeCrit ? `<div class="today-criterion"><span>Hôm nay</span><b>${escapeHtml(activeCrit)}</b></div>` : ""}
        ${weekEditor}
      </section>`;
    }

    // ---- Render Tab Thống Kê & Heatmap ----
    // ---- Tab Thống kê: tổng quan trước, chi tiết khi cần ----
    let statMo = 0;        // 0 = tháng này, -1 = tháng trước…
    let statOpen = null;   // thói quen đang mở chi tiết (mỗi lần chỉ mở một)
    const WD_FULL = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];

    function monthInfo(off) {
      const first = new Date(today.getFullYear(), today.getMonth() + off, 1);
      const y = first.getFullYear(), mo = first.getMonth();
      const dim = new Date(y, mo + 1, 0).getDate();
      return { y, mo, dim, first, upto: off === 0 ? today.getDate() : dim };
    }

    // Tổng hợp mọi thói quen trong một tháng (ngày hôm nay chưa xong thì chưa tính là bỏ lỡ)
    function monthAgg(off) {
      const m = monthInfo(off);
      const starts = new Map(H.map(h => [h.id, habitStartKey(h)]));
      const days = [];
      const wd = Array.from({ length: 7 }, () => ({ d: 0, a: 0 }));
      let done = 0, due = 0, perfect = 0;
      for (let dd = 1; dd <= m.upto; dd++) {
        const dt = new Date(m.y, m.mo, dd), k = key(dt);
        let a = 0, x = 0, fz = 0;
        if (!globalRest[k]) {
          H.forEach(h => {
            if (k < starts.get(h.id)) return;
            const dn = isDone(h, k);
            if (isWeekly(h)) { if (dn) { a++; x++; } return; }
            if (!isScheduled(h, dt)) return;
            if (!dn && isFrozen(h, k)) { fz++; return; }
            if (!dn && k === tk) return;
            a++;
            if (dn) x++;
          });
        }
        days[dd] = { a, x, fz, rest: !!globalRest[k] };
        done += x; due += a;
        if (a > 0 && x === a) perfect++;
        const w = (dt.getDay() + 6) % 7;
        wd[w].d += x; wd[w].a += a;
      }
      return { m, days, wd, done, due, perfect, rate: due ? done / due : null };
    }

    // Số liệu một thói quen trong một tháng
    function habitMonth(h, off) {
      const m = monthInfo(off), start = habitStartKey(h), rk = h.type === "ranked";
      let done = 0, due = 0, best = 0, elapsed = 0;
      for (let dd = 1; dd <= m.upto; dd++) {
        const dt = new Date(m.y, m.mo, dd), k = key(dt);
        const dn = isDone(h, k);
        if (dn) { done++; if (rk) best = Math.max(best, h.logs[k].rank || 0); }
        if (k < start || globalRest[k]) continue;
        elapsed++;
        if (isWeekly(h) || !isScheduled(h, dt)) continue;
        if (!dn && (isFrozen(h, k) || k === tk)) continue;
        due++;
      }
      if (isWeekly(h)) due = elapsed ? Math.max(1, Math.round((h.weekly * elapsed) / 7)) : 0;
      return { done, due, best, rate: due ? Math.min(1, done / due) : null };
    }

    function renderStats() {
      const el = $("stats");
      if (!H.length) { el.innerHTML = '<p class="hint">Chưa có dữ liệu thống kê.</p>'; return; }

      // Giới hạn lùi tháng: không lùi quá tháng bắt đầu sớm nhất
      const earliest = H.map(habitStartKey).sort()[0] || tk;
      const idxOf = (y, mo) => y * 12 + mo;
      const eIdx = idxOf(+earliest.slice(0, 4), +earliest.slice(5, 7) - 1);
      statMo = Math.min(0, statMo);
      const cur = monthInfo(statMo);
      while (statMo < 0 && idxOf(cur.y, cur.mo) < eIdx) { statMo++; return renderStats(); }
      const canPrev = idxOf(monthInfo(statMo - 1).y, monthInfo(statMo - 1).mo) >= eIdx && statMo > -24;
      const agg = monthAgg(statMo), prevAgg = monthAgg(statMo - 1);
      const pct = r => (r == null ? "–" : Math.round(r * 100) + "%");

      // --- Lịch tổng quan: ô ngày đậm nhạt theo tỉ lệ hoàn thành ---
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
            <button type="button" class="nav-btn" data-statmo="1" aria-label="Tháng sau" ${statMo >= 0 ? "disabled" : ""}>›</button>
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

      // --- Mỗi thói quen một hàng gọn ---
      const rows = H.map(h => {
        const mCur = habitMonth(h, statMo), mPrev = habitMonth(h, statMo - 1);
        const delta = mCur.rate != null && mPrev.rate != null && mPrev.due >= 3 ? Math.round((mCur.rate - mPrev.rate) * 100) : null;
        return { h, mCur, delta };
      }).sort((a, b) => {
        const ra = a.mCur.rate ?? 2, rb = b.mCur.rate ?? 2;   // chưa có dữ liệu xuống cuối
        return ra - rb || (a.delta ?? 0) - (b.delta ?? 0);
      });

      // --- Nhận xét ngắn ---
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

      const rowsHtml = rows.map(({ h, mCur, delta }) => {
        const rk = h.type === "ranked";
        const open = statOpen === h.id;
        const rate = mCur.rate;
        const tone = rate == null ? "na" : rate >= 0.85 ? "hi" : rate >= 0.6 ? "mid" : "lo";
        const dHtml = delta == null ? "" : `<span class="srow-d ${delta >= 2 ? "up" : delta <= -2 ? "down" : "flat"}">${delta >= 2 ? "▲" : delta <= -2 ? "▼" : "≈"}${Math.abs(delta) >= 2 ? Math.abs(delta) : ""}</span>`;

        // dải 28 ngày gần nhất tính tới cuối tháng đang xem
        const endD = new Date(cur.y, cur.mo, cur.upto);
        const start = habitStartKey(h);
        let strip = "";
        for (let i = 27; i >= 0; i--) {
          const dt = add(endD, -i), k = key(dt);
          const dn = isDone(h, k);
          let cls = "n";
          if (dn) cls = rk ? "on rk" : "on tk";
          else if (isFrozen(h, k)) cls = "frz";
          else if (k >= start && k < tk && !isWeekly(h) && isScheduled(h, dt) && !globalRest[k]) cls = "miss";
          const col = dn && rk ? `var(--r${h.logs[k].rank || 1})` : "";
          strip += `<i class="sd ${cls}"${col ? ` style="--c:${col}"` : ""}></i>`;
        }

        let detail = "";
        if (open) {
          const s = calc(h);
          const selK = hmSel[h.id];
          let hc = "";
          for (let b = 0; b < lead; b++) hc += '<span class="f-blank"></span>';
          for (let dd = 1; dd <= cur.dim; dd++) {
            const d = new Date(cur.y, cur.mo, dd), k = key(d);
            if (k > tk) { hc += '<button class="f" disabled></button>'; continue; }
            const done = isDone(h, k), frz = isFrozen(h, k) && !done;
            const rVal = done && rk ? h.logs[k].rank : 0;
            const col = done ? (rk ? `var(--r${rVal})` : "var(--tick)") : "";
            const cls = [done && "on", rVal && "rk-cell", done && !rk && "tk-cell", frz && "frz", selK === k && "sel-hm"].filter(Boolean).join(" ");
            const inner = rVal ? `<span class="hm-d">${dd}</span>${sh(rVal)}` : (frz ? `<span class="hm-d">${dd}</span>${FROST}` : (done ? `<span class="hm-d">${dd}</span><i class="tk-mark">✓</i>` : dd));
            hc += `<button class="${cls}" data-h="${h.id}" data-hmk="${k}" style="--c:${col}" title="${k}${frz ? " · Ngày nghỉ" : ""}">${inner}</button>`;
          }
          let editor = "";
          if (selK) {
            const done = isDone(h, selK), frz = isFrozen(h, selK) && !done;
            const labelDate = `${selK.slice(8, 10)}/${selK.slice(5, 7)}/${selK.slice(0, 4)}`;
            const statusTxt = done ? (rk ? `Đạt Quân công ${RANKS[h.logs[selK].rank - 1]}` : "Đã hoàn thành") : (frz ? "Đang đóng băng (❄️)" : "Chưa hoàn thành");
            const fz = !h.logs[selK]?.frozen && !canFreeze(h, selK).ok;
            editor = `<div class="hm-editor">
              <div class="hme-top">
                <div class="hme-date"><b>Ngày ${labelDate}</b><span>${statusTxt}</span></div>
                <button class="mbtn" data-h="${h.id}" data-hmclose="1" aria-label="Đóng">✕</button>
              </div>
              <div class="hme-actions">
                ${!rk ? `<button class="opt${done ? " on" : ""}" data-h="${h.id}" data-hmtoggle="${selK}">${done ? "Bỏ tick" : "✓ Tick bù"}</button>` : ""}
                <button class="opt${h.logs[selK]?.frozen ? " on" : ""}${fz ? " blocked" : ""}" data-h="${h.id}" data-hmfrz="${selK}" title="${fz ? escapeHtml(canFreeze(h, selK).msg) : "Nghỉ ngày này"}">❄️ Nghỉ</button>
              </div>
              ${rk ? `<div class="hm-ranks">${RANKS.map((r, i) => {
                const on = done && h.logs[selK].rank === i + 1;
                return `<button class="hme-rk${on ? " on" : ""}" data-h="${h.id}" data-hmrank="${selK}:${i + 1}">${sh(i + 1)}<b>${r}</b><small>+${RANK_XP[i]}</small></button>`;
              }).join("")}</div>` : ""}
            </div>`;
          }
          detail = `<div class="srow-detail">
            <div class="hm-page">
              <div class="hm-title"><b>Chạm ô ngày để xem hoặc tick bù</b><span>${mCur.done}/${cur.upto} ngày</span></div>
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
            <span class="srow-name"><span class="srow-nm">${escapeHtml(h.name)}</span><span class="srow-kind ${rk ? "rk" : "tk"}">${rk ? "RANK" : "TICK"}</span>${h.type !== "ranked" && h.difficulty === 3 ? '<span class="diff-stamp mini" title="Rất khó · Cao Thủ">CAO THỦ</span>' : ""}</span>
            <span class="srow-rate ${tone}">${pct(rate)}</span>
            ${dHtml || '<span class="srow-d none"></span>'}
            <i class="srow-chev" aria-hidden="true">›</i>
            <span class="srow-strip" aria-hidden="true">${strip}</span>
          </button>
          ${detail}
        </section>`;
      }).join("");

      el.innerHTML = `${overview}${insHtml}<div class="srow-list"><div class="srow-cap">Cần chú ý nhất ở trên · 28 ngày gần nhất</div><div class="srow-legend"><span><i class="sd on tk"></i>Tick thường</span><span><i class="sd on rk" style="--c:var(--r3)"></i>Rank (màu = mức)</span><span><i class="sd frz"></i>Nghỉ</span><span><i class="sd miss"></i>Bỏ lỡ</span></div>${rowsHtml}</div>`;
    }

    function hmLeft(p, idx) {
      const c = p.children[idx];
      return c ? c.offsetLeft - p.children[0].offsetLeft : 0;
    }
    // Vuốt giữa các tháng: cập nhật tab tháng đang xem
    $("stats").addEventListener("scroll", e => {
      const p = e.target;
      if (!p.classList || !p.classList.contains("hm-pager")) return;
      const step = p.children[1] ? p.children[1].offsetLeft - p.children[0].offsetLeft : p.clientWidth;
      const idx = Math.max(0, Math.min(2, Math.round(p.scrollLeft / Math.max(1, step))));
      hmPage[p.dataset.pager] = idx;
      const tabs = p.parentElement.querySelectorAll(".hm-tab");
      tabs.forEach((t, i) => t.classList.toggle("on", i === idx));
    }, true);

    // ---- Họa tiết tăng dần theo cấp (form 0–6 = 7 nhóm huy hiệu). Toàn bộ là SVG/CSS tĩnh ----
    // ---- Linh vật vẽ tay dạng huy hiệu hình học (SVG tĩnh, đối xứng). Mỗi nhóm cấp một linh vật ----
    const EMBLEM_NAMES = ["", "Sói", "Đại bàng", "Hổ", "Sư tử", "Nai", "Voi chiến"];

    function embSym(inner) {
      return `<g>${inner}</g><g transform="translate(200 0) scale(-1 1)">${inner}</g>`;
    }

    function embPoly(cls, pts, extra) {
      return `<polygon class="${cls}" points="${pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ")}"${extra || ""}/>`;
    }

    function embBlade(sx, sy, a, L, w, cls) {
      const r = a * Math.PI / 180;
      const dx = -Math.cos(r), dy = -Math.sin(r);
      const px = -dy, py = dx;
      const m1 = [sx + dx * L * 0.55 + px * w, sy + dy * L * 0.55 + py * w];
      const m2 = [sx + dx * L * 0.55 - px * w, sy + dy * L * 0.55 - py * w];
      return embPoly(cls, [[sx, sy], m1, [sx + dx * L, sy + dy * L], m2]);
    }

    function embWing(sx, sy, scale) {
      const k = scale || 1;
      const big = [[4, 84], [18, 88], [32, 84], [46, 76], [60, 66], [74, 54]];
      let out = "";
      big.forEach(([a, L]) => { out += embBlade(sx, sy, a, L * k, 8 * k, "b1"); });
      big.forEach(([a, L]) => { out += embBlade(sx, sy, a + 7, L * 0.58 * k, 6 * k, "b2"); });
      return out;
    }

    function embSpikes(n, r0, r1, phase, cls) {
      let out = "";
      for (let i = 0; i < n; i++) {
        const c = (i + phase) / n * Math.PI * 2;
        const h = Math.PI / n * 0.92;
        const P = (r, a) => [100 + r * Math.sin(a), 100 - r * Math.cos(a)];
        out += embPoly(cls, [P(r0, c - h), P(r1, c), P(r0, c + h)]);
      }
      return out;
    }

    function embWolf() {
      const half =
        embPoly("b1", [[100, 48], [88, 52], [56, 26], [62, 70], [40, 88], [52, 92], [36, 112], [54, 112], [44, 134], [66, 128], [60, 152], [82, 146], [100, 174]]) +
        embPoly("b2", [[62, 70], [56, 26], [74, 40], [76, 58]]) +
        embPoly("b3", [[66, 62], [62, 38], [72, 46]]) +
        embPoly("b2", [[100, 48], [88, 52], [80, 80], [100, 88]]) +
        embPoly("b2", [[62, 70], [76, 58], [80, 80], [70, 90]]) +
        embPoly("b3", [[100, 100], [86, 106], [78, 130], [92, 152], [100, 156]]) +
        embPoly("b2", [[70, 92], [88, 98], [85, 105], [68, 99]]) +
        embPoly("b3", [[72, 94], [86, 98], [84, 101], [71, 97]]) +
        embPoly("b2", [[100, 114], [88, 112], [100, 130]]) +
        `<path class="bl" d="M100 130V146M100 146L88 152"/>`;
      return embSym(half);
    }

    function embEagle() {
      const wing = [[2, 92], [14, 94], [26, 92], [38, 86], [50, 78], [62, 68], [74, 56]];
      let w = "";
      wing.forEach(([a, L]) => { w += embBlade(92, 98, a, L, 9, "b1"); });
      wing.forEach(([a, L]) => { w += embBlade(92, 98, a + 6, L * 0.56, 7, "b2"); });
      const tail = embPoly("b2", [[100, 142], [92, 178], [100, 198], [108, 178]]) +
        embSym(embPoly("b1", [[96, 142], [80, 172], [82, 190], [94, 172]]));
      const body = embPoly("b1", [[100, 62], [122, 96], [114, 144], [100, 162], [86, 144], [78, 96]]) +
        embPoly("b2", [[100, 78], [112, 98], [107, 138], [100, 148], [93, 138], [88, 98]]) +
        embPoly("b3", [[100, 98], [105, 112], [100, 124], [95, 112]]);
      const head = embPoly("b1", [[100, 34], [115, 46], [113, 68], [100, 80], [87, 68], [85, 46]]) +
        embPoly("b3", [[92, 58], [108, 58], [100, 86]]) +
        embPoly("b2", [[96, 61], [104, 61], [100, 74]]) +
        embPoly("b2", [[87, 48], [98, 53], [90, 58]]) + embPoly("b2", [[113, 48], [102, 53], [110, 58]]);
      return embSym(w) + tail + body + head;
    }

    function embLion(withEars) {
      const mane = embSpikes(20, 62, 98, 0, "b2") + embSpikes(20, 54, 80, 0.5, "b1");
      const half =
        embPoly("b3", [[100, 54], [76, 62], [58, 84], [56, 110], [70, 134], [88, 148], [100, 152]]) +
        embPoly("b1", [[100, 54], [76, 62], [70, 80], [100, 86]]) +
        embPoly("b1", [[100, 100], [84, 114], [82, 138], [100, 148]]) +
        embPoly("b2", [[74, 92], [90, 97], [88, 103], [72, 99]]) +
        embPoly("b2", [[100, 112], [88, 112], [100, 128]]) +
        `<path class="bl" d="M100 128V140M100 140L90 146"/>`;
      const ears = withEars ? embSym(embPoly("b3", [[60, 66], [50, 44], [74, 58]])) : "";
      return mane + ears + embSym(half);
    }

    function embLaurel() {
      let out = "";
      const leaf = (phi, off, cls) => {
        const R = 88, r = phi * Math.PI / 180;
        const x = 100 + R * Math.sin(r), y = 100 - R * Math.cos(r);
        return `<path class="${cls}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${phi + off})" d="M0 0Q9 -6 20 0Q9 6 0 0Z"/>`;
      };
      for (let phi = -165; phi <= -35; phi += 13) {
        out += leaf(phi, -28, "b1") + leaf(phi, 28, "b2");
      }
      return embSym(out);
    }

    function embCrown() {
      return embPoly("b3", [[76, 40], [80, 14], [91, 28], [100, 6], [109, 28], [120, 14], [124, 40]]) +
        embPoly("b1", [[76, 40], [124, 40], [122, 48], [78, 48]]) +
        `<circle class="b2" cx="100" cy="43.5" r="2.4"/>`;
    }

    function embRays() {
      let out = "";
      for (let i = 0; i < 32; i++) {
        const a = i / 32 * Math.PI * 2, h = 0.05;
        const P = (r, t) => [100 + r * Math.sin(t), 100 - r * Math.cos(t)];
        out += embPoly("b3", [P(80, a - h), P(99, a), P(80, a + h)], ' opacity=".7"');
      }
      return out;
    }

    function embMedal(rings) {
      let out = `<circle class="ml" cx="100" cy="100" r="97" fill="none" stroke-width="1.6"/>`;
      if (rings >= 2) out += `<circle class="ml" cx="100" cy="100" r="91" fill="none" stroke-width="3" stroke-dasharray="1 6.1" stroke-linecap="round"/>`;
      if (rings >= 3) out += `<circle class="ml" cx="100" cy="100" r="86" fill="none" stroke-width="1"/>`;
      return out;
    }

    function embTiger() {
      const half =
        `<circle class="b1" cx="62" cy="52" r="15"/><circle class="b3" cx="62" cy="52" r="8"/>` +
        embPoly("b1", [[100, 50], [78, 54], [60, 68], [46, 90], [40, 114], [48, 134], [62, 148], [80, 160], [100, 168]]) +
        embPoly("b1", [[46, 90], [28, 102], [44, 110]]) +
        embPoly("b1", [[40, 114], [24, 130], [44, 130]]) +
        embPoly("b1", [[48, 134], [36, 152], [58, 144]]) +
        embPoly("b2", [[100, 56], [93, 62], [100, 78]]) +
        embPoly("b2", [[84, 58], [92, 76], [78, 70]]) +
        embPoly("b2", [[68, 66], [82, 82], [66, 80]]) +
        embPoly("b2", [[46, 96], [64, 104], [46, 110]]) +
        embPoly("b2", [[44, 118], [62, 122], [44, 130]]) +
        embPoly("b3", [[100, 112], [86, 114], [78, 130], [86, 146], [100, 152]]) +
        embPoly("b3", [[66, 92], [88, 96], [86, 105], [70, 103]]) +
        embPoly("b2", [[75, 95], [82, 96.5], [80, 103], [76, 102]]) +
        embPoly("b2", [[100, 110], [90, 112], [100, 124]]) +
        `<path class="bl" d="M100 124V138M100 138L90 146"/>`;
      return embSym(half);
    }

    function embStag() {
      const antler =
        `<path class="ba" d="M84 62Q60 56 54 34Q52 20 60 6"/>` +
        `<path class="ba" d="M68 55Q54 54 44 40"/>` +
        `<path class="ba" d="M58 36Q46 33 38 21"/>` +
        `<path class="ba" d="M55.5 21Q47 14 46 5"/>` +
        `<path class="ba" d="M76 60Q70 48 72 38"/>`;
      const half =
        antler +
        embPoly("b1", [[74, 82], [38, 74], [46, 96], [76, 100]]) +
        embPoly("b3", [[70, 84], [48, 80], [54, 94], [72, 96]]) +
        embPoly("b1", [[100, 62], [84, 68], [74, 90], [76, 120], [88, 146], [100, 176]]) +
        embPoly("b2", [[100, 62], [84, 68], [80, 84], [100, 92]]) +
        embPoly("b3", [[100, 126], [88, 134], [90, 158], [100, 172]]) +
        embPoly("b2", [[76, 96], [90, 100], [88, 106], [75, 102]]) +
        embPoly("b2", [[92, 158], [108, 158], [100, 172]]);
      return embSym(half);
    }

    function embElephant() {
      const half =
        `<path class="b1" d="M72 56Q22 28 14 84Q10 130 56 142Q76 132 78 100Z"/>` +
        `<path class="b3" d="M70 68Q38 52 28 86Q26 120 56 130Q70 122 72 98Z" opacity=".55"/>` +
        `<path class="b1" d="M100 30Q72 32 68 64Q66 98 82 122L100 130Z"/>` +
        `<path class="b2" d="M100 44Q84 46 82 64Q84 76 100 84Z"/>` +
        `<path class="b3" d="M100 30L92 40L100 50Z"/>` +
        `<path class="b1" d="M100 118L86 120Q88 150 94 178L100 182Z"/>` +
        `<path class="b2" d="M92 132H100M92 146H100M94 160H100"/>` +
        `<path class="ba" d="M80 124Q56 152 40 120"/>` +
        embPoly("b2", [[76, 92], [86, 94], [80, 100]]);
      return embSym(half);
    }

    function emblemSvg(f) {
      if (f < 1) return "";
      const at = (inner, s, cy) => `<g transform="translate(100 ${cy}) scale(${s}) translate(-100 -100)">${inner}</g>`;
      let body = "";
      if (f === 1) body = embMedal(1) + at(embWolf(), 0.9, 100);
      else if (f === 2) body = embMedal(2) + at(embEagle(), 0.92, 102);
      else if (f === 3) body = embMedal(2) + at(embTiger(), 0.92, 100);
      else if (f === 4) body = embMedal(3) + at(embLion(false), 0.86, 100);
      else if (f === 5) body = embMedal(2) + at(embStag(), 0.98, 102);
      else body = embRays() + embMedal(3) + at(embElephant(), 0.86, 102);
      return `<svg class="emb-svg" viewBox="0 0 200 200" aria-hidden="true">${body}</svg>`;
    }

    function formOfTitle(i) {
      return i < 3 ? 0 : i < 5 ? 1 : i < 8 ? 2 : i < 12 ? 3 : i < 14 ? 4 : i < 16 ? 5 : 6;
    }

    function cornerSvg(f) {
      const p = [`<path class="o1" stroke-width="2" d="M3 17V8Q3 3 8 3H17"/>`];
      if (f >= 1) p.push(`<path class="o1" stroke-width="1" opacity=".65" d="M8 21V13Q8 8 13 8H21"/>`);
      if (f >= 2) p.push(`<path class="f2" d="M3 0.8L5.2 3L3 5.2L0.8 3Z"/><circle class="f2" cx="21" cy="3" r="1.4"/><circle class="f2" cx="3" cy="21" r="1.4"/>`);
      if (f >= 3) p.push(`<path class="o2" stroke-width="1.2" d="M24 3Q30 3 32 8M3 24Q3 30 8 32"/><path class="f1" opacity=".8" d="M13 10.5L15.5 13L13 15.5L10.5 13Z"/>`);
      if (f >= 4) p.push(`<path class="o1" stroke-width="2" d="M3 30V37M30 3H37"/><path class="o2" stroke-width="1.2" d="M17 3L19 7M3 17L7 19"/>`);
      if (f >= 5) p.push(`<circle class="f2" cx="37" cy="3" r="1.8"/><circle class="f2" cx="3" cy="37" r="1.8"/><path class="o1" stroke-width="1" opacity=".5" d="M16 16L27 27"/>`);
      if (f >= 6) p.push(`<path class="f2" d="M13 6.5L14.7 11.3L19.5 13L14.7 14.7L13 19.5L11.3 14.7L6.5 13L11.3 11.3Z"/>`);
      return `<svg class="orn-svg" viewBox="0 0 40 40" aria-hidden="true">${p.join("")}</svg>`;
    }

    function crownSvg(f) {
      if (f < 3) return "";
      const p = [];
      p.push(`<path class="o1" stroke-width="1" opacity=".7" d="M8 9H38M52 9H82"/>`);
      if (f === 3) p.push(`<path class="f1" d="M45 3L50 9L45 15L40 9Z"/>`);
      if (f >= 4) p.push(`<path class="o2" stroke-width="1.2" d="M38 9Q28 3 12 7M52 9Q62 3 78 7"/><circle class="f2" cx="10" cy="7.5" r="1.5"/><circle class="f2" cx="80" cy="7.5" r="1.5"/>`);
      if (f === 4) p.push(`<path class="f1" d="M45 2L51 9L45 16L39 9Z"/><path class="f2" d="M45 6L48 9L45 12L42 9Z"/>`);
      if (f >= 5) p.push(`<path class="f2 o1" stroke-width="1" d="M35 15L37 6L41 10L45 3L49 10L53 6L55 15Z"/><circle class="f1" cx="45" cy="2.5" r="1.4"/>`);
      if (f >= 6) p.push(`<path class="f2" d="M20 9L22 6.5L24 9L22 11.5Z"/><path class="f2" d="M66 9L68 6.5L70 9L68 11.5Z"/><circle class="f1" cx="37" cy="5" r="1.2"/><circle class="f1" cx="53" cy="5" r="1.2"/>`);
      return `<svg class="hero-crown" viewBox="0 0 90 18" aria-hidden="true">${p.join("")}</svg>`;
    }

    function dividerSvg(f) {
      const p = [];
      if (f === 1) p.push(`<path class="o1" stroke-width="1.2" d="M35 2.5L39.5 7L35 11.5L30.5 7Z"/>`);
      if (f === 2) p.push(`<path class="f1" d="M35 2L40 7L35 12L30 7Z"/><circle class="f2" cx="23" cy="7" r="1.5"/><circle class="f2" cx="47" cy="7" r="1.5"/>`);
      if (f === 3) p.push(`<path class="f1" d="M35 2L40 7L35 12L30 7Z"/><path class="o2" stroke-width="1.4" d="M17 3.5L21.5 7L17 10.5M53 3.5L48.5 7L53 10.5"/><circle class="f2" cx="26" cy="7" r="1.3"/><circle class="f2" cx="44" cy="7" r="1.3"/>`);
      if (f === 4) p.push(`<path class="f1" d="M35 1.5L41 7L35 12.5L29 7Z"/><path class="f2" d="M35 4.5L38 7L35 9.5L32 7Z"/><path class="o2" stroke-width="1.3" d="M27 7Q20 2 10 5M43 7Q50 2 60 5"/><circle class="f2" cx="9" cy="5" r="1.4"/><circle class="f2" cx="61" cy="5" r="1.4"/>`);
      if (f === 5) p.push(`<path class="f1" d="M35 1.5L41 7L35 12.5L29 7Z"/><path class="f2" d="M21 3.5L25 7L21 10.5L17 7Z"/><path class="f2" d="M49 3.5L53 7L49 10.5L45 7Z"/><path class="o2" stroke-width="1.2" d="M15 7Q10 3 4 5M55 7Q60 3 66 5"/>`);
      if (f >= 6) p.push(`<path class="f2" d="M35 0.5L37.2 4.8L41.5 7L37.2 9.2L35 13.5L32.8 9.2L28.5 7L32.8 4.8Z"/><path class="f1" d="M22 3.5L26 7L22 10.5L18 7Z"/><path class="f1" d="M48 3.5L52 7L48 10.5L44 7Z"/><circle class="f2" cx="12" cy="7" r="1.6"/><circle class="f2" cx="58" cy="7" r="1.6"/><path class="o2" stroke-width="1.2" d="M10 7Q6 3 1 5M60 7Q64 3 69 5"/>`);
      return p.length ? `<svg class="hero-div-mark" viewBox="0 0 70 14" aria-hidden="true">${p.join("")}</svg>` : "";
    }

    function laurelSvg(f) {
      const n = f >= 6 ? 8 : f >= 4 ? 7 : 6;
      const leaves = [];
      const pt = a => [32 + Math.cos(a) * 27, 37 + Math.sin(a) * 29];
      for (let i = 0; i < n; i++) {
        const deg = 112 + i * (128 / (n - 1));
        const a = deg * Math.PI / 180;
        const [x, y] = pt(a);
        const rot = deg + 90;
        const cls = i % 2 ? "f1" : "f2";
        leaves.push(`<ellipse class="${cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="2.3" ry="5.4" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`);
        leaves.push(`<ellipse class="${cls}" cx="${(64 - x).toFixed(1)}" cy="${y.toFixed(1)}" rx="2.3" ry="5.4" transform="rotate(${(-rot).toFixed(1)} ${(64 - x).toFixed(1)} ${y.toFixed(1)})"/>`);
      }
      const [x1, y1] = pt(112 * Math.PI / 180), [x2, y2] = pt(240 * Math.PI / 180);
      return `<svg class="crest-laurel" viewBox="0 0 64 74" aria-hidden="true"><path class="o1" stroke-width="1" opacity=".7" d="M${x1.toFixed(1)} ${y1.toFixed(1)}A27 29 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}M${(64 - x1).toFixed(1)} ${y1.toFixed(1)}A27 29 0 0 0 ${(64 - x2).toFixed(1)} ${y2.toFixed(1)}"/>${leaves.join("")}</svg>`;
    }

    function wingsSvg() {
      const w = `<path class="f2" opacity=".55" d="M58 25C46 9 22 8 3 14C15 17 24 20 30 24C22 24 12 27 6 33C20 31 30 30 36 32C30 34 22 38 18 44C32 40 46 38 58 37Z"/><path class="o1" stroke-width=".9" d="M58 25C46 9 22 8 3 14M30 24C36 22 46 22 56 27M36 32C42 31 50 31 57 33"/>`;
      return `<svg class="crest-wings" viewBox="0 0 120 52" aria-hidden="true">${w}<g transform="translate(120 0) scale(-1 1)">${w}</g></svg>`;
    }

    function crownMini() {
      return `<svg class="crest-crown" viewBox="0 0 36 20" aria-hidden="true"><path class="f2 o1" stroke-width="1" d="M3 17L5 6L12 11L18 3L24 11L31 6L33 17Z"/><path class="o1" stroke-width="1.4" d="M3 18.5H33"/><circle class="f1" cx="5" cy="5" r="1.7"/><circle class="f1" cx="18" cy="2.4" r="2"/><circle class="f1" cx="31" cy="5" r="1.7"/></svg>`;
    }

    function crestDeco(f) {
      if (f < 4) return "";
      return wingsSvg();
    }

    function starSvg() {
      return `<svg class="hero-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l2.9 6.4 7 .7-5.3 4.7 1.6 6.9L12 17.2 5.8 20.9l1.6-6.9L2.1 9.3l7-.7z"/></svg>`;
    }

    function heroDivider(f, sub) {
      const n = Math.max(1, Math.min(3, Number(sub) || 1));
      return `<div class="hero-div" role="img" aria-label="Bậc ${n} trên 3"><i></i><span class="hero-stars">${starSvg().repeat(n)}</span><i></i></div>`;
    }

    function heroOrnaments(f, titleIdx) {
      return `<div class="hero-ornaments" aria-hidden="true">
        ${f >= 2 ? '<i class="hrail l"></i><i class="hrail r"></i>' : ""}
        <span class="hc tl">${cornerSvg(f)}</span><span class="hc tr">${cornerSvg(f)}</span>
        <span class="hc bl">${cornerSvg(f)}</span><span class="hc br">${cornerSvg(f)}</span>
        <span class="hero-emblem">${emblemSvg(f)}</span>
      </div>`;
    }

    function galleryPreview(f, titleIdx) {
      return `<div class="gal-preview" aria-hidden="true">
        <span class="hc tl">${cornerSvg(f)}</span><span class="hc br">${cornerSvg(f)}</span>
        ${f >= 1 ? `<span class="gal-emblem">${emblemSvg(f)}</span>` : ""}
        <span class="gal-beast-name">${EMBLEM_NAMES[f] || "Binh sĩ · chưa có linh vật"}</span>
      </div>`;
    }

    // ---- Chủ đề màu theo danh hiệu (chỉ đổi data-attribute, màu nằm trong CSS) ----
    function titleIndexOf(info) {
      return Math.max(0, Math.min(MILITARY_TITLES.length - 1, Math.floor((info.lv - 1) / 3)));
    }

    function applyTitleTheme(info, rusted) {
      const root = document.documentElement;
      const idx = String(titleIndexOf(info));
      if (root.dataset.title !== idx) root.dataset.title = idx;
      const form = String(info.tier);
      if (root.dataset.form !== form) root.dataset.form = form;
      const sub = String(info.sub || 1);
      if (root.dataset.sub !== sub) root.dataset.sub = sub;
      if (rusted) root.dataset.rusted = "1";
      else delete root.dataset.rusted;
    }

    // ---- Render Toàn Bộ Giao Diện ----
    function render() {
      const settled = h => (isDone(h, tk) || (isWeekly(h) && weekStats(h, today).met)) && !holdIds.has(h.id);
      // Thứ tự gốc (bạn tự xếp) được giữ nguyên, lưu qua các ngày. Việc đã xong chỉ tạm xuống cuối khi hiển thị.
      const n = H.length;
      const scheduledToday = H.filter(h => isDue(h, today));
      const todayVisible = H.filter(h => isScheduled(h, today) || isDone(h, tk));
      const d = scheduledToday.filter(h => isDone(h, tk)).length;
      const frzCount = scheduledToday.filter(h => !isDone(h, tk) && isFrozen(h, tk)).length;
      const career0 = calcCareer();
      let { xp: x, merit, accused, rusted, promoLocked, multiplier, info } = career0;
      if (previewLv !== null) {
        // Chế độ xem thử: chỉ đổi cách hiển thị, không ghi vào dữ liệu thật
        info = getLevelAt(previewLv);
        x = Math.round((info.minXp + info.nextXp) / 2);
        rusted = false;
        promoLocked = false;
      }
      const hr = new Date().getHours();

      $("date").textContent = today.toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric" });
      $("hi").textContent = hr < 11 ? "Chào buổi sáng" : hr < 18 ? "Chào buổi chiều" : "Chào buổi tối";

      const gFrz = !!globalRest[tk];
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
        else if (scheduledToday.length === 0) heroTitle = "Hôm nay không có thói quen theo lịch";
        else if (d >= activeTotal) heroTitle = "Xong hết hôm nay. Giữ vững chuỗi nhé!";
        else heroTitle = `Còn ${activeTotal - d} việc nhỏ hôm nay`;
      }

      const isVictory = scheduledToday.length > 0 && activeTotal > 0 && d >= activeTotal && !gFrz;
      const medals = [];
      if (merit >= 85) medals.push({ icon: "🛡️", label: "Kỷ Luật Thép", tone: "ok", desc: "Điểm kỷ luật từ 85 trở lên (đang \"Vào guồng\", nhận ×1.25 Quân công)." });
      const bestStreak = H.reduce((max, h) => Math.max(max, calc(h).best), 0);
      if (bestStreak >= 7) {
        const streakLabel = bestStreak >= 30 ? "Bất Bại · 30N" : bestStreak >= 14 ? "Bất Bại · 14N" : "Bất Bại · 7N";
        medals.push({ icon: "🔥", label: streakLabel, tone: "fire", desc: `Có thói quen từng giữ chuỗi liên tiếp ${bestStreak} ngày (mốc 7 / 14 / 30 ngày).` });
      }
      const topRank = H.reduce((max, h) => h.type === "ranked" ? Math.max(max, bestRank(h)) : max, 0);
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

      heroEl.innerHTML = `
        ${heroOrnaments(info.tier, titleIndexOf(info))}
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
              <div class="lbl">${scheduledToday.length === 0 && n ? "Không có quân vụ theo lịch" : frzCount ? `❄️ ${frzCount} thói quen đang nghỉ` : "Quân vụ hôm nay"}</div>
            </div>
            ${isVictory ? `<button type="button" class="victory-stamp" data-medal="Đại Thắng: bạn đã hoàn thành toàn bộ thói quen theo lịch hôm nay." title="Hoàn thành toàn bộ thói quen hôm nay">ĐẠI THẮNG</button>` : ""}
          </div>
        </div>`;

      const todoBtn = $("todoFilterBtn");
      todoBtn.hidden = tab !== "today" || scheduledToday.length === 0;
      todoBtn.classList.toggle("on", onlyDone);
      const doneCount = scheduledToday.filter(h => isDone(h, tk)).length;
      todoBtn.textContent = onlyDone ? `Hoàn thành (${doneCount})` : "Hoàn thành";

      const visibleHabits = onlyDone
        ? todayVisible.filter(h => isScheduled(h, today) && isDone(h, tk))
        : todayVisible;
      const nowSlot = hr < 12 ? "morning" : hr < 18 ? "afternoon" : "evening";
      const hasSlots = visibleHabits.some(h => slotOf(h));
      // Trong mỗi khung giờ: việc chưa xong lên trước, rồi xếp theo giờ cụ thể (không đặt giờ thì giữ thứ tự tự xếp)
      const byTime = (a, b) => Number(settled(a)) - Number(settled(b)) || (a.time || "99:99").localeCompare(b.time || "99:99");
      const groups = hasSlots
        ? SLOTS.map(s => ({ s, items: visibleHabits.filter(h => slotOf(h) === s.id).sort(byTime) })).filter(g => g.items.length)
        : [{ s: null, items: visibleHabits.slice().sort(byTime) }];
      const cardsHtml = groups.map(g => {
        const head = g.s
          ? `<div class="slot-hd${g.s.id === nowSlot ? " now" : ""}"><span>${g.s.ic} ${g.s.nm}</span>${g.s.id === nowSlot ? "<i>Bây giờ</i>" : ""}<em>${g.items.filter(h => isDone(h, tk)).length}/${g.items.length}</em></div>`
          : "";
        return head + g.items.map((h, i) => card(
          h,
          i > 0 && isDone(g.items[i - 1], tk) === isDone(h, tk),
          i < g.items.length - 1 && isDone(g.items[i + 1], tk) === isDone(h, tk)
        )).join("");
      }).join("");

      // Thói quen không có lịch hôm nay: vẫn truy cập được để sửa nếu lỡ bấm nhầm
      const offToday = onlyDone ? [] : H.filter(h => !isScheduled(h, today) && !isDone(h, tk));
      const offHtml = offToday.length
        ? `<div class="off-wrap${showOff ? " open" : ""}">
            <button type="button" class="off-toggle" data-offtoggle="1" aria-expanded="${showOff}">
              <span>📅 Không có lịch hôm nay</span><em>${offToday.length}</em><i aria-hidden="true">›</i>
            </button>
            ${showOff ? offToday.map(h => card(h, false, false).replace('class="card habit-card', 'class="card habit-card off-today')).join("") : ""}
          </div>`
        : "";

      $("list").innerHTML = n
        ? ((visibleHabits.length
          ? cardsHtml
          : scheduledToday.length === 0
            ? (offToday.length ? "" : '<p class="hint">Hôm nay không có thói quen theo lịch.</p>')
            : (onlyDone ? '<p class="hint">Chưa có thói quen nào hoàn thành hôm nay. Cố lên!</p>' : '<p class="hint">Tuyệt vời! Bạn đã xong hết các thói quen hôm nay 🎉</p>')) + offHtml)
        : '<p class="hint">Chưa có thói quen nào. Bấm nút bên dưới để tạo mới.</p>';
      listHintWanted = scheduledToday.length > 0;
      statsStale = true;
      if (tab === "stats") ensureStats(); else prewarmStats();
      applyTabUi();
      last = null;
      saveLocalState();
      scheduleReminders();
    }

    // ---- Thư viện giao diện (xem trước lửa, đóng băng, huy hiệu...) + bảng chú thích điểm ----
    function renderHelpPoints() {
      const chip = (n, v, icon = "") => `<span class="pt">${icon}<em>${n}</em><b>+${v}</b></span>`;
      const rk = RANKS.map((r, i) => chip(r, RANK_XP[i], sh(i + 1))).join("");
      const df = DIFF_NAMES.map((n, i) => chip(`${n} (= ${RANKS[[2, 3, 4][i]]})`, DIFF_XP[i], `<span class="pt-dots">${"●".repeat(i + 1)}</span>`)).join("");
      const fl = FLAME_AT.map((n, i) => `
        <div class="help-flame ft${i + 1}">
          <span class="fl lit hot ft${i + 1}"><span>${flameSvg(i + 1)}</span></span>
          <span class="hf-name">${FLAME_NAMES[i + 1]}<small>từ ${n} ngày</small></span>
          <b class="hf-bonus${FLAME_BONUS[i + 1] ? "" : " none"}">${bonusTxt(i + 1)}</b>
        </div>`).join("");
      $("helpPoints").innerHTML = `
        <div class="help-box" style="margin-bottom:10px">
          <b>🎯 Điểm Quân công mỗi lần tích</b>
          <div class="pt-group"><h4>Thói quen phân cấp</h4><div class="pts">${rk}</div></div>
          <div class="pt-group"><h4>Thói quen thường (chọn độ khó khi tạo)</h4><div class="pts">${df}</div></div>
          <p>Độ khó của thói quen thường tương ứng mức Quân công: <b>Thường = Vàng</b>, <b>Khó = Kim Cương</b>, <b>Rất khó = Cao Thủ</b>. Xong 100% thói quen trong ngày: <b>+15</b>. Điểm còn nhân hệ số theo Điểm kỷ luật.</p>
        </div>
        <div class="help-box" style="margin-bottom:10px">
          <b>🔥 Chuỗi lửa &amp; thưởng Quân công</b>
          <p>Số bên cạnh lửa là số ngày tích liên tiếp. Mỗi lần lên mốc lửa, điểm Quân công của thói quen đó khi tick được cộng thêm theo bảng dưới. Mốc sau xa gấp nhiều lần mốc trước. Lửa sáng rực khi đã tích hôm nay, nhạt khi đang chờ tích.</p>
          <div class="help-flames">${fl}</div>
        </div>
        <div class="help-box" style="margin-bottom:10px">
          <b>🔎 Ký hiệu thường gặp</b>
          <div class="lib-row" style="margin-top:10px">
            <div class="lib-item"><span class="fl lit ft2"><span>${flameSvg(2)}</span>5</span><small>Chờ tích<br>(chưa tích hôm nay)</small></div>
            <div class="lib-item"><span class="fl"><span>${flameSvg(1)}</span>0</span><small>Chưa có chuỗi</small></div>
            <div class="lib-item"><span class="fl frz"><span>${FROST}</span>0</span><small>Đang nghỉ</small></div>
          </div>
          <div class="lib-row" style="margin-top:12px">
            <div class="lib-item"><span class="lib-cell on">✓</span><small>Đã tích</small></div>
            <div class="lib-item"><span class="lib-cell frz">${FROST}</span><small>Ngày nghỉ<br>(đóng băng)</small></div>
            <div class="lib-item"><span class="lib-cell"></span><small>Chưa tích</small></div>
          </div>
        </div>
        <div class="help-box" style="margin-bottom:10px">
          <b>★ Sao bậc &amp; ❄️ Nghỉ</b>
          <p>Số sao ở giữa thẻ quân hàm là <b>Bậc</b> trong danh hiệu hiện tại (1 sao = Bậc 1/3, 3 sao = Bậc 3/3). Ô có bông tuyết là ngày nghỉ (đóng băng), không được nghỉ 2 ngày liên tiếp.</p>
        </div>`;
    }
    renderHelpPoints();

    // ---- Xem thử giao diện theo danh hiệu (không lưu, không ảnh hưởng dữ liệu) ----
    (function setupPreview() {
      const bar = $("previewBar");
      const chips = $("pvChips");
      if (!bar || !chips) return;
      document.documentElement.removeAttribute("data-deco");

      chips.innerHTML = MILITARY_TITLES.map((t, i) =>
        `<button type="button" class="pv-chip" data-title="${i}" data-pvtitle="${i}" aria-label="${t.name}">${i + 1}</button>`).join("");

      const maxLv = LEVELS.length - 1;
      function sync() {
        const active = previewLv !== null;
        bar.hidden = !active;
        document.body.classList.toggle("is-previewing", active);
        if (!active) return;
        const idx = Math.floor(previewLv / 3);
        const info = getLevelAt(previewLv);
        $("pvName").textContent = `${idx + 1}. ${MILITARY_TITLES[idx].name}`;
        $("pvInfo").textContent = `Cấp ${previewLv + 1} · ${info.group}${EMBLEM_NAMES[info.tier] ? " · " + EMBLEM_NAMES[info.tier] : ""}`;
        chips.querySelectorAll(".pv-chip").forEach(c => c.classList.toggle("on", Number(c.dataset.pvtitle) === idx));
        const cur = chips.querySelector(".pv-chip.on");
        if (cur) chips.scrollLeft = cur.offsetLeft - (chips.clientWidth - cur.offsetWidth) / 2;
        bar.querySelectorAll("[data-pvsub]").forEach(b => b.classList.toggle("on", Number(b.dataset.pvsub) === (previewLv % 3) + 1));
      }
      function setPreview(lv) {
        previewLv = Math.max(0, Math.min(maxLv, lv));
        sync();
        render();
      }

      $("previewBtn").onclick = () => {
        $("settingsMenu").open = false;
        setPreview(calcCareer().info.lv - 1);
      };
      bar.addEventListener("click", e => {
        const chip = e.target.closest("[data-pvtitle]");
        if (chip) return setPreview(Number(chip.dataset.pvtitle) * 3 + (previewLv % 3));
        const sub = e.target.closest("[data-pvsub]");
        if (sub) return setPreview(Math.floor(previewLv / 3) * 3 + Number(sub.dataset.pvsub) - 1);
        const step = e.target.closest("[data-pvstep]");
        if (step) return setPreview(previewLv + Number(step.dataset.pvstep) * 3);
        if (e.target.closest("[data-pvexit]")) {
          previewLv = null;
          sync();
          render();
        }
      });
    })();

    // ---- Giữ thẻ vừa tích tại chỗ ~1 giây để thấy hiệu ứng, rồi trượt xuống mượt ----
    const reduceMotion = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

    function renderFlip() {
      const first = new Map();
      document.querySelectorAll("#list .habit-card").forEach(c => first.set(c.dataset.habitId, c.getBoundingClientRect().top));
      render();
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

    function holdThenSettle(id) {
      holdIds.add(id);
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => { holdIds.clear(); renderFlip(); }, 1000);
    }

    // ---- Logic Ghi Log & Hiệu Ứng ----
    function setLog(h, k, rank) {
      const l = h.logs[k];
      if (l && !l.frozen && (h.type === "simple" || l.rank === rank)) {
        delete h.logs[k];
        scheduleCloudSave();
        return false;
      }
      h.logs[k] = { rank: h.type === "ranked" ? rank : null, frozen: false };
      if (k === tk) holdThenSettle(h.id);
      scheduleCloudSave();
      return true;
    }

    function celebrate(h, k, rect, pb, pc, prevInfo) {
      const l = h.logs[k];
      const s = calc(h);
      const mul = 1;
      const eq = s.cur * mul, pe = pc * mul;
      const rk = h.type === "ranked";
      const career = calcCareer();
      const curInfo = career.info;
      burst(rect, rk ? `var(--r${l.rank})` : "#12A37F");
      if (prevInfo && curInfo.lv > prevInfo.lv) {
        const promoted = curInfo.title !== prevInfo.title;
        showPromotion(curInfo, promoted, career.xp);
      } else if (rk && l.rank > pb && pb > 0) {
        toast(`Quân công hôm nay: ${RANKS[l.rank - 1]}!`);
      } else if (flameTier(eq) > flameTier(pe) && flameTier(eq) >= 2) {
        const ft = flameTier(eq);
        toast(`${s.cur} ngày liên tiếp! ${FLAME_NAMES[ft]} · thưởng ${bonusTxt(ft)} Quân công 🔥`);
      } else if (k === tk && H.length && H.every(x => isDone(x, tk) || isFrozen(x, tk))) {
        toast("Hoàn thành tất cả quân vụ hôm nay 🎉");
      }
    }

    function showPromotion(info, promoted, xp) {
      $("promoTag").textContent = promoted ? "PHONG CHỨC" : "THĂNG CẤP";
      applyTitleTheme(info, false);
      $("promoModal").style.setProperty("--tier-c", "var(--tc)");
      $("promoEmblem").innerHTML = tierCrestSvg(info.tier, Math.min(16, Math.floor((info.lv - 1) / 3)), info.sub);
      $("promoTitle").textContent = info.full;
      $("promoSub").textContent = `Cấp ${info.lv} · ${xp.toLocaleString("vi-VN")} / ${info.nextXp.toLocaleString("vi-VN")} Quân công`;
      $("promoModal").hidden = false;
      updateModalScrollLock();
      if (navigator.vibrate) navigator.vibrate([120, 50, 180]);
      requestAnimationFrame(() => $("closePromo").focus());
    }

    function closePromotion() {
      $("promoModal").hidden = true;
      updateModalScrollLock();
    }

    $("closePromo").onclick = closePromotion;
    $("promoModal").addEventListener("click", e => {
      if (e.target === $("promoModal")) closePromotion();
    });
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
    });

    // ---- Kéo thả thói quen (Drag & Drop) ----
    let dragState = null;

    $("list").addEventListener("pointerdown", e => {
      if (onlyDone) return;
      const handle = e.target.closest("[data-drag-handle]");
      const card = handle?.closest(".habit-card");
      if (!card || card.classList.contains("off-today") || e.target.closest("button") || e.target.closest("details")) return;
      if (!e.isPrimary || e.button !== 0) return;

      const rect = card.getBoundingClientRect();
      const state = {
        card,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        rect,
        isDragging: false,
        offsetY: e.clientY - rect.top,
        deltaY: 0,
        timer: null
      };

      state.lastY = e.clientY;
      state.timer = setTimeout(() => {
        if (dragState !== state) return;
        state.isDragging = true;
        startDrag();
      }, e.pointerType === "touch" ? 280 : 200);

      dragState = state;
    });

    document.addEventListener("pointermove", e => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;

      if (!dragState.isDragging) {
        if (Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) > 8) {
          clearTimeout(dragState.timer);
          dragState = null;
        }
        return;
      }

      e.preventDefault();
      dragState.deltaY = e.clientY - dragState.startY;
      dragState.card.style.transform = `scale(1.02) translateY(${dragState.deltaY}px)`;

      dragState.lastY = e.clientY;
      updatePlaceholder();
    });

    // Chặn trình duyệt cuộn trang khi đang kéo (quan trọng trên điện thoại)
    document.addEventListener("touchmove", e => {
      if (dragState && dragState.isDragging && e.cancelable) e.preventDefault();
    }, { passive: false });

    // Chặn menu chuột phải / bôi đen chữ khi nhấn giữ trên điện thoại
    $("list").addEventListener("contextmenu", e => {
      if (e.target.closest("[data-drag-handle]")) e.preventDefault();
    });

    function updatePlaceholder() {
      if (!dragState || !dragState.isDragging) return;
      const ph = document.getElementById("drag-placeholder");
      if (!ph) return;

      const cardCenterY = dragState.rect.top + dragState.deltaY + dragState.rect.height / 2;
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
      const { card, rect } = dragState;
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

      document.body.classList.add("is-dragging-active");
      if (navigator.vibrate) navigator.vibrate(18);

      // Tự cuộn trang khi kéo sát mép trên/dưới màn hình
      dragState.scrollTimer = setInterval(() => {
        if (!dragState || !dragState.isDragging) return;
        const y = dragState.lastY, edge = 90, vh = window.innerHeight;
        let dy = 0;
        if (y < edge) dy = -Math.ceil((edge - y) / 6);
        else if (y > vh - edge) dy = Math.ceil((y - (vh - edge)) / 6);
        if (dy) {
          window.scrollBy(0, dy);
          updatePlaceholder();
        }
      }, 16);
    }

    function finishDrag() {
      const { card } = dragState;
      clearInterval(dragState.scrollTimer);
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

      document.body.classList.remove("is-dragging-active");

      // Chỉ di chuyển thẻ vừa kéo tới ngay trước/sau thẻ lân cận; thứ tự gốc của các thẻ khác không bị đụng tới
      const ids = Array.from($("list").querySelectorAll(".habit-card:not(.off-today)")).map(c => c.dataset.habitId);
      const dragId = card.dataset.habitId;
      const at = ids.indexOf(dragId);
      const from = H.findIndex(h => h.id === dragId);
      if (from >= 0 && at >= 0) {
        const [moved] = H.splice(from, 1);
        let to = ids[at + 1] ? H.findIndex(h => h.id === ids[at + 1]) : -1;
        if (to < 0 && ids[at - 1]) {
          const p = H.findIndex(h => h.id === ids[at - 1]);
          to = p < 0 ? -1 : p + 1;
        }
        H.splice(to < 0 ? H.length : to, 0, moved);
      }

      render();
      scheduleCloudSave();
      toast("Đã di chuyển thói quen");
    }

    document.addEventListener("pointerup", e => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      if (dragState.isDragging) {
        finishDrag();
      } else {
        clearTimeout(dragState.timer);
      }
      dragState = null;
    });

    document.addEventListener("pointercancel", e => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      if (dragState.isDragging) {
        finishDrag();
      } else {
        clearTimeout(dragState.timer);
      }
      dragState = null;
    });

    document.addEventListener("click", e => {
      if (e.target.closest(".habit-menu") || e.target.closest(".rank-menu") || e.target.closest(".settings-menu")) return;
      document.querySelectorAll(".habit-menu[open], .rank-menu[open], .settings-menu[open]").forEach(menu => menu.removeAttribute("open"));
      if (!e.target.closest(".week-rank-popup") && !e.target.closest("[data-k]")) {
        let changed = false;
        Object.keys(wkSel).forEach(id => {
          if (wkSel[id]) {
            wkSel[id] = null;
            wkPos[id] = null;
            changed = true;
          }
        });
        if (changed) render();
      }
    });

    // ---- Bảng chọn Quân công (bottom sheet, hiện ở mọi thiết bị) ----
    let sheetCtx = null;
    function openRankSheet(h, k, rect) {
      sheetCtx = { id: h.id, k, rect };
      const crit = Array.isArray(h.criteria) ? h.criteria : [];
      const done = isDone(h, k);
      const cur = done ? (h.logs[k].rank || 0) : 0;
      $("rsDate").textContent = k === tk ? "Hôm nay" : `Ngày ${k.slice(8, 10)}/${k.slice(5, 7)}/${k.slice(0, 4)}`;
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
    function closeRankSheet() {
      $("rankSheet").hidden = true;
      sheetCtx = null;
      updateModalScrollLock();
    }
    $("rsClose").onclick = closeRankSheet;
    $("rankSheet").addEventListener("click", e => {
      if (e.target === $("rankSheet")) return closeRankSheet();
      const b = e.target.closest("button");
      if (!b || !sheetCtx) return;
      const h = H.find(x => x.id === sheetCtx.id);
      if (!h) return closeRankSheet();
      const { k, rect } = sheetCtx;
      if (b.id === "rsClear") {
        delete h.logs[k];
        scheduleCloudSave();
        closeRankSheet();
        render();
        return;
      }
      if (!b.dataset.rsr) return;
      const pb = bestRank(h), pc = calc(h).cur, prevInfo = calcCareer().info;
      const ok = setLog(h, k, +b.dataset.rsr);
      closeRankSheet();
      if (ok !== null) last = h.id + k;
      if (ok) celebrate(h, k, rect, pb, pc, prevInfo);
      render();
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("rankSheet").hidden) closeRankSheet(); });

    // ---- Sự Kiện Trên Danh Sách Thẻ Hôm Nay ----
    $("list").addEventListener("click", e => {
      const t = e.target.closest("button");
      if (!t || t.disabled) return;
      if (t.dataset.offtoggle) { showOff = !showOff; render(); return; }
      const idx = H.findIndex(x => x.id === t.dataset.h);
      if (idx === -1) return;
      const h = H[idx];
      const rk = h.type === "ranked";
      const rect = t.getBoundingClientRect();

      if (t.dataset.rankopen) { openRankSheet(h, tk, rect); return; }

      if (t.dataset.move) {
        const cards = Array.from($("list").querySelectorAll(".habit-card:not(.off-today)"));
        const currentCard = t.closest(".habit-card");
        const currentIndex = cards.indexOf(currentCard);
        const direction = t.dataset.move === "up" ? -1 : 1;
        const neighbor = cards[currentIndex + direction];
        const neighborId = neighbor?.dataset.habitId;
        const neighborHabit = H.find(item => item.id === neighborId);
        if (!neighborHabit || isDone(h, tk) !== isDone(neighborHabit, tk)) return;

        const neighborIndex = H.findIndex(item => item.id === neighborId);
        [H[idx], H[neighborIndex]] = [H[neighborIndex], H[idx]];
        render();
        scheduleCloudSave();
        toast(`Đã di chuyển thói quen ${direction < 0 ? "lên" : "xuống"}`);
        return;
      }

      // Xóa thói quen
      if (t.dataset.del) {
        t.closest(".habit-menu")?.removeAttribute("open");
        toast(`Xóa thói quen "${h.name}"?`, "🗑️ Xóa", () => {
          const curIdx = H.findIndex(x => x.id === h.id);
          if (curIdx === -1) return;
          const removed = H.splice(curIdx, 1)[0];
          render();
          scheduleCloudSave();
          toast(`Đã xóa "${removed.name}"`, "Hoàn tác", () => {
            H.splice(Math.min(curIdx, H.length), 0, removed);
            render();
            scheduleCloudSave();
            toast(`Đã khôi phục "${removed.name}"`);
          }, 5000);
        }, 8000);
        return;
      }

      // Mở Modal Sửa
      if (t.dataset.edit) {
        t.closest(".habit-menu")?.removeAttribute("open");
        toast(`Đang mở chỉnh sửa "${h.name}"`);
        openEditModal(h);
        return;
      }

      // Đóng băng
      if (t.dataset.frz) {
        if (h.logs[tk]?.frozen) {
          delete h.logs[tk];
          toast("Đã hủy nghỉ, chuỗi tiếp tục!");
        } else {
          const check = canFreeze(h, tk);
          if (!check.ok) {
            toast(check.msg);
            return;
          }
          h.logs[tk] = { rank: null, frozen: true };
          const left = MAX_FREEZES_PER_WEEK - getFreezeCountThisWeek(h);
          toast(`❄️ Đã đóng băng chuỗi (Còn ${left} vé tuần này)`);
        }
        scheduleCloudSave();
        render();
        return;
      }

      // Bỏ đánh dấu (từ popup)
      if (t.dataset.clear) {
        delete h.logs[tk];
        scheduleCloudSave();
        t.closest("details").removeAttribute("open");
        render();
        return;
      }

      const pb = bestRank(h);
      const pc = calc(h).cur;
      const prevInfo = calcCareer().info;
      let k = tk;
      let ok = null;

      // Chọn rank từ popup
      if (t.dataset.r) {
        k = tk;
        ok = setLog(h, k, +t.dataset.r);
        t.closest("details").removeAttribute("open");
      }
      // Chọn rank cho một ngày trước trên hàng 7 ngày
      else if (t.dataset.wkrank) {
        const [wkK, rStr] = t.dataset.wkrank.split(":");
        k = wkK;
        ok = setLog(h, k, +rStr);
        wkSel[h.id] = null;
        wkPos[h.id] = null;
      }
      else if (t.dataset.wkclose) {
        wkSel[h.id] = null;
        wkPos[h.id] = null;
        render();
        return;
      }
      else if (t.dataset.wkclear) {
        const wkK = wkSel[h.id];
        if (wkK) delete h.logs[wkK];
        if (wkK) scheduleCloudSave();
        wkSel[h.id] = null;
        wkPos[h.id] = null;
        render();
        return;
      }
      // Tick cho simple habit
      else if (t.dataset.big) {
        k = tk;
        ok = setLog(h, k, 1);
      }
      // Chọn ngày trên week row
      else if (t.dataset.k) {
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

      if (ok !== null) last = h.id + k;
      if (ok) celebrate(h, k, rect, pb, pc, prevInfo);
      render();
    });

    // ---- Sự Kiện Trên Tab Thống Kê (Heatmap) ----
    $("stats").addEventListener("click", e => {
      const t = e.target.closest("button");
      if (!t || t.disabled) return;
      if (t.dataset.statmo) {
        statMo = Math.min(0, statMo + Number(t.dataset.statmo));
        renderStats();
        return;
      }
      if (t.dataset.statopen) {
        statOpen = statOpen === t.dataset.h ? null : t.dataset.h;
        renderStats();
        return;
      }
      const h = H.find(x => x.id === t.dataset.h);
      if (!h) return;

      if (t.dataset.hmk) {
        const k = t.dataset.hmk;
        hmSel[h.id] = hmSel[h.id] === k ? null : k;
        renderStats();
        return;
      }

      if (t.dataset.hmclose) {
        hmSel[h.id] = null;
        renderStats();
        return;
      }

      if (t.dataset.hmtoggle) {
        const k = t.dataset.hmtoggle;
        const pb = bestRank(h), pc = calc(h).cur;
        const prevInfo = calcCareer().info;
        const ok = setLog(h, k, 1);
        hmSel[h.id] = null;
        if (ok) celebrate(h, k, t.getBoundingClientRect(), pb, pc, prevInfo);
        render();
        return;
      }

      if (t.dataset.hmfrz) {
        const k = t.dataset.hmfrz;
        if (h.logs[k]?.frozen) {
          delete h.logs[k];
        } else {
          const check = canFreeze(h, k);
          if (!check.ok) {
            toast(check.msg);
            return;
          }
          h.logs[k] = { rank: null, frozen: true };
        }
        scheduleCloudSave();
        hmSel[h.id] = null;
        render();
        return;
      }

      if (t.dataset.hmrank) {
        const [k, rStr] = t.dataset.hmrank.split(":");
        const pb = bestRank(h), pc = calc(h).cur;
        const prevInfo = calcCareer().info;
        const ok = setLog(h, k, +rStr);
        hmSel[h.id] = null;
        if (ok) celebrate(h, k, t.getBoundingClientRect(), pb, pc, prevInfo);
        render();
      }
    });

    // ---- Nút Nghỉ Toàn Bộ Hôm Nay ----
    $("globalFreezeBtn").onclick = () => {
      if (globalRest[tk]) {
        delete globalRest[tk];
        toast("Đã kết thúc ngày nghỉ");
      } else {
        const chk = canGlobalRest();
        if (!chk.ok) {
          toast(chk.msg);
          return;
        }
        globalRest[tk] = true;
        toast("❄️ Đã bật ngày nghỉ cho toàn bộ thói quen");
      }
      render();
      scheduleCloudSave();
    };

    // ---- Lọc Hoàn thành ----
    $("todoFilterBtn").onclick = () => {
      onlyDone = !onlyDone;
      render();
    };

    // ---- Chuyển Tab: cả hai trang luôn nằm cạnh nhau, chỉ trượt bằng transform ----
    const pager = $("pager"), track = $("pagerTrack");
    function ensureStats() {
      if (!statsStale) return;
      statsStale = false;
      renderStats();
    }
    function prewarmStats() {
      clearTimeout(prewarmT);
      prewarmT = setTimeout(() => {
        if (window.requestIdleCallback) requestIdleCallback(ensureStats, { timeout: 1500 });
        else ensureStats();
      }, 250);
    }
    // Chiều cao khung = chiều cao trang đang xem (đang trượt thì lấy trang cao hơn)
    function syncPagerH() {
      if (document.body.classList.contains("is-dragging-active")) return;
      const l = $("list").offsetHeight, s = $("stats").offsetHeight;
      const h = pager.classList.contains("live") ? Math.max(l, s) : (tab === "stats" ? s : l);
      pager.style.height = h + "px";
    }
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(syncPagerH);
      ro.observe($("list"));
      ro.observe($("stats"));
    }
    window.addEventListener("resize", syncPagerH);
    function applyTabUi() {
      document.querySelectorAll(".tab").forEach(b => {
        const on = b.dataset.tab === tab;
        b.classList.toggle("on", on);
        b.setAttribute("aria-selected", on);
      });
      $("listHint").hidden = tab !== "today" || !listHintWanted;
      $("todoFilterBtn").classList.toggle("is-off", tab !== "today");
      if (!pager.classList.contains("live")) pager.dataset.tab = tab;
      syncPagerH();
    }
    let tabFallback = 0;
    function endTabAnim() {
      clearTimeout(tabFallback);
      track.style.cssText = "";
      pager.classList.remove("live");
      pager.dataset.tab = tab;
      syncPagerH();
    }
    function animateTab(name, startPx, vel = 0) {
      const w = pager.clientWidth || 1;
      const from = startPx ?? (tab === "stats" ? -w : 0);
      const to = name === "stats" ? -w : 0;
      tab = name;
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
    function setTab(name) {
      if (name === tab && !pager.classList.contains("live")) return;
      animateTab(name, null);
    }

    document.querySelector(".tabs").addEventListener("click", e => {
      const b = e.target.closest(".tab");
      if (b) setTab(b.dataset.tab);
    });

    // Vuốt ngang: nội dung chạy theo ngón tay, thả tay thì trượt tiếp theo đà
    (function setupSwipe() {
      const area = document.querySelector("main");
      const NO_SWIPE = "input, select, textarea, details[open], .hm-pager, .pv-chips, .days-selector, .crit-grid";
      let sx = 0, sy = 0, mode = "idle", w = 1, base = 0, curX = 0, samples = [];

      const canSwipe = t => {
        if (dragState || document.body.classList.contains("modal-open")) return false;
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
        return b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0;   // px / ms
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
          base = tab === "stats" ? -w : 0;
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
        const valid = (dirStats && tab === "today") || (!dirStats && tab === "stats");
        if (go && valid) animateTab(tab === "today" ? "stats" : "today", curX, Math.abs(v));
        else animateTab(tab, curX, Math.abs(v));
      }, { passive: true });
      area.addEventListener("touchcancel", () => {
        if (mode === "swipe") animateTab(tab, curX, 0);
        mode = "idle";
      }, { passive: true });
    })();

    // Chú thích nhanh: chạm vào lửa / mốc chuỗi để xem ý nghĩa
    document.addEventListener("click", e => {
      const t = e.target.closest("[data-tip]");
      if (t) toast(t.dataset.tip, undefined, undefined, 4200);
    });

    // ---- Chọn độ khó cho thói quen thường ----
    function renderDiff(id, val) {
      $(id).querySelectorAll(".opt").forEach(b => b.classList.toggle("on", Number(b.dataset.d) === val));
    }
    $("addDiff").addEventListener("click", e => {
      const b = e.target.closest("[data-d]");
      if (!b) return;
      newDiff = Number(b.dataset.d);
      renderDiff("addDiff", newDiff);
    });
    $("editDiff").addEventListener("click", e => {
      const b = e.target.closest("[data-d]");
      if (!b) return;
      editDiff = Number(b.dataset.d);
      renderDiff("editDiff", editDiff);
    });

    // ---- Form Thêm Mới Thói Quen ----
    function buildCritInputs(container, values = []) {
      container.innerHTML = RANKS.map((r, i) => `
        <div class="crit-item">
          <span>${r}</span>
          <input type="text" data-ci="${i}" value="${values[i] || ""}" placeholder="vd: ${(i + 1) * 10}p">
        </div>`).join("");
    }

    function updateModalScrollLock() {
      const anyOpen = !$("editModal").hidden || !$("addModal").hidden || !$("promoModal").hidden || !$("helpModal").hidden || !$("rankGalleryModal").hidden || !$("resetModal").hidden || !$("rankSheet").hidden;
      document.body.classList.toggle("modal-open", anyOpen);
    }

    function renderResetHistory() {
      const history = $("resetHistory");
      history.replaceChildren();
      if (!careerResetHistory.length) {
        const empty = document.createElement("p");
        empty.className = "reset-empty";
        empty.textContent = "Chưa có lần reset nào.";
        history.append(empty);
        return;
      }

      [...careerResetHistory].reverse().forEach(entry => {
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
      careerResetHistory = normalizeCareerResetHistory([...careerResetHistory, {
        id: `${at}-${Math.random().toString(36).slice(2, 8)}`,
        at,
        startKey,
        previousStartKey: careerStartKey,
        fromLevel: career.info.lv,
        fromTitle: career.info.full,
        fromXp: career.xp,
        fromMerit: career.merit,
        undoneAt: null
      }]);
      careerStartKey = startKey;
      save();
      render();
      renderResetHistory();
      toast("Đã reset quân hàm về cấp thấp nhất");
    }

    async function undoCareerReset(id) {
      const index = careerResetHistory.findIndex(entry => entry.id === id);
      if (index < 0 || careerResetHistory[index].undoneAt) return;

      const laterActiveResets = careerResetHistory.slice(index + 1).filter(entry => !entry.undoneAt).length;
      const message = laterActiveResets
        ? `Hoàn tác lần reset này cũng vô hiệu hóa ${laterActiveResets} lần reset mới hơn. Thói quen và nhật ký vẫn được giữ nguyên. Tiếp tục?`
        : "Hoàn tác lần reset này và khôi phục mốc quân hàm trước đó? Thói quen và nhật ký vẫn được giữ nguyên.";
      if (!(await uiConfirm(message, { title: "Hoàn tác reset", icon: "↩️", okText: "Hoàn tác" }))) return;

      const undoneAt = Date.now();
      careerStartKey = careerResetHistory[index].previousStartKey;
      careerResetHistory = careerResetHistory.map((entry, entryIndex) =>
        entryIndex >= index && !entry.undoneAt ? { ...entry, undoneAt } : entry
      );
      save();
      render();
      renderResetHistory();
      toast(laterActiveResets ? "Đã hoàn tác lần reset và các lần sau đó" : "Đã hoàn tác lần reset");
    }

    $("resetBtn").onclick = openResetModal;
    $("closeReset").onclick = closeResetModal;
    $("resetModal").addEventListener("click", e => {
      if (e.target === $("resetModal")) closeResetModal();
    });
    $("doCareerReset").onclick = resetCareerProgress;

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

    $("helpBtn").onclick = openHelpModal;
    $("closeHelp").onclick = closeHelpModal;
    $("helpModal").addEventListener("click", e => {
      if (e.target === $("helpModal")) closeHelpModal();
    });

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

    function renderDaySelector(containerId, selectedDays) {
      $(containerId).innerHTML = DAYS.map((label, day) => `
        <button type="button" class="day-btn${selectedDays.includes(day) ? " on" : ""}" data-day="${day}" aria-pressed="${selectedDays.includes(day)}">
          ${label}
        </button>
      `).join("");
    }

    document.body.addEventListener("click", e => {
      if (!(e.target instanceof Element)) return;
      const button = e.target.closest(".day-btn");
      if (!button) return;
      const day = Number(button.dataset.day);
      if (!Number.isInteger(day) || day < 0 || day >= DAYS.length) return;

      const isEdit = !!button.closest("#editModal");
      const selectedDays = isEdit ? editDays : newDays;
      if (selectedDays.includes(day) && selectedDays.length === 1) {
        toast("Phải chọn ít nhất 1 ngày hoạt động");
        return;
      }

      const updatedDays = selectedDays.includes(day)
        ? selectedDays.filter(value => value !== day)
        : [...selectedDays, day].sort((a, b) => a - b);
      if (isEdit) {
        editDays = updatedDays;
        renderDaySelector("editDaysSelector", editDays);
      } else {
        newDays = updatedDays;
        renderDaySelector("addDaysSelector", newDays);
      }
    });

    function renderSched(p, mode, n) {
      $(p + "Sched").querySelectorAll("[data-sm]").forEach(b => b.classList.toggle("on", b.dataset.sm === mode));
      $(p + "DaysWrap").hidden = mode === "weekly";
      $(p + "WeeklyWrap").hidden = mode !== "weekly";
      $(p + "WeeklyN").querySelectorAll("[data-wn]").forEach(b => b.classList.toggle("on", Number(b.dataset.wn) === n));
    }
    function renderSlot(p, v) {
      $(p + "Slot").querySelectorAll("[data-sl]").forEach(b => b.classList.toggle("on", b.dataset.sl === v));
    }
    ["add", "edit"].forEach(p => {
      $(p + "Time").addEventListener("change", () => {
        const v = $(p + "Time").value;
        if (!v) return;
        const sl = slotOfTime(v);
        if (p === "add") newSlot = sl; else editSlot = sl;
        renderSlot(p, sl);
      });
      $(p + "Modal").addEventListener("click", e => {
        const b = e.target.closest("button");
        if (!b) return;
        if (b.dataset.timeclear !== undefined) {
          $(p + "Time").value = "";
        } else if (b.dataset.sl !== undefined) {
          if (p === "add") newSlot = b.dataset.sl; else editSlot = b.dataset.sl;
          renderSlot(p, b.dataset.sl);
        } else if (b.dataset.sm) {
          if (p === "add") newMode = b.dataset.sm; else editMode = b.dataset.sm;
          renderSched(p, p === "add" ? newMode : editMode, p === "add" ? newWeekly : editWeekly);
        } else if (b.dataset.wn) {
          if (p === "add") newWeekly = Number(b.dataset.wn); else editWeekly = Number(b.dataset.wn);
          renderSched(p, p === "add" ? newMode : editMode, p === "add" ? newWeekly : editWeekly);
        }
      });
    });

    function openAddModal() {
      newMode = "days"; newWeekly = 3; newSlot = "";
      $("addTime").value = "";
      renderSched("add", newMode, newWeekly);
      renderSlot("add", newSlot);
      $("nm").value = "";
      $("startDate").max = tk;
      $("startDate").value = tk;
      $("addIconInput").value = "";
      nt = "simple";
      newDays = [...ALL_DAYS];
      renderDaySelector("addDaysSelector", newDays);
      $("types").querySelectorAll(".opt").forEach(b => b.classList.toggle("on", b.dataset.t === nt));
      $("addCritWrap").hidden = true;
      newDiff = 1;
      renderDiff("addDiff", newDiff);
      $("addDiffWrap").hidden = false;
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

    $("addbtn").onclick = openAddModal;
    $("closeAdd").onclick = closeAddModal;

    $("addModal").addEventListener("click", e => {
      if (e.target === $("addModal")) {
        closeAddModal();
        return;
      }
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.t) {
        nt = b.dataset.t;
        $("types").querySelectorAll(".opt").forEach(c => c.classList.toggle("on", c === b));
        $("addCritWrap").hidden = nt !== "ranked";
        $("addDiffWrap").hidden = nt === "ranked";
      } else if (b.id === "save") {
        addHabit();
      }
    });

    $("nm").addEventListener("keydown", e => { if (e.key === "Enter") addHabit(); });

    function addHabit() {
      const v = $("nm").value.trim();
      if (!v) return $("nm").focus();
      const startDate = $("startDate").value || tk;
      if (startDate > tk) {
        toast("Ngày bắt đầu không thể ở tương lai");
        return $("startDate").focus();
      }
      const criteria = Array.from($("addCritGrid").querySelectorAll("input")).map(inp => inp.value.trim());
      H.push({
        id: "h" + Date.now(),
        createdAt: tk,
        startDate,
        icon: $("addIconInput").value.trim() || "✨",
        days: newMode === "weekly" || newDays.length === ALL_DAYS.length ? [] : [...newDays],
        weekly: newMode === "weekly" ? newWeekly : 0,
        slot: newSlot,
        time: $("addTime").value || "",
        name: v,
        type: nt,
        criteria,
        difficulty: nt === "simple" ? newDiff : 1,
        logs: {}
      });
      closeAddModal();
      render();
      scheduleCloudSave();
      toast("Đã thêm thói quen mới");
    }

    // ---- Modal Chỉnh Sửa Thói Quen ----
    function openEditModal(h) {
      editingId = h.id;
      $("editIconInput").value = h.icon || "✨";
      editDays = Array.isArray(h.days)
        ? [...new Set(h.days.filter(day => Number.isInteger(day) && day >= 0 && day < DAYS.length))]
        : [];
      if (!editDays.length) editDays = [...ALL_DAYS];
      editDays.sort((a, b) => a - b);
      renderDaySelector("editDaysSelector", editDays);
      editMode = isWeekly(h) ? "weekly" : "days";
      editWeekly = isWeekly(h) ? h.weekly : 3;
      renderSched("edit", editMode, editWeekly);
      editSlot = slotOf(h);
      renderSlot("edit", editSlot);
      $("editTime").value = h.time || "";
      editType = h.type || "simple";
      $("editNm").value = h.name;
      $("editStartDate").max = tk;
      $("editStartDate").value = habitStartKey(h);
      $("editTypes").querySelectorAll(".opt").forEach(b => b.classList.toggle("on", b.dataset.t === editType));
      $("editCritWrap").hidden = editType !== "ranked";
      editDiff = h.difficulty || 1;
      renderDiff("editDiff", editDiff);
      $("editDiffWrap").hidden = editType === "ranked";
      buildCritInputs($("editCritGrid"), h.criteria || []);
      $("editModal").hidden = false;
      updateModalScrollLock();
      $("editNm").focus();
    }

    $("closeEdit").onclick = () => { $("editModal").hidden = true; updateModalScrollLock(); };
    $("editModal").addEventListener("click", e => {
      if (e.target === $("editModal")) { $("editModal").hidden = true; updateModalScrollLock(); }
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.t) {
        editType = b.dataset.t;
        $("editTypes").querySelectorAll(".opt").forEach(c => c.classList.toggle("on", c === b));
        $("editCritWrap").hidden = editType !== "ranked";
        $("editDiffWrap").hidden = editType === "ranked";
      }
    });

    $("saveEdit").onclick = () => {
      const h = H.find(x => x.id === editingId);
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
      h.name = v;
      h.icon = $("editIconInput").value.trim() || "✨";
      h.days = editMode === "weekly" || editDays.length === ALL_DAYS.length ? [] : [...editDays];
      h.weekly = editMode === "weekly" ? editWeekly : 0;
      h.slot = editSlot;
      h.time = $("editTime").value || "";
      h.type = editType;
      h.difficulty = editType === "simple" ? editDiff : 1;
      h.startDate = startDate;
      h.criteria = Array.from($("editCritGrid").querySelectorAll("input")).map(inp => inp.value.trim());
      if (editType === "ranked") {
        Object.values(h.logs).forEach(l => { if (!l.frozen && !l.rank) l.rank = 1; });
      }
      $("editModal").hidden = true;
      updateModalScrollLock();
      render();
      scheduleCloudSave();
      toast("Đã lưu thay đổi");
    };

    // Khởi chạy lần đầu
    render();

    // Cho phép cài thành ứng dụng và dùng khi mất mạng
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {}); });
    }
    // ---- Nhắc giờ ----
    const NOTIF_KEY = "atomic-rank-notif";
    const notifSupported = () => "Notification" in window && "serviceWorker" in navigator;
    const notifOn = () => notifSupported() && localStorage.getItem(NOTIF_KEY) === "1" && Notification.permission === "granted";
    const canTrigger = () => notifSupported() && "showTrigger" in Notification.prototype && typeof TimestampTrigger !== "undefined";

    // Các lần nhắc trong 3 ngày tới: bỏ qua ngày nghỉ, thói quen đã xong hôm nay, giờ đã qua
    function reminderPlan() {
      const out = [], now = Date.now();
      for (let i = 0; i < 3; i++) {
        const d = add(today, i), k = key(d);
        if (globalRest[k]) continue;
        H.forEach(h => {
          if (!h.time || k < habitStartKey(h)) return;
          if (isWeekly(h)) {
            const ws = weekStats(h, d);
            if (ws.target > 0 && ws.count >= ws.target) return;
          } else if (!isScheduled(h, d) || isFrozen(h, k)) return;
          if (i === 0 && isDone(h, tk)) return;
          const [hh, mm] = h.time.split(":").map(Number);
          const ts = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, 0).getTime();
          if (ts <= now + 3000) return;
          out.push({
            tag: `hr:${h.id}:${k}`, ts,
            title: `${h.icon || "✨"} ${h.name}`,
            body: h.type === "ranked" ? "Đến giờ rồi, chọn mức Quân công hôm nay nhé." : "Đến giờ rồi, tick thôi!"
          });
        });
      }
      return out;
    }
    async function clearReminders(reg) {
      inAppTimers.forEach(clearTimeout);
      inAppTimers = [];
      try {
        const list = await reg.getNotifications({ includeTriggered: true });
        list.filter(n => (n.tag || "").startsWith("hr:")).forEach(n => n.close());
      } catch (e) { /* trình duyệt không hỗ trợ includeTriggered */ }
    }
    async function syncReminders() {
      if (!notifOn()) return;
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) return;
      await clearReminders(reg);
      const plan = reminderPlan();
      const opts = p => ({ tag: p.tag, body: p.body, icon: "icon-192.png", badge: "icon-192.png", data: { url: "./index.html" } });
      if (canTrigger()) {
        for (const p of plan) {
          try { await reg.showNotification(p.title, { ...opts(p), showTrigger: new TimestampTrigger(p.ts) }); } catch (e) { /* bỏ qua */ }
        }
      } else {
        // Chưa có hẹn giờ trên máy: chỉ nhắc được khi app còn mở
        plan.filter(p => p.ts - Date.now() < 12 * 3600e3).forEach(p => {
          inAppTimers.push(setTimeout(() => reg.showNotification(p.title, opts(p)).catch(() => {}), p.ts - Date.now()));
        });
      }
    }
    function scheduleReminders() {
      clearTimeout(reminderT);
      reminderT = setTimeout(() => { syncReminders().catch(() => {}); }, 800);
    }
    function updateNotifBtn() {
      const on = notifOn();
      const b = $("notifBtn");
      b.classList.toggle("on", on);
      b.title = on ? "Nhắc giờ: đang bật (bấm để tắt)" : "Bật nhắc giờ cho thói quen";
      b.setAttribute("aria-pressed", on);
    }
    $("notifBtn").onclick = async () => {
      $("settingsMenu").open = false;
      if (!notifSupported()) return toast("Trình duyệt này chưa hỗ trợ thông báo");
      if (notifOn()) {
        localStorage.setItem(NOTIF_KEY, "0");
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) await clearReminders(reg);
        updateNotifBtn();
        return toast("Đã tắt nhắc giờ");
      }
      let perm = Notification.permission;
      if (perm === "default") perm = await Notification.requestPermission();
      if (perm !== "granted") return toast("Chưa được cho phép thông báo. Hãy bật trong cài đặt trang web.", undefined, undefined, 6000);
      localStorage.setItem(NOTIF_KEY, "1");
      updateNotifBtn();
      scheduleReminders();
      toast(canTrigger()
        ? "Đã bật nhắc giờ (hẹn giờ ngay trên máy) ⏰"
        : "Đã bật nhắc giờ. Trình duyệt chưa hỗ trợ hẹn giờ trên máy nên chỉ nhắc khi app đang mở.", undefined, undefined, 7000);
    };
    updateNotifBtn();

    let deferredInstall = null;
    window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; });
    window.addEventListener("appinstalled", () => { deferredInstall = null; toast("Đã cài đặt ứng dụng 🎉"); });
    $("installBtn").onclick = async () => {
      $("settingsMenu").open = false;
      if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) return toast("Ứng dụng đã được cài đặt rồi");
      if (deferredInstall) {
        deferredInstall.prompt();
        await deferredInstall.userChoice.catch(() => {});
        deferredInstall = null;
        return;
      }
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      toast(ios ? "Safari: bấm nút Chia sẻ rồi chọn “Thêm vào Màn hình chính”" : "Chrome: bấm ⋮ rồi chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”", undefined, undefined, 7000);
    };
    void initializeFirebase();
  
