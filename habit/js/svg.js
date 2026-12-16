import { CREST_PALETTES, EMBLEM_NAMES } from "./core.js";

export const RC = [
  ["#F5C48E", "#C87A32", "#5E2B08", "#FFE8CC", "#3B1803"], // 1. Đồng
  ["#FFFFFF", "#BCCAD8", "#52657A", "#FFFFFF", "#2B3847"], // 2. Bạc (không cánh)
  ["#FFF7B2", "#F7B801", "#8F5B00", "#FFFBE0", "#593700"], // 3. Vàng - 1 cặp cánh + Kiếm
  ["#E6FCFF", "#18D2F8", "#005E8A", "#FFFFFF", "#003554"], // 4. Kim Cương - Sư Tử Băng
  ["#FFD6DA", "#E6192E", "#6B000D", "#FFF0F2", "#3D0007"], // 5. Cao Thủ - Rồng Đỏ
  ["#FFF3B0", "#FF7B00", "#C9182B", "#FFFFFF", "#6A040F"]  // 6. Thần Thoại - Phượng Hoàng
];
export const SH = "M22 5L35.5 10V23.5C35.5 33 29.8 40 22 44.5C14.2 40 8.5 33 8.5 23.5V10Z";
const SH_IN = "M22 8.2L32.4 12.2V23.5C32.4 31 27.8 36.8 22 40.5C16.2 36.8 11.6 31 11.6 23.5V12.2Z";
const SH_R = "M22 5L35.5 10V23.5C35.5 33 29.8 40 22 44.5Z";

function armorWings(i, dark) {
  if (i <= 2) {
    return `<path d="M14 7L22 3L30 7L28 9.5H16Z" fill="url(#g${i})" stroke="${dark}" stroke-width="1.1"/>` +
           `<path d="M18.5 41.5L22 46.8L25.5 41.5Z" fill="url(#g${i})" stroke="${dark}" stroke-width="1.1"/>`;
  }
  if (i === 3) {
    return `<path d="M8.5 13L1.5 9L4.5 20.5L8.5 22.5ZM35.5 13L42.5 9L39.5 20.5L35.5 22.5Z" fill="url(#g3)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
           `<path d="M13 7L16 1.5L22 4.5L28 1.5L31 7Z" fill="url(#g3)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
           `<path d="M17.5 41L22 47.5L26.5 41Z" fill="url(#g3)" stroke="${dark}" stroke-width="1.1"/>`;
  }
  if (i === 4) {
    return `<path d="M8.5 11L1 6.5L3.2 16.5L8.5 18.5ZM8.5 19.5L2 18.5L5.2 27L8.5 27ZM35.5 11L43 6.5L40.8 16.5L35.5 18.5ZM35.5 19.5L42 18.5L38.8 27L35.5 27Z" fill="url(#g4)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
           `<path d="M12 7.5L15 1.5L19 4.8L22 0.8L25 4.8L29 1.5L32 7.5Z" fill="url(#g4)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
           `<path d="M17.5 41L22 47.8L26.5 41Z" fill="url(#g4)" stroke="${dark}" stroke-width="1.1"/>`;
  }
  return `<path d="M9 9.5L0.5 2.5L2.5 14L8.5 16ZM8.5 16L0.5 15L3.5 23L8.5 24ZM8.5 24L2 25L5.5 33L9.5 32ZM35 9.5L43.5 2.5L41.5 14L35.5 16ZM35.5 16L43.5 15L40.5 23L35.5 24ZM35.5 24L42 25L38.5 33L34.5 32Z" fill="url(#g5)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
         `<path d="M11 8L13.5 1L18 5.2L22 0.5L26 5.2L30.5 1L33 8Z" fill="url(#g5)" stroke="#FF8A96" stroke-width="1" stroke-linejoin="round"/>` +
         `<path d="M17 40.5L22 48L27 40.5L22 43Z" fill="url(#g5)" stroke="#FF8A96" stroke-width="1" stroke-linejoin="round"/>`;
}

function emblem(i, dark, mid) {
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
  if (i === 4) {
    const lion = "M15 15.5L17.5 12.5L22 14.5L26.5 12.5L29 15.5L30.5 21.5L27 28.5L22 33L17 28.5L13.5 21.5Z";
    return `<path d="${lion}" transform="translate(0 1.3)" fill="${dark}" opacity=".55"/>` +
           `<path d="${lion}" fill="#fff"/>` +
           `<path d="M17 20L20.5 21.5L17.8 22.6ZM27 20L23.5 21.5L26.2 22.6Z" fill="${dark}"/>` +
           `<path d="M20.2 25.2L22 23.8L23.8 25.2L22 27.6Z" fill="${mid}"/>`;
  }
  const dragon = "M14.5 11.5L18.5 16.5L22 14.5L25.5 16.5L29.5 11.5L28 18.5L30.8 21.5L27.5 25.8L25.5 33L22 30.2L18.5 33L16.5 25.8L13.2 21.5L16 18.5Z";
  return `<path d="${dragon}" transform="translate(0 1.3)" fill="${dark}" opacity=".65"/>` +
         `<path d="${dragon}" fill="#fff"/>` +
         `<polygon points="17.2,20.2 20.8,22.2 17.8,23.2" fill="#FF8A96"/>` +
         `<polygon points="26.8,20.2 23.2,22.2 26.2,23.2" fill="#FF8A96"/>` +
         `<path d="M19.5 26.5L22 24.5L24.5 26.5L22 28.2Z" fill="${mid}"/>`;
}

function phoenixSymbol(a, b, c, d, e) {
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

export function ensureRankDefs() {
  if (document.getElementById("atomic-rank-svg-defs")) return;
  document.body.insertAdjacentHTML("afterbegin", `<svg id="atomic-rank-svg-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${RC.map(([a, b, c, d, e], j) => {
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
}

export const FROST = `<svg class="frost" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M12 2l-2.4 2.4M12 2l2.4 2.4M12 22l-2.4-2.4M12 22l2.4-2.4M3.3 7l.9 3.3M3.3 7l3.3-.9M20.7 17l-.9-3.3M20.7 17l-3.3.9M3.3 17l3.3.9M3.3 17l.9-3.3M20.7 7l-3.3-.9M20.7 7l-.9 3.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
export const MENU_DOTS = `<svg class="hm-dots" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.5" r="1.75" fill="currentColor"/><circle cx="12" cy="12" r="1.75" fill="currentColor"/><circle cx="12" cy="18.5" r="1.75" fill="currentColor"/></svg>`;
export const MENU_SKIP = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14a8 8 0 0 1 13.7-5.6L20 10.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 5.5v5.2h-5.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const MENU_EDIT = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.6 4.4a2.1 2.1 0 0 1 3 3L8.2 16.8l-4.2 1 1-4.2Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.5 6.5l3 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`;
export const MENU_TIMER = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 9v4l2.5 2.5M9.5 2h5M12 2v3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const AUTO_CLOCK_ICON = `<svg class="auto-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M12 9v4l2.4 1.8M9.5 2.5h5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const MENU_TRASH = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.8c0-.44.36-.8.8-.8h3.4c.44 0 .8.36.8.8V7M6.8 7l.9 11.4c.06.9.8 1.6 1.7 1.6h5.2c.9 0 1.64-.7 1.7-1.6L17.2 7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.2 11.2v4.6M13.8 11.2v4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
export const WARN_TRIANGLE = `<svg class="warn-tri" viewBox="0 0 36 32" aria-hidden="true"><path d="M15.4 2.6a3 3 0 0 1 5.2 0l13.2 22.8A3 3 0 0 1 31.2 30H4.8a3 3 0 0 1-2.6-4.6Z" fill="#EF4444"/><path d="M18 10.2v9" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><circle cx="18" cy="23.8" r="1.9" fill="#fff"/></svg>`;
export const WARN_TRIANGLE_BG = `<svg class="alert-tri-bg" viewBox="0 0 36 32" aria-hidden="true"><path d="M15.4 2.6a3 3 0 0 1 5.2 0l13.2 22.8A3 3 0 0 1 31.2 30H4.8a3 3 0 0 1-2.6-4.6Z" fill="#EF4444"/><path d="M18 10.2v9" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/><circle cx="18" cy="23.8" r="1.8" fill="#fff" opacity=".55"/></svg>`;
export const sh = r => `<svg class="sh${r >= 3 ? " g" + r : ""}" viewBox="0 0 44 48" aria-hidden="true"><use href="#s${r}"/></svg>`;
export const EMPTY = `<svg class="sh" viewBox="0 0 44 48" aria-hidden="true"><path d="${SH}" fill="none" stroke="var(--mut)" stroke-opacity=".55" stroke-width="2" stroke-dasharray="4 3"/></svg>`;

const FL_MAIN_O = "M12 1.5C13 5 17.8 7.3 17.8 13.6 17.8 18.6 15.2 22 12 22 8.8 22 6.2 18.6 6.2 13.6 6.2 10.9 7.5 9 8.6 7.6 9 9.6 9.9 10.6 10.9 11 10.5 7.4 11 4.2 12 1.5Z";
const FL_MAIN_M = "M12 8.2C12.7 10.6 15.2 12 15.2 15.6 15.2 18.6 13.8 20.6 12 20.6 10.2 20.6 8.8 18.6 8.8 15.6 8.8 14.1 9.5 13 10.1 12.2 10.4 13.2 10.9 13.7 11.5 13.9 11.3 11.6 11.5 9.8 12 8.2Z";
const FL_MAIN_I = "M12 13.2C12.5 14.6 13.8 15.4 13.8 17.2 13.8 18.7 13 19.8 12 19.8 11 19.8 10.2 18.7 10.2 17.2 10.2 16.3 10.7 15.6 11.2 15.1 11.4 15.7 11.7 16 12 16.1 11.9 14.9 11.9 14.1 12 13.2Z";

function sideFlame(cx, s, rot) {
  const tx = cx - 12 * s, ty = 21.4 - 22 * s;
  return `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(${rot} ${(12 * s).toFixed(2)} ${(22 * s).toFixed(2)}) scale(${s})"><path class="fo sd" d="${FL_MAIN_O}"/><path class="fm sd" d="${FL_MAIN_M}"/></g>`;
}

export function flameSvg(tier = 2) {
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

const WK_MAIN_O = "M12 1.2L15.4 6.8L17.9 5.3L18.4 12.6C18.4 16.9 15.6 19.8 12 19.8C8.4 19.8 5.6 16.9 5.6 12.6L6.1 5.3L8.6 6.8Z";
const WK_MAIN_M = "M12 5.4L14.5 9.8L15.6 9.1L15.8 13.1C15.8 16.1 14.1 18.2 12 18.2C9.9 18.2 8.2 16.1 8.2 13.1L8.4 9.1L9.5 9.8Z";
const WK_MAIN_I = "M12 10.6L13.8 14L12 17.4L10.2 14Z";
const WK_WING = "M12 6.8L15.2 12.2L14.2 19.4H9.8L8.8 12.2Z";

function wkSideBlade(cx, s, rot) {
  const tx = cx - 12 * s, ty = 19.4 - 19.4 * s;
  return `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(${rot} ${(12 * s).toFixed(2)} ${(19.4 * s).toFixed(2)}) scale(${s})"><path class="fo sd" d="${WK_WING}"/><path class="fm sd" d="${WK_MAIN_I}"/></g>`;
}

export function weeklyFlameSvg(tier = 2) {
  const t = Math.max(1, Math.min(7, tier || 1));
  const baseBarW1 = `<rect class="fb" x="11.5" y="21.1" width="13" height="2" rx="1"/>`;
  const baseBarW2 = `<rect class="fb" x="9.5" y="21.1" width="17" height="2" rx="1"/>`;
  if (t === 1) {
    return `<svg class="flame wk-flame w1" viewBox="6 0 24 24" aria-hidden="true"><g transform="translate(8.4 3.2) scale(.82)"><path class="fo" d="${WK_MAIN_O}"/><path class="fi" d="${WK_MAIN_I}"/></g>${baseBarW1}</svg>`;
  }
  const main = `<g transform="translate(6 0)"><path class="fo" d="${WK_MAIN_O}"/><path class="fm" d="${WK_MAIN_M}"/><path class="fi" d="${WK_MAIN_I}"/></g>`;
  if (t === 2) {
    return `<svg class="flame wk-flame w1" viewBox="6 0 24 24" aria-hidden="true">${main}${baseBarW1}</svg>`;
  }
  let extra = "";
  const side = t === 3 ? 0.48 : t === 4 ? 0.58 : 0.64;
  extra += wkSideBlade(7.2, side, -20) + wkSideBlade(28.8, side, 20);
  if (t >= 5) extra += wkSideBlade(2.1, 0.34, -30) + wkSideBlade(33.9, 0.34, 30);
  if (t >= 6) {
    extra += `<polygon class="fx sd" points="11.2,2.2 12.2,3.7 11.2,5.2 10.2,3.7"/>` +
      `<polygon class="fx sd" points="24.8,2.2 25.8,3.7 24.8,5.2 23.8,3.7"/>`;
  }
  if (t >= 7) {
    extra += `<polygon class="fx sd" points="18,0 19.3,1.7 18,3.4 16.7,1.7"/>`;
  }
  return `<svg class="flame wk-flame w2" viewBox="0 0 36 24" aria-hidden="true">${extra}${main}${baseBarW2}</svg>`;
}

let crestSequence = 0;

export function tierCrestSvg(groupHint, titleIdx = null, sub = 1) {
  const fallbackIdx = [0, 3, 5, 8, 12, 14, 16][Math.max(0, Math.min(6, Number(groupHint) || 0))] || 0;
  const idx = titleIdx === null ? fallbackIdx : Math.max(0, Math.min(16, Number(titleIdx) || 0));
  const rankSub = Math.max(1, Math.min(3, Number(sub) || 1));
  const tier = idx < 3 ? 0 : idx < 5 ? 1 : idx < 8 ? 2 :
    idx < 12 ? 3 : idx < 14 ? 4 : idx < 16 ? 5 : 6;
  const st = CREST_PALETTES[tier];
  const uid = `crest_${idx}_${rankSub}_${++crestSequence}`;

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
  const SH_CREST = "M24 6L38.5 11.5V25C38.5 35 32.2 42.2 24 46.8C15.8 42.2 9.5 35 9.5 25V11.5Z";
  const SH_CREST_IN = "M24 9.2L35.4 13.6V25C35.4 33 30.2 39.2 24 43C17.8 39.2 12.6 33 12.6 25V13.6Z";
  const SH_CREST_HALF = "M24 6L38.5 11.5V25C38.5 35 32.2 42.2 24 46.8Z";

  let backDecor = "";
  let topCrest = "";
  let centerEmblem = "";

  switch (idx) {
    case 0:
      topCrest = `<path d="M18 7.5L24 4.5L30 7.5L28.5 9.5H19.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.9"/>`;
      centerEmblem = `
        <path d="M16.5 24.5L24 18L31.5 24.5" fill="none" stroke="${st.dark}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" transform="translate(0 1.2)"/>
        <path d="M16.5 24.5L24 18L31.5 24.5" fill="none" stroke="#FFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="24" cy="29.5" r="2" fill="${st.light}" stroke="${st.dark}" stroke-width="0.7"/>`;
      break;
    case 1:
      backDecor = `<path d="M9.5 16L6.5 19V27L9.5 30M38.5 16L41.5 19V27L38.5 30" fill="#94A3B8" stroke="${st.dark}" stroke-width="0.9"/>`;
      topCrest = `<path d="M16 7.5L24 3.5L32 7.5L30 10H18Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.9"/>`;
      centerEmblem = `
        <path d="M16 22L24 15.5L32 22M16 28.5L24 22L32 28.5" fill="none" stroke="${st.dark}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" transform="translate(0 1.2)"/>
        <path d="M16 22L24 15.5L32 22M16 28.5L24 22L32 28.5" fill="none" stroke="#FFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      break;
    case 2:
      backDecor = `<path d="M9.5 14L5.5 12L7 22L9.5 24M38.5 14L42.5 12L41 22L38.5 24" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.9"/>`;
      topCrest = `<path d="M21 8L24 1.8L27 8L24 10.5Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.9"/>`;
      centerEmblem = `
        <path d="M16.5 19.5L24 13.8L31.5 19.5M16.5 25L24 19.3L31.5 25M16.5 30.5L24 24.8L31.5 30.5" fill="none" stroke="${st.dark}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" transform="translate(0 1.1)"/>
        <path d="M16.5 19.5L24 13.8L31.5 19.5M16.5 25L24 19.3L31.5 25M16.5 30.5L24 24.8L31.5 30.5" fill="none" stroke="#FFF" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`;
      break;
    case 3:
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
    case 4:
      backDecor = `<path d="M9.5 14L3 10.5L5.5 20L9.5 22ZM38.5 14L45 10.5L42.5 20L38.5 22Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.9" stroke-linejoin="round"/>`;
      topCrest = `<path d="M15 8L19 3.5L24 6L29 3.5L33 8Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.9"/>`;
      centerEmblem = `
        <path d="M16.5 17C14 21.5 14.5 27.5 19.5 31.5M31.5 17C34 21.5 33.5 27.5 28.5 31.5" fill="none" stroke="#FFF" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="2.5 2"/>
        <path d="M18 21.5L24 16L30 21.5M18 27L24 21.5L30 27" fill="none" stroke="#FFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      break;
    case 5:
      backDecor = `<path d="M9.5 13.5L2 9.5L4.8 21L9.5 23.5ZM38.5 13.5L46 9.5L43.2 21L38.5 23.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
      topCrest = `<polygon points="24,1.8 25.4,5.2 29,5.5 26.2,7.8 27,11.2 24,9.3 21,11.2 21.8,7.8 19,5.5 22.6,5.2" fill="#FFF7B2" stroke="${st.dark}" stroke-width="0.7"/>`;
      centerEmblem = `
        <path d="M24 12.5L26.4 16.5V28H21.6V16.5Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.6"/>
        <path d="M16.5 27.2H31.5L30 29.8H18Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.6"/>
        <path d="M22.5 29.8H25.5V34L24 36.5L22.5 34Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.6"/>`;
      break;
    case 6:
      backDecor = `<path d="M9.5 12.5L1.2 7.5L3.8 18.5L9.5 20.5ZM9.5 21L3 20.5L6.2 28.5L9.5 28.5ZM38.5 12.5L46.8 7.5L44.2 18.5L38.5 20.5ZM38.5 21L45 20.5L41.8 28.5L38.5 28.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
      topCrest = `
        <polygon points="19.5,2.5 20.6,5 23.3,5.2 21.2,7 21.8,9.6 19.5,8.2 17.2,9.6 17.8,7 15.7,5.2 18.4,5" fill="#FFF7B2" stroke="${st.dark}" stroke-width="0.65"/>
        <polygon points="28.5,2.5 29.6,5 32.3,5.2 30.2,7 30.8,9.6 28.5,8.2 26.2,9.6 26.8,7 24.7,5.2 27.4,5" fill="#FFF7B2" stroke="${st.dark}" stroke-width="0.65"/>`;
      centerEmblem = `
        <path d="M17.5 15L30.5 32.5M30.5 15L17.5 32.5" stroke="#FFF" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M16 29.5L20.5 33.5M32 29.5L27.5 33.5" stroke="#FFF" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="24" cy="23.8" r="2.6" fill="${st.color}" stroke="#FFF" stroke-width="1"/>`;
      break;
    case 7:
      backDecor = `<path d="M9.5 11.5L1 6L3.2 17L9.5 19ZM9.5 19.5L2 18.5L5 27.5L9.5 27.5ZM38.5 11.5L47 6L44.8 17L38.5 19ZM38.5 19.5L46 18.5L43 27.5L38.5 27.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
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
    case 8:
      backDecor = `<path d="M9.5 12L1.5 7L4 18L9.5 20ZM9.5 20.5L2.5 19.5L5.5 28L9.5 28ZM38.5 12L46.5 7L44 18L38.5 20ZM38.5 20.5L45.5 19.5L42.5 28L38.5 28Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
      topCrest = `<path d="M15 8.5L18.5 2.5L24 6L29.5 2.5L33 8.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="0.95"/>`;
      centerEmblem = `
        <path d="M16.5 17L19 14L24 16L29 14L31.5 17L33 23L29.5 30L24 34.5L18.5 30L15 23Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.75"/>
        <polygon points="18.2,21.5 22.2,23.2 19.2,24.5" fill="${st.dark}"/>
        <polygon points="29.8,21.5 25.8,23.2 28.8,24.5" fill="${st.dark}"/>
        <path d="M21.8 27L24 25.2L26.2 27L24 29.5Z" fill="${st.color}"/>`;
      break;
    case 9:
      backDecor = `<path d="M9.5 11L1 5.5L3.5 17L9.5 19ZM9.5 19.5L1.8 18.5L5 28.5L9.5 28.5ZM38.5 11L47 5.5L44.5 17L38.5 19ZM38.5 19.5L46.2 18.5L43 28.5L38.5 28.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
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
    case 10:
      backDecor = `<path d="M9.5 10.5L0.5 4L3 16L9.5 18ZM9.5 18.5L1 17.5L4.5 27L9.5 27ZM9.5 27.5L3 28.5L6.5 35.5L10.5 34.5ZM38.5 10.5L47.5 4L45 16L38.5 18ZM38.5 18.5L47 17.5L43.5 27L38.5 27ZM38.5 27.5L45 28.5L41.5 35.5L37.5 34.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
      topCrest = `<path d="M13.5 8.5L16.5 2L21 5.5L24 1L27 5.5L31.5 2L34.5 8.5Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.95"/>`;
      centerEmblem = `
        <path d="M24 13L26.5 17.5L33 15.5L29 22.5L31.5 26.5L26 27.5L24 34L22 27.5L16.5 26.5L19 22.5L15 15.5L21.5 17.5Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.75" stroke-linejoin="round"/>
        <polygon points="24,19 26.2,23 24,27 21.8,23" fill="${st.color}"/>`;
      break;
    case 11:
      backDecor = `<path d="M9.5 9.5L0.2 3L2.8 15L9.5 17ZM9.5 17.5L0.5 16L4 26L9.5 26.5ZM9.5 27L2.5 27.5L6 35.5L10.5 34.5ZM38.5 9.5L47.8 3L45.2 15L38.5 17ZM38.5 17.5L47.5 16L44 26L38.5 26.5ZM38.5 27L45.5 27.5L42 35.5L37.5 34.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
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
    case 12:
      backDecor = `<path d="M9.5 10.5L1 4.5L3.5 16.5L9.5 18.5ZM9.5 19L1.5 18L5 27.5L9.5 27.5ZM9.5 28L3 29L6.5 36L10.5 35ZM38.5 10.5L47 4.5L44.5 16.5L38.5 18.5ZM38.5 19L46.5 18L43 27.5L38.5 27.5ZM38.5 28L45 29L41.5 36L37.5 35Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1" stroke-linejoin="round"/>`;
      topCrest = `<path d="M18.5 8.5V3.5L21 6L24 1.5L27 6L29.5 3.5V8.5Z" fill="#FFD166" stroke="${st.dark}" stroke-width="0.9"/>`;
      centerEmblem = `
        <circle cx="24" cy="15.5" r="2.3" fill="none" stroke="#FFF" stroke-width="1.8"/>
        <line x1="24" y1="17.8" x2="24" y2="33.5" stroke="#FFF" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="18.5" y1="21.5" x2="29.5" y2="21.5" stroke="#FFF" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M16.5 27.5C17.5 32.5 21 34.2 24 34.2C27 34.2 30.5 32.5 31.5 27.5" fill="none" stroke="#FFF" stroke-width="2.3" stroke-linecap="round"/>
        <polygon points="15.2,28.5 17.2,25.5 18.8,28.8" fill="#FFF"/>
        <polygon points="32.8,28.5 30.8,25.5 29.2,28.8" fill="#FFF"/>`;
      break;
    case 13:
      backDecor = `<path d="M9.5 9.5L0.2 2.5L2.8 14.5L9.5 16.8ZM9.5 17.2L0.2 15.8L3.8 25.5L9.5 26ZM9.5 26.5L2 27L5.8 35.5L10.5 34.5ZM38.5 9.5L47.8 2.5L45.2 14.5L38.5 16.8ZM38.5 17.2L47.8 15.8L44.2 25.5L38.5 26ZM38.5 26.5L46 27L42.2 35.5L37.5 34.5Z" fill="url(#g_${uid})" stroke="#FFD166" stroke-width="0.95" stroke-linejoin="round"/>`;
      topCrest = `<path d="M13 8.5L15.8 1.8L20.5 5.5L24 0.6L27.5 5.5L32.2 1.8L35 8.5Z" fill="#FFD166" stroke="${st.dark}" stroke-width="0.95"/>`;
      centerEmblem = `
        <path d="M16.5 13.5L20 18L24 16L28 18L31.5 13.5L31.5 21L33.5 24.5L29 29.5L24 35.5L19 29.5L14.5 24.5L16.5 21Z" fill="#FFF" stroke="${st.dark}" stroke-width="0.8"/>
        <polygon points="18.2,22 22.4,23.5 19.2,25" fill="${st.color}"/>
        <polygon points="29.8,22 25.6,23.5 28.8,25" fill="${st.color}"/>
        <path d="M21 27.5L24 25.5L27 27.5L24 31.5Z" fill="#FFD166" stroke="${st.dark}" stroke-width="0.6"/>`;
      break;
    case 14:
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
    case 15:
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
    case 16: {
      const halo = `<circle cx="24" cy="24" r="20.5" fill="none" stroke="#FFD700" stroke-width="${rankSub === 3 ? "1.6" : "1.2"}" stroke-dasharray="${rankSub === 1 ? "4 3.5" : rankSub === 2 ? "5 2" : "2.5 1.8"}" opacity="${rankSub === 1 ? "0.72" : "0.95"}"/>`;
      const innerRing = rankSub >= 2
        ? `<circle cx="24" cy="24" r="16.2" fill="none" stroke="#FFF3B0" stroke-width="0.85" stroke-opacity="${rankSub === 3 ? "0.8" : "0.45"}"/>`
        : "";
      const crest = rankSub === 1
        ? `<path d="M24 2.2L26.8 8.2L25.4 13.5H22.6L21.2 8.2Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1.1" stroke-linejoin="round"/>`
        : rankSub === 2
          ? `<path d="M18.2 8.5L20 4L22.2 7.5L24 1.6L25.8 7.5L28 4L29.8 8.5L26 13.5H22Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1.1" stroke-linejoin="round"/>`
          : `<path d="M15.5 9.2L17 4.8L19.6 7.8L21.5 3.2L24 0.8L26.5 3.2L28.4 7.8L31 4.8L32.5 9.2L26.5 13.5H21.5Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1.1" stroke-linejoin="round"/>
             <circle cx="24" cy="6.2" r="1.15" fill="#E6192E" stroke="${st.dark}" stroke-width="0.45"/>`;
      const wings = `<path d="M24 14L20 18L11 9.5L1.5 6L6 15.5L1.5 17L8 23.5L4 26.5L13.5 29.8L19 27L20 35.5L14 42.5L20 40.8L24 49L28 40.8L34 42.5L28 35.5L29 27L34.5 29.8L44 26.5L40 23.5L46.5 17L42 15.5L46.5 6L37 9.5L28 18Z" fill="url(#g_${uid})" stroke="${st.dark}" stroke-width="1.2" stroke-linejoin="round"/>`;
      const inner = `<path d="M24 16.8L18 20.8L10.2 15.2L14.8 22.8L20.2 24L24 39.2L27.8 24L33.2 22.8L37.8 15.2L30 20.8Z" fill="#FFFBE0" opacity="0.95"/>`;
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
        ${halo}${innerRing}${crest}${wings}${inner}${coreGem}${pipsSvg}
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
    ${backDecor}${topCrest}
    <path d="${SH_CREST}" fill="url(#g_${uid})"/>
    <path d="${SH_CREST_HALF}" fill="rgba(0,0,0,0.16)"/>
    <path d="${SH_CREST}" fill="none" stroke="${idx >= 13 ? "#FFD166" : st.dark}" stroke-width="1.35"/>
    <path d="${SH_CREST_IN}" fill="url(#ig_${uid})"/>
    <path d="${SH_CREST_IN}" fill="none" stroke="${st.light}" stroke-width="0.9" stroke-opacity="0.85"/>
    ${centerEmblem}${pipsSvg}
  </svg>`;
}

const embSym = inner => `<g>${inner}</g><g transform="translate(200 0) scale(-1 1)">${inner}</g>`;
const embPoly = (cls, pts, extra) => `<polygon class="${cls}" points="${pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ")}"${extra || ""}/>`;

function embBlade(sx, sy, a, L, w, cls) {
  const r = a * Math.PI / 180;
  const dx = -Math.cos(r), dy = -Math.sin(r);
  const px = -dy, py = dx;
  const m1 = [sx + dx * L * 0.55 + px * w, sy + dy * L * 0.55 + py * w];
  const m2 = [sx + dx * L * 0.55 - px * w, sy + dy * L * 0.55 - py * w];
  return embPoly(cls, [[sx, sy], m1, [sx + dx * L, sy + dy * L], m2]);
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

export function emblemSvg(f) {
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

export function cornerSvg(f) {
  const p = [`<path class="o1" stroke-width="2" d="M3 17V8Q3 3 8 3H17"/>`];
  if (f >= 1) p.push(`<path class="o1" stroke-width="1" opacity=".65" d="M8 21V13Q8 8 13 8H21"/>`);
  if (f >= 2) p.push(`<path class="f2" d="M3 0.8L5.2 3L3 5.2L0.8 3Z"/><circle class="f2" cx="21" cy="3" r="1.4"/><circle class="f2" cx="3" cy="21" r="1.4"/>`);
  if (f >= 3) p.push(`<path class="o2" stroke-width="1.2" d="M24 3Q30 3 32 8M3 24Q3 30 8 32"/><path class="f1" opacity=".8" d="M13 10.5L15.5 13L13 15.5L10.5 13Z"/>`);
  if (f >= 4) p.push(`<path class="o1" stroke-width="2" d="M3 30V37M30 3H37"/><path class="o2" stroke-width="1.2" d="M17 3L19 7M3 17L7 19"/>`);
  if (f >= 5) p.push(`<circle class="f2" cx="37" cy="3" r="1.8"/><circle class="f2" cx="3" cy="37" r="1.8"/><path class="o1" stroke-width="1" opacity=".5" d="M16 16L27 27"/>`);
  if (f >= 6) p.push(`<path class="f2" d="M13 6.5L14.7 11.3L19.5 13L14.7 14.7L13 19.5L11.3 14.7L6.5 13L11.3 11.3Z"/>`);
  return `<svg class="orn-svg" viewBox="0 0 40 40" aria-hidden="true">${p.join("")}</svg>`;
}

export function wingsSvg() {
  const w = `<path class="f2" opacity=".55" d="M58 25C46 9 22 8 3 14C15 17 24 20 30 24C22 24 12 27 6 33C20 31 30 30 36 32C30 34 22 38 18 44C32 40 46 38 58 37Z"/><path class="o1" stroke-width=".9" d="M58 25C46 9 22 8 3 14M30 24C36 22 46 22 56 27M36 32C42 31 50 31 57 33"/>`;
  return `<svg class="crest-wings" viewBox="0 0 120 52" aria-hidden="true">${w}<g transform="translate(120 0) scale(-1 1)">${w}</g></svg>`;
}

export function crestDeco(f) {
  if (f < 4) return "";
  return wingsSvg();
}

export function starSvg() {
  return `<svg class="hero-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l2.9 6.4 7 .7-5.3 4.7 1.6 6.9L12 17.2 5.8 20.9l1.6-6.9L2.1 9.3l7-.7z"/></svg>`;
}

export function heroDivider(f, sub) {
  const n = Math.max(1, Math.min(3, Number(sub) || 1));
  return `<div class="hero-div" role="img" aria-label="Bậc ${n} trên 3"><i></i><span class="hero-stars">${starSvg().repeat(n)}</span><i></i></div>`;
}

export function heroOrnaments(f) {
  return `<div class="hero-ornaments" aria-hidden="true">
    ${f >= 2 ? '<i class="hrail l"></i><i class="hrail r"></i>' : ""}
    <span class="hc tl">${cornerSvg(f)}</span><span class="hc tr">${cornerSvg(f)}</span>
    <span class="hc bl">${cornerSvg(f)}</span><span class="hc br">${cornerSvg(f)}</span>
    <span class="hero-emblem">${emblemSvg(f)}</span>
  </div>`;
}

export function galleryPreview(f) {
  return `<div class="gal-preview" aria-hidden="true">
    <span class="hc tl">${cornerSvg(f)}</span><span class="hc br">${cornerSvg(f)}</span>
    ${f >= 1 ? `<span class="gal-emblem">${emblemSvg(f)}</span>` : ""}
    <span class="gal-beast-name">${EMBLEM_NAMES[f] || "Binh sĩ · chưa có linh vật"}</span>
  </div>`;
}
